/* Fix impact: what happened on an issue's pages after the owner marked it as fixed. The server stores each fix's
   date and pages (fix_events, migration 0026) and caches daily Search Console and Analytics numbers for those pages
   and for the whole site (source 'impact'); everything here is the pure calculation on top. Client-safe.

   The 28 days before the fix are compared with the days since (up to 28), per day, so a fix measured for 10 days is
   fair against one measured for 28. The whole site's change over the same days is the baseline: "lift" is the
   pages' change minus the site's, which takes out seasonality and site-wide swings. */

import { gaPath } from "./ga4-insights";
import { direction, fmtMetric, METRIC_SHORT, metricOfFinding, type CruxData, type CruxMetric, type CruxRecord } from "./crux-insights";
import type { Finding } from "../scan/types";

/** One fix as recorded when it was marked (pages: full URLs; none = the issue is site-wide). */
export type FixEvent = { key: string; findingId: string; module: string; title: string; pages: string[]; fixedAt: string };
/** One day of numbers. `pos`: average position × impressions (so days and pages add up; divide by impressions). */
export type ImpactDay = { date: string; clicks: number; impressions: number; pos: number; sessions: number; keyEvents: number };
/** `stillFound`: the issue is still in the site's latest scan (null when that scan is older than the fix). */
export type FixSeries = FixEvent & { days: ImpactDay[]; stillFound: boolean | null };
export type ImpactData = {
  /** First and last day asked for. */
  range: { start: string; end: string };
  /** The last day each source has numbers for (Search Console runs about 3 days behind, Analytics 1). */
  gscEnd: string | null;
  ga4End: string | null;
  site: ImpactDay[];
  fixes: FixSeries[];
  /** The fixes (keys and dates) these numbers were fetched for. */
  basis: string;
};

/** How long each side of the comparison is, and how many days after a fix before it is judged. */
export const WINDOW = 28;
export const MIN_DAYS = 7;
/** A change smaller than this many percentage points (after the site's own change) counts as no change (twice
    this for site-wide fixes, which have no baseline). */
export const FLAT = 10;
/** Fewer clicks / visits than this in the 28 days before, and percentages are too noisy to show. */
const MIN_BASE = 5;

export const basisOf = (fixes: Pick<FixEvent, "key" | "fixedAt">[]) => fixes.map((f) => `${f.key}@${f.fixedAt.slice(0, 10)}`).sort().join("|");

const DAY_MS = 86_400_000;
const dayOf = (iso: string) => iso.slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

export type Totals = { days: number; clicks: number; impressions: number; pos: number; sessions: number; keyEvents: number };
const zero = (days: number): Totals => ({ days, clicks: 0, impressions: 0, pos: 0, sessions: 0, keyEvents: 0 });

/** Sums the days in [from, to] (inclusive). `days` is the window's length, not the number of rows. */
export function sumDays(days: ImpactDay[], from: string, to: string): Totals {
  const t = zero(Math.max(0, daysBetween(from, to) + 1));
  for (const d of days) {
    if (d.date < from || d.date > to) continue;
    t.clicks += d.clicks;
    t.impressions += d.impressions;
    t.pos += d.pos;
    t.sessions += d.sessions;
    t.keyEvents += d.keyEvents;
  }
  return t;
}

/** The two windows around a fix for a source whose numbers end on `end`: before = the 28 days up to the day before
    the fix; after = the day after the fix up to 28 days later (or `end`). null when no day after the fix has numbers. */
export function windowsFor(fixedAt: string, end: string | null) {
  const d = dayOf(fixedAt);
  const before = { from: addDays(d, -WINDOW), to: addDays(d, -1) };
  if (!end || end <= d) return { before, after: null };
  const to = addDays(d, WINDOW) < end ? addDays(d, WINDOW) : end;
  return { before, after: { from: addDays(d, 1), to } };
}

export type Change = { before: number; after: number; pct: number | null; site: number | null; lift: number | null };

const pctOf = (b: number, a: number) => (b > 0 ? ((a - b) / b) * 100 : null);

/** Per-day before → after, the change in percent, the whole site's change and the lift (change − site change). */
function change(pick: (t: Totals) => number, b: Totals, a: Totals, sb: Totals | null, sa: Totals | null): Change | null {
  if (!a.days || !b.days) return null;
  const bv = pick(b), av = pick(a);
  if (bv === 0 && av === 0) return null;
  const before = bv / b.days, after = av / a.days;
  const pct = bv >= MIN_BASE ? pctOf(before, after) : null;
  const site = sb && sa && sb.days && sa.days && pick(sb) >= MIN_BASE ? pctOf(pick(sb) / sb.days, pick(sa) / sa.days) : null;
  return { before, after, pct, site, lift: pct != null && site != null ? pct - site : null };
}

