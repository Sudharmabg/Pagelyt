/* Google Analytics (GA4) data as Pagelyt caches it, and the pure calculations on top of it: visitors, engagement and
   conversions (key events) per finding, pages that lost visitors (and through which channel), events and key events,
   landing pages that convert, the 28-day report and the AI's insights.
   Client-safe (no secrets, no fetch), so the dashboard, the print page and the assistant use the same numbers. */

import type { Finding } from "../scan/types";
import { change, SITEWIDE } from "./gsc-insights";

export type Ga4Totals = { sessions: number; engaged: number; users: number; newUsers: number; views: number; avgDuration: number; keyEvents: number };
export type Ga4Page = { path: string; sessions: number; engaged: number; views: number; prevSessions: number; prevEngaged: number };
export type Ga4Channel = { channel: string; sessions: number; engaged: number; prevSessions: number };
export type Ga4PageChannel = { path: string; channel: string; sessions: number; prevSessions: number };
/** Sessions for one device category or country (GA4's own names, e.g. "mobile", "India"). */
export type Ga4Split = { key: string; sessions: number; engaged: number };
/** One event over the window and the one before. `keyEvents` counts it as a key event (0 for ordinary events). */
export type Ga4Event = { name: string; count: number; prevCount: number; users: number; keyEvents: number; prevKeyEvents: number };
/** A landing page: visits that started on it, and the key events those visits went on to make (anywhere on the site). */
export type Ga4Landing = { path: string; sessions: number; engaged: number; keyEvents: number; prevSessions: number; prevKeyEvents: number };
/** Where an event fired (this window only). */
export type Ga4EventPage = { name: string; path: string; count: number; keyEvents: number };
export type Ga4Data = {
  property: string;
  /** Events, landing pages and event pages: undefined in caches made before they were fetched, or when that report failed. */
  events?: Ga4Event[];
  /** The events marked as key events in the property (Admin API), so one that never fires still shows. Undefined when unreadable. */
  keyEventNames?: string[];
  landings?: Ga4Landing[];
  eventPages?: Ga4EventPage[];
  /** Length of the window in days (7, 28 or 90). Older caches have none: 28. */
  days?: number;
  devices?: Ga4Split[];
  countries?: Ga4Split[];
  name: string | null;
  range: { start: string; end: string };
  prevRange: { start: string; end: string };
  totals: Ga4Totals;
  prev: Ga4Totals;
  daily: { date: string; sessions: number; users: number }[];
  pages: Ga4Page[];
  channels: Ga4Channel[];
  pageChannels: Ga4PageChannel[];
};

/** The key website metrics an AI insight sets out to grow (or, for ad spend, to spend better). */
export const METRICS = ["search_clicks", "search_visibility", "visits", "engagement", "conversions", "ad_efficiency"] as const;
export type Metric = (typeof METRICS)[number];
export type Source = "gsc" | "ga4" | "ads";

/** One written insight from an AI analysis (Search Console, Analytics, Google Ads or all of them together). `findings`
    are finding ids from the report it was given, `pages` page paths. `action` is the first step (older insights,
    cached before steps existed, have only `action`). `metric`, `now`, `gain` and `steps` come with every new insight;
    `sources` only with the combined analysis. */
export type Ga4Insight = {
  title: string;
  detail: string;
  action: string;
  priority: "high" | "medium" | "low";
  pages: string[];
  findings: string[];
  metric?: Metric;
  now?: string;
  gain?: string;
  steps?: string[];
  /** The step-by-step playbook (newer insights): each step says what to do, exactly where and how, and may carry example wording. `steps` holds just the step titles. */
  plan?: PlanStep[];
  /** How long the plan takes and when results show, how big a job it is, and how to confirm it worked. */
  time?: string;
  effort?: "quick" | "moderate" | "bigger";
  check?: string;
  sources?: Source[];
};
export type PlanStep = { title: string; how: string; example?: string };
export type Ga4Ai = { insights: Ga4Insight[]; basedOn: string; model: string };

export const rate = (engaged: number, sessions: number) => (sessions ? engaged / sessions : 0);