export type Speed = { metric: CruxMetric; before: number; after: number; beforeDate: string; afterDate: string; dir: "better" | "worse" | "same" | null; page: boolean };

/** For a speed fix: the real-user 75th percentile in the CrUX window that ended on or before the fix, and now
    (on the fix's first page with its own numbers, else the whole site on phones). Needs a window ending 7+ days after. */
export function speedChange(f: Pick<FixEvent, "findingId" | "module" | "pages" | "fixedAt">, crux: CruxData | null | undefined): Speed | null {
  if (!crux) return null;
  const metric = metricOfFinding({ id: f.findingId, module: f.module } as Finding);
  if (!metric) return null;
  const want = new Set(f.pages.map(gaPath));
  const page = crux.pages.find((p) => p.rec?.metrics[metric] && want.has(gaPath(p.url)))?.rec ?? null;
  const rec: CruxRecord | null = page ?? crux.site.phone;
  const s = rec?.metrics[metric];
  if (!rec || !s) return null;
  const d = dayOf(f.fixedAt);
  let bi = -1, ai = -1;
  rec.dates.forEach((date, i) => {
    if (s.p75[i] == null) return;
    if (date <= d) bi = i;
    ai = i;
  });
  if (bi < 0 || ai <= bi || daysBetween(d, rec.dates[ai]) < MIN_DAYS) return null;
  const before = s.p75[bi]!, after = s.p75[ai]!;
  return { metric, before, after, beforeDate: rec.dates[bi], afterDate: rec.dates[ai], dir: direction(metric, after, before), page: !!page };
}

export type State = "measuring" | "better" | "worse" | "flat" | "nodata";
export type Impact = {
  fix: FixSeries;
  /** Days of numbers since the fix (the longer of Search Console and Analytics). */
  daysAfter: number;
  sitewide: boolean;
  clicks: Change | null;
  impressions: Change | null;
  sessions: Change | null;
  keyEvents: Change | null;
  /** Average position before and after (lower is better). */
  position: { before: number; after: number } | null;
  speed: Speed | null;
  /** Which number the verdict is based on. */
  basis: "clicks" | "sessions" | "keyEvents" | "speed" | null;
  state: State;
};

/** Everything about one fix: the before/after numbers, the baseline and the verdict. */
export function impactOf(fix: FixSeries, d: Pick<ImpactData, "gscEnd" | "ga4End" | "site">, crux?: CruxData | null): Impact {
  const sitewide = fix.pages.length === 0;
  const days = sitewide ? d.site : fix.days;
  const g = windowsFor(fix.fixedAt, d.gscEnd);
  const a = windowsFor(fix.fixedAt, d.ga4End);
  const gb = sumDays(days, g.before.from, g.before.to), ga = g.after ? sumDays(days, g.after.from, g.after.to) : zero(0);
  const ab = sumDays(days, a.before.from, a.before.to), aa = a.after ? sumDays(days, a.after.from, a.after.to) : zero(0);
  const base = !sitewide;
  const sgb = base ? sumDays(d.site, g.before.from, g.before.to) : null, sga = base && g.after ? sumDays(d.site, g.after.from, g.after.to) : null;
  const sab = base ? sumDays(d.site, a.before.from, a.before.to) : null, saa = base && a.after ? sumDays(d.site, a.after.from, a.after.to) : null;
  const gscOn = !!d.gscEnd, ga4On = !!d.ga4End;
  const clicks = gscOn ? change((t) => t.clicks, gb, ga, sgb, sga) : null;
  const impressions = gscOn ? change((t) => t.impressions, gb, ga, sgb, sga) : null;
  const sessions = ga4On ? change((t) => t.sessions, ab, aa, sab, saa) : null;
  const keyEvents = ga4On ? change((t) => t.keyEvents, ab, aa, sab, saa) : null;
  const position = gscOn && gb.impressions > 0 && ga.impressions > 0 ? { before: gb.pos / gb.impressions, after: ga.pos / ga.impressions } : null;
  const speed = speedChange(fix, crux);
  const daysAfter = Math.max(gscOn ? ga.days : 0, ga4On ? aa.days : 0);

  const score = (c: Change | null) => (c ? (c.lift ?? c.pct) : null);
  const pick = ([["clicks", clicks], ["sessions", sessions], ["keyEvents", keyEvents]] as const).find(([, c]) => score(c) != null);
  let basis: Impact["basis"] = null;
  let state: State = "nodata";
  if (pick) {
    basis = pick[0];
    const s = score(pick[1])!;
    // A site-wide fix has no baseline to take out, so it needs a bigger change to count.
    const lim = sitewide ? FLAT * 2 : FLAT;
    state = daysAfter < MIN_DAYS ? "measuring" : s >= lim ? "better" : s <= -lim ? "worse" : "flat";
  } else if (speed?.dir) {
    basis = "speed";
    state = speed.dir === "same" ? "flat" : speed.dir;
  } else if ((gscOn || ga4On) && daysAfter < MIN_DAYS) state = "measuring";
  return { fix, daysAfter, sitewide, clicks, impressions, sessions, keyEvents, position, speed, basis, state };
}