/** A URL or GA4 page path as a comparable path: no scheme or host, no trailing slash, no query or fragment. */
export function gaPath(u: string): string {
  let p = u;
  try {
    if (/^https?:\/\//i.test(u)) p = new URL(u).pathname;
  } catch {
    /* keep as given */
  }
  p = p.split(/[?#]/)[0] || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  return p.length > 1 ? p.replace(/\/+$/, "") || "/" : "/";
}

export function ga4Index(d: Ga4Data): Map<string, Ga4Page> {
  const m = new Map<string, Ga4Page>();
  for (const p of d.pages) {
    const k = gaPath(p.path);
    const had = m.get(k);
    if (had) m.set(k, { ...had, sessions: had.sessions + p.sessions, engaged: had.engaged + p.engaged, views: had.views + p.views, prevSessions: had.prevSessions + p.prevSessions, prevEngaged: had.prevEngaged + p.prevEngaged });
    else m.set(k, { ...p, path: k });
  }
  return m;
}

export type Visits = { sessions: number; engaged: number; scope: "pages" | "homepage" | "site"; pages: number };

/** Visitors on the pages a finding affects over the last 28 days: its listed pages, otherwise the whole site for
    site-wide areas, otherwise the homepage. Same rule as Google clicks per finding. */
export function visitsFor(f: Finding, d: Ga4Data, idx = ga4Index(d)): Visits {
  if (f.pages?.rows.length) {
    let sessions = 0, engaged = 0, pages = 0;
    for (const k of new Set(f.pages.rows.map((r) => gaPath(r.url)))) {
      const p = idx.get(k);
      if (p) {
        sessions += p.sessions;
        engaged += p.engaged;
        pages++;
      }
    }
    return { sessions, engaged, scope: "pages", pages };
  }
  if (SITEWIDE.has(f.module)) return { sessions: d.totals.sessions, engaged: d.totals.engaged, scope: "site", pages: 0 };
  const h = idx.get("/");
  return { sessions: h?.sessions ?? 0, engaged: h?.engaged ?? 0, scope: "homepage", pages: h ? 1 : 0 };
}

export function visitsMap(findings: Finding[], d: Ga4Data, key: (f: Finding) => string): Map<string, Visits> {
  const idx = ga4Index(d);
  return new Map(findings.map((f) => [key(f), visitsFor(f, d, idx)]));
}

const SEV = { high: 3, medium: 2, low: 1 } as const;
/** Most visitors first, then the more important issue. */
export function byVisits(findings: Finding[], v: Map<string, Visits>, key: (f: Finding) => string): Finding[] {
  return [...findings].sort((a, b) => (v.get(key(b))?.sessions ?? 0) - (v.get(key(a))?.sessions ?? 0) || SEV[b.severity] - SEV[a.severity]);
}

/* ---------- Events and conversions ---------- */

/** `state` for key events: "live" (fired in this window), "stopped" (fired only in the window before: likely broken
    tracking) or "unused" (set up but never fired, often one Google Analytics adds by default). Null for other events. */
export type EventRow = Ga4Event & { key: boolean; state: "live" | "stopped" | "unused" | null; change: number | null; topPage: string | null; pages: number };

/** Every event with its change and top page: live key events, then key events that stopped, then other events, then
    key events that never fired. Key events set up in the property that never fired in either window are added with
    zero counts. */
export function eventRows(d: Ga4Data): EventRow[] {
  if (!d.events) return [];
  const names = new Set(d.keyEventNames ?? []);
  const byName = new Map<string, Ga4EventPage[]>();
  for (const p of d.eventPages ?? []) byName.set(p.name, [...(byName.get(p.name) ?? []), p]);
  const rows: EventRow[] = d.events.map((e) => {
    const pages = (byName.get(e.name) ?? []).sort((a, b) => b.count - a.count);
    const key = names.has(e.name) || e.keyEvents > 0 || e.prevKeyEvents > 0;
    return { ...e, key, state: stateOf(key, e.count, e.prevCount), change: change(e.count, e.prevCount), topPage: pages[0]?.path ?? null, pages: pages.length };
  });
  for (const n of names) if (!rows.some((r) => r.name === n)) rows.push({ name: n, count: 0, prevCount: 0, users: 0, keyEvents: 0, prevKeyEvents: 0, key: true, state: "unused", change: null, topPage: null, pages: 0 });
  const rank = (r: EventRow) => ({ live: 0, stopped: 1, unused: 3 } as const)[r.state ?? "live"] + (r.key ? 0 : 2);
  return rows.sort((a, b) => rank(a) - rank(b) || b.count - a.count || b.prevCount - a.prevCount);
}

const stateOf = (key: boolean, count: number, prev: number): EventRow["state"] => (!key ? null : count > 0 ? "live" : prev > 0 ? "stopped" : "unused");

/** Key events that fired in the window before but not in this one: the tracking most likely broke. */
export const stoppedKeyEvents = (d: Ga4Data) => eventRows(d).filter((r) => r.state === "stopped");
/** Key events set up but never fired in either window (Google Analytics adds purchase, qualify_lead and the like by default). */
export const unusedKeyEvents = (d: Ga4Data) => eventRows(d).filter((r) => r.state === "unused");

/** Events Google Analytics records on its own (automatically or with enhanced measurement): poor key event candidates. */
const AUTO_EVENTS = new Set(["page_view", "session_start", "first_visit", "user_engagement", "scroll", "click", "file_download", "view_search_results", "video_start", "video_progress", "video_complete", "form_start", "first_open", "app_remove", "screen_view"]);

/** The site's own busiest events that aren't key events yet: what to mark as key events when none are tracked. */
export const keyEventCandidates = (d: Ga4Data, max = 3) => eventRows(d).filter((r) => !r.key && r.count > 0 && !AUTO_EVENTS.has(r.name)).slice(0, max);

/** Landing pages by comparable path (GA4 keeps query strings and trailing slashes apart). */
export function ga4LandingIndex(d: Ga4Data): Map<string, Ga4Landing> {
  const m = new Map<string, Ga4Landing>();
  for (const l of d.landings ?? []) {
    const k = gaPath(l.path);
    const had = m.get(k);
    if (had) m.set(k, { path: k, sessions: had.sessions + l.sessions, engaged: had.engaged + l.engaged, keyEvents: had.keyEvents + l.keyEvents, prevSessions: had.prevSessions + l.prevSessions, prevKeyEvents: had.prevKeyEvents + l.prevKeyEvents });
    else m.set(k, { ...l, path: k });
  }
  return m;
}

export type ConvRow = Ga4Landing & { rate: number; prevRate: number; change: number | null };
const convRow = (l: Ga4Landing): ConvRow => ({ ...l, rate: rate(l.keyEvents, l.sessions), prevRate: rate(l.prevKeyEvents, l.prevSessions), change: change(l.keyEvents, l.prevKeyEvents) });

/** Landing pages whose visits made key events (now or before), most key events first. */
export function convertingPages(d: Ga4Data, max = 20): ConvRow[] {
  return [...ga4LandingIndex(d).values()].filter((l) => l.keyEvents > 0 || l.prevKeyEvents > 0).map(convRow).sort((a, b) => b.keyEvents - a.keyEvents || b.sessions - a.sessions).slice(0, max);
}

/** Busy landing pages (100+ visits) whose visits made no key events at all, when the rest of the site does make them. */
export function noConversions(d: Ga4Data, max = 8): ConvRow[] {
  if (!d.landings || !d.totals.keyEvents) return [];
  return [...ga4LandingIndex(d).values()].filter((l) => l.sessions >= 100 && l.keyEvents === 0).map(convRow).sort((a, b) => b.sessions - a.sessions).slice(0, max);
}

/** Key events from visits that started on the pages a finding affects (same page rule as visitsFor), or null when
    the cache has no landing pages. */
export function conversionsFor(f: Finding, d: Ga4Data, idx = ga4LandingIndex(d)): number | null {
  if (!d.landings) return null;
  if (f.pages?.rows.length) return [...new Set(f.pages.rows.map((r) => gaPath(r.url)))].reduce((a, k) => a + (idx.get(k)?.keyEvents ?? 0), 0);
  if (SITEWIDE.has(f.module)) return d.totals.keyEvents;
  return idx.get("/")?.keyEvents ?? 0;
}

export function conversionsMap(findings: Finding[], d: Ga4Data, key: (f: Finding) => string): Map<string, number> | null {
  if (!d.landings) return null;
  const idx = ga4LandingIndex(d);
  return new Map(findings.map((f) => [key(f), conversionsFor(f, d, idx) ?? 0]));
}

/** Key events fired on one page (not landing): which and how many. */
export const keyEventsOn = (path: string, d: Ga4Data) => (d.eventPages ?? []).filter((p) => p.keyEvents > 0 && gaPath(p.path) === gaPath(path)).sort((a, b) => b.keyEvents - a.keyEvents);

export type Ga4Drop = Ga4Page & { lost: number; channel: string | null; channelLost: number };

/** Pages that lost at least 30% of their visits on the 28 days before (and had at least 20), with the channel that
    lost the most of them. */
export function ga4Drops(d: Ga4Data, max = 10): Ga4Drop[] {
  const byPage = new Map<string, Ga4PageChannel[]>();
  for (const r of d.pageChannels) {
    const k = gaPath(r.path);
    byPage.set(k, [...(byPage.get(k) ?? []), r]);
  }
  return [...ga4Index(d).values()]
    .filter((p) => p.prevSessions >= 20 && p.sessions < p.prevSessions * 0.7)
    .map((p) => {
      const lostBy = new Map<string, number>();
      for (const r of byPage.get(p.path) ?? []) lostBy.set(r.channel, (lostBy.get(r.channel) ?? 0) + r.prevSessions - r.sessions);
      const [channel, channelLost] = [...lostBy].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
      return { ...p, lost: p.prevSessions - p.sessions, channel: channelLost > 0 ? channel : null, channelLost: Math.max(0, channelLost) };
    })
    .sort((a, b) => b.lost - a.lost)
    .slice(0, max);
}

/** Findings that list this page path. */
export function findingsOnPath(path: string, findings: Finding[]): Finding[] {
  const k = gaPath(path);
  return findings.filter((f) => f.pages?.rows.some((r) => gaPath(r.url) === k));
}

/** Busy pages (50+ visits) where few visits are engaged: well under the site's own rate, or under 40%. */
export function lowEngagement(d: Ga4Data, max = 8): (Ga4Page & { rate: number })[] {
  const site = rate(d.totals.engaged, d.totals.sessions);
  return [...ga4Index(d).values()]
    .filter((p) => p.sessions >= 50)
    .map((p) => ({ ...p, rate: rate(p.engaged, p.sessions) }))
    .filter((p) => p.rate < Math.min(0.4, site - 0.15) || p.rate < site * 0.6)
    .sort((a, b) => b.sessions * (1 - b.rate) - a.sessions * (1 - a.rate))
    .slice(0, max);
}

export type ChannelRow = Ga4Channel & { share: number; change: number | null; rate: number };
export function channelRows(d: Ga4Data): ChannelRow[] {
  const total = d.totals.sessions || 1;
  return [...d.channels].sort((a, b) => b.sessions - a.sessions).map((c) => ({ ...c, share: c.sessions / total, change: change(c.sessions, c.prevSessions), rate: rate(c.engaged, c.sessions) }));
}

const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");
const p0 = (n: number) => `${Math.round(n * 100)}%`;
const ch = (now: number, before: number) => {
  const c = change(now, before);
  return c == null ? "" : ` (${c > 0 ? "+" : ""}${c}% vs the 28 days before)`;
};

/** Analytics in a few lines, for the assistant's instructions and the AI analysis. */
export function ga4Brief(d: Ga4Data, findings: Finding[], key: (f: Finding) => string, ai?: Ga4Ai | null): string {
  const T = d.totals, P = d.prev;
  const out: string[] = [];
  out.push(`Google Analytics (${d.name ?? d.property}), ${d.range.start} to ${d.range.end}: ${n0(T.sessions)} visits${ch(T.sessions, P.sessions)}, ${n0(T.users)} visitors (${n0(T.newUsers)} new), ${n0(T.views)} page views, engagement rate ${p0(rate(T.engaged, T.sessions))} (was ${p0(rate(P.engaged, P.sessions))}), average visit ${Math.round(T.avgDuration)}s, ${n0(T.keyEvents)} key events${ch(T.keyEvents, P.keyEvents)}.`);
  const chs = channelRows(d).slice(0, 6);
  if (chs.length) out.push(`Channels: ${chs.map((c) => `${c.channel} ${n0(c.sessions)} visits${c.change == null ? "" : ` (${c.change > 0 ? "+" : ""}${c.change}%)`}, ${p0(c.rate)} engaged`).join("; ")}.`);
  const v = visitsMap(findings, d, key);
  const top = byVisits(findings, v, key).filter((f) => (v.get(key(f))?.sessions ?? 0) > 0 && v.get(key(f))!.scope !== "site").slice(0, 8);
  const cv = conversionsMap(findings, d, key);
  if (top.length) out.push(`Visits on the pages each open issue affects (28 days): ${top.map((f) => { const x = v.get(key(f))!; return `[${f.id}] ${n0(x.sessions)} visits, ${p0(rate(x.engaged, x.sessions))} engaged${cv ? `, ${n0(cv.get(key(f)) ?? 0)} key events from visits starting there` : ""}`; }).join("; ")}.`);
  const evs = eventRows(d);
  const keys = evs.filter((e) => e.key && e.count > 0);
  if (keys.length) out.push(`Key events: ${keys.slice(0, 8).map((e) => `${e.name} ${n0(e.keyEvents || e.count)}${ch(e.keyEvents || e.count, e.prevKeyEvents || e.prevCount)}`).join("; ")}.`);
  else if (d.events) out.push("No key events fired in this window: conversions aren't tracked, or the tracking is broken.");
  const stopped = stoppedKeyEvents(d);
  if (stopped.length) out.push(`Key events that stopped firing (likely broken tracking): ${stopped.map((e) => `${e.name} (had ${n0(e.prevCount)} before)`).join(", ")}.`);
  const unused = unusedKeyEvents(d);
  if (unused.length) out.push(`Key events set up but never fired (often Google Analytics defaults, not a fault): ${unused.map((e) => e.name).join(", ")}.`);
  const cand = keys.length ? [] : keyEventCandidates(d);
  if (cand.length) out.push(`The site's own events that could be marked as key events: ${cand.map((e) => `${e.name} ${n0(e.count)}`).join("; ")}.`);
  const other = evs.filter((e) => !e.key).slice(0, 8);
  if (other.length) out.push(`Top other events: ${other.map((e) => `${e.name} ${n0(e.count)}`).join("; ")}.`);
  const conv = convertingPages(d, 6);
  if (conv.length) out.push(`Landing pages whose visits make key events: ${conv.map((l) => `${l.path} ${n0(l.keyEvents)} from ${n0(l.sessions)} visits (${(l.rate * 100).toFixed(1)}%)${l.change == null ? "" : `, ${l.change > 0 ? "+" : ""}${l.change}%`}`).join("; ")}.`);
  const none = noConversions(d, 5);
  if (none.length) out.push(`Busy landing pages with no key events: ${none.map((l) => `${l.path} ${n0(l.sessions)} visits`).join("; ")}.`);
  const dr = ga4Drops(d, 5);
  if (dr.length) out.push(`Pages that lost visits: ${dr.map((p) => `${p.path} ${n0(p.prevSessions)}→${n0(p.sessions)}${p.channel ? ` (mostly ${p.channel})` : ""}${findingsOnPath(p.path, findings).length ? `, issues: ${findingsOnPath(p.path, findings).slice(0, 3).map((f) => f.id).join(", ")}` : ""}`).join("; ")}.`);
  const low = lowEngagement(d, 5);
  if (low.length) out.push(`Busy pages with low engagement: ${low.map((p) => `${p.path} ${n0(p.sessions)} visits, ${p0(p.rate)} engaged`).join("; ")}.`);
  if (ai?.insights.length) out.push(`AI insights already shown to the owner: ${ai.insights.map((i) => i.title).join("; ")}.`);
  return out.join("\n");
}