/** All fixes, newest first. */
export function impacts(d: ImpactData, crux?: CruxData | null): Impact[] {
  return d.fixes.map((f) => impactOf(f, d, crux)).sort((a, b) => b.fix.fixedAt.localeCompare(a.fix.fixedAt));
}

/** Counts for the summary line, and the extra (or lost) Google clicks a day on the fixed pages, over the site's trend. */
export function impactSummary(list: Impact[]) {
  const n = (s: State) => list.filter((i) => i.state === s).length;
  let extra = 0;
  for (const i of list) {
    const c = i.clicks;
    if (!c || i.sitewide || i.state === "measuring" || i.state === "nodata") continue;
    // What the pages would get a day had they moved with the site, against what they get.
    const expected = c.site != null ? c.before * (1 + c.site / 100) : c.before;
    extra += c.after - expected;
  }
  return { total: list.length, better: n("better"), worse: n("worse"), flat: n("flat"), measuring: n("measuring"), nodata: n("nodata"), extraClicksPerDay: extra };
}

/** "+12%" / "−8%" / "–". */
export const fmtPct = (v: number | null | undefined) => (v == null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}%`);
export const fmtPerDay = (v: number) => (v >= 10 ? Math.round(v).toLocaleString("en-GB") : v.toFixed(1));

export const STATE_LABEL: Record<State, string> = { measuring: "Measuring", better: "Helped", worse: "Dropped", flat: "No clear change", nodata: "No data yet" };
const BASIS_LABEL = { clicks: "Google clicks", sessions: "visits", keyEvents: "key events", speed: "real-user speed" } as const;

/** A sentence about one fix, for the briefs. */
export function impactLine(i: Impact, key: (k: FixSeries) => string = (f) => f.key): string {
  const f = i.fix;
  const where = i.sitewide ? "site-wide" : `${f.pages.length} page${f.pages.length === 1 ? "" : "s"}`;
  const bits: string[] = [];
  const c = (label: string, x: Change | null) => {
    if (!x) return;
    bits.push(`${label} ${fmtPerDay(x.before)} → ${fmtPerDay(x.after)}/day (${fmtPct(x.pct)}${x.site != null ? `, site ${fmtPct(x.site)}` : ""})`);
  };
  c("clicks", i.clicks);
  c("visits", i.sessions);
  c("key events", i.keyEvents);
  if (i.position) bits.push(`position ${i.position.before.toFixed(1)} → ${i.position.after.toFixed(1)}`);
  if (i.speed) bits.push(`${METRIC_SHORT[i.speed.metric]} ${fmtMetric(i.speed.metric, i.speed.before)} → ${fmtMetric(i.speed.metric, i.speed.after)} (real users${i.speed.page ? "" : ", whole site"})`);
  const verdict = i.state === "measuring" ? `measuring (${i.daysAfter} of ${MIN_DAYS}+ days)` : i.state === "nodata" ? "no numbers yet" : `${STATE_LABEL[i.state].toLowerCase()}${i.basis ? ` (by ${BASIS_LABEL[i.basis]})` : ""}`;
  return `[${key(f)}] ${f.title}: fixed ${dayOf(f.fixedAt)}, ${where}; ${verdict}${bits.length ? `; ${bits.join(", ")}` : ""}${f.stillFound ? "; still found in the latest scan" : ""}.`;
}

/** Fix impact in a few lines, for the assistant, the AI insights and the MCP tool. */
export function impactBrief(d: ImpactData, crux?: CruxData | null, key?: (k: FixSeries) => string, max = 12): string {
  const list = impacts(d, crux);
  if (!list.length) return "";
  const s = impactSummary(list);
  const head = `Fix impact (issues the owner marked as fixed; 28 days before each fix vs the days since, per day; "site" is the whole site's change over the same days): ${s.total} fixes, ${s.better} helped, ${s.worse} dropped, ${s.flat} no clear change, ${s.measuring} still measuring${s.extraClicksPerDay ? `; about ${fmtPerDay(Math.abs(s.extraClicksPerDay))} ${s.extraClicksPerDay > 0 ? "more" : "fewer"} Google clicks a day on fixed pages than the site's trend` : ""}.`;
  return [head, ...list.slice(0, max).map((i) => impactLine(i, key))].join("\n");
}

/** Impact per finding key, for the badge on fixed findings. */
export function impactMap(d: ImpactData, crux?: CruxData | null): Map<string, Impact> {
  return new Map(impacts(d, crux).map((i) => [i.fix.key, i]));
}
