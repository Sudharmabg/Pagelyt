/* Search Console data as Pagelyt caches it, and the pure calculations on top of it: real traffic per finding,
   striking-distance queries, pages with a low click rate for their position, traffic drops and pages Google has not
   indexed. Client-safe (no secrets, no fetch), so the dashboard and the assistant use the same numbers. */

import type { Finding, ModuleKey } from "../scan/types";

export type GscRow = { clicks: number; impressions: number; ctr: number; position: number };
export type GscPage = GscRow & { url: string; prevClicks: number; prevImpressions: number };
export type GscQuery = GscRow & { query: string; page: string };
export type GscInspection = { url: string; verdict: string; coverage: string | null; lastCrawl: string | null; googleCanonical: string | null; userCanonical: string | null };
/** Clicks and impressions for one device type or country (Search Console's own codes: MOBILE, DESKTOP, TABLET; ISO 3166-1 alpha-3). */
export type GscSplit = { key: string; clicks: number; impressions: number };
/** One search (all pages together) with the window before it. prevPosition null: not seen before. */
export type GscSearch = { query: string; clicks: number; impressions: number; position: number; prevClicks: number; prevImpressions: number; prevPosition: number | null };
/** One rich result type (Search Console's searchAppearance codes) with the window before it. */
export type GscLook = GscSplit & { prevClicks: number; prevImpressions: number };
export type GscData = {
  property: string;
  /** Length of the window in days (7, 28 or 90). Older caches have none: 28. */
  days?: number;
  devices?: GscSplit[];
  countries?: GscSplit[];
  range: { start: string; end: string };
  prevRange: { start: string; end: string };
  totals: GscRow & { prevClicks: number; prevImpressions: number };
  daily: { date: string; clicks: number; impressions: number }[];
  pages: GscPage[];
  queries: GscQuery[];
  /** Searches with their before numbers (caches from before this field have none). */
  searches?: GscSearch[];
  /** Clicks by rich result type; empty when the site has none. */
  appearance?: GscLook[];
  inspections: GscInspection[];
  /** How many pages the scan knows about that Google can be asked about (the inspections cover some of them, more on each refresh). */
  inspectTotal?: number;
};

/** Same page whatever the scheme, "www.", trailing slash or #fragment. */
export function pageKey(u: string): string {
  try {
    const x = new URL(u);
    const host = x.hostname.toLowerCase().replace(/^www\./, "");
    const path = x.pathname.replace(/\/+$/, "") || "/";
    return `${host}${path}${x.search}`;
  } catch {
    return u.toLowerCase();
  }
}

export function pageIndex(d: GscData): Map<string, GscPage> {
  const m = new Map<string, GscPage>();
  for (const p of d.pages) {
    const k = pageKey(p.url);
    const had = m.get(k);
    // http and https (or www and not) can be listed separately: add them up.
    if (had) m.set(k, { ...had, clicks: had.clicks + p.clicks, impressions: had.impressions + p.impressions, prevClicks: had.prevClicks + p.prevClicks, prevImpressions: had.prevImpressions + p.prevImpressions });
    else m.set(k, p);
  }
  return m;
}

/** Areas whose problems hit the whole site rather than one page. */
export const SITEWIDE = new Set<ModuleKey>(["health", "security", "domain", "privacy", "code"]);

export type Traffic = { clicks: number; impressions: number; scope: "pages" | "homepage" | "site"; pages: number };

/** The Google traffic a finding puts at risk over the last 28 days: its listed pages, otherwise the whole site for
    site-wide areas, otherwise the homepage the scan checked. */
export function trafficFor(f: Finding, d: GscData, homeUrl: string, idx = pageIndex(d)): Traffic {
  if (f.pages?.rows.length) {
    let clicks = 0, impressions = 0, pages = 0;
    for (const k of new Set(f.pages.rows.map((r) => pageKey(r.url)))) {
      const p = idx.get(k);
      if (p) {
        clicks += p.clicks;
        impressions += p.impressions;
        pages++;
      }
    }
    return { clicks, impressions, scope: "pages", pages };
  }
  if (SITEWIDE.has(f.module)) return { clicks: d.totals.clicks, impressions: d.totals.impressions, scope: "site", pages: 0 };
  const h = idx.get(pageKey(homeUrl));
  return { clicks: h?.clicks ?? 0, impressions: h?.impressions ?? 0, scope: "homepage", pages: h ? 1 : 0 };
}

export function trafficMap(findings: Finding[], d: GscData, homeUrl: string, key: (f: Finding) => string): Map<string, Traffic> {
  const idx = pageIndex(d);
  return new Map(findings.map((f) => [key(f), trafficFor(f, d, homeUrl, idx)]));
}

const SEV = { high: 3, medium: 2, low: 1 } as const;
/** Most important first, then the most Google clicks at stake. */
export function byTraffic(findings: Finding[], t: Map<string, Traffic>, key: (f: Finding) => string): Finding[] {
  return [...findings].sort((a, b) => SEV[b.severity] - SEV[a.severity] || (t.get(key(b))?.clicks ?? 0) - (t.get(key(a))?.clicks ?? 0) || (t.get(key(b))?.impressions ?? 0) - (t.get(key(a))?.impressions ?? 0));
}

/** Queries just off page one (average position 8 to 20) with enough impressions to matter. */
export function strikingDistance(d: GscData, max = 15): GscQuery[] {
  return d.queries.filter((q) => q.position >= 8 && q.position <= 20 && q.impressions >= 20).sort((a, b) => b.impressions - a.impressions).slice(0, max);
}

/* A rough click-rate benchmark for positions 1 to 10 (organic results, all devices). Used only to flag pages that
   get far fewer clicks than their position suggests, never shown as a precise figure. */
const CTR_AT = [0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018];
export const expectedCtr = (pos: number) => CTR_AT[Math.min(9, Math.max(0, Math.round(pos) - 1))];

/** Pages on page one whose click rate is under half the benchmark: usually a weak title or description. */
export function lowCtr(d: GscData, max = 10): (GscPage & { expected: number })[] {
  return d.pages
    .filter((p) => p.position <= 10 && p.impressions >= 100 && p.ctr < expectedCtr(p.position) * 0.5)
    .map((p) => ({ ...p, expected: expectedCtr(p.position) }))
    .sort((a, b) => b.impressions * (b.expected - b.ctr) - a.impressions * (a.expected - a.ctr))
    .slice(0, max);
}

/** Pages that lost at least 30% of their clicks compared with the 28 days before (and had at least 10 to lose). */
export function drops(d: GscData, max = 10): (GscPage & { lost: number })[] {
  return d.pages
    .filter((p) => p.prevClicks >= 10 && p.clicks < p.prevClicks * 0.7)
    .map((p) => ({ ...p, lost: p.prevClicks - p.clicks }))
    .sort((a, b) => b.lost - a.lost)
    .slice(0, max);
}

/** Findings that list this page, for "what changed on the pages that dropped". */
export function findingsOn(url: string, findings: Finding[]): Finding[] {
  const k = pageKey(url);
  return findings.filter((f) => f.pages?.rows.some((r) => pageKey(r.url) === k));
}

export const notIndexed = (d: GscData) => d.inspections.filter((i) => i.verdict !== "PASS");

export const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null);

const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");

/* ---------- Brand vs non-brand ---------- */

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Cleans an owner-typed list: lower case, no duplicates, 2 to 40 characters, at most 20 terms. */
export function cleanBrandTerms(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out = new Set<string>();
  for (const t of list) if (typeof t === "string" && norm(t).length >= 2 && norm(t).length <= 40) out.add(norm(t));
  return [...out].slice(0, 20);
}

/** Whether a search names the brand: a term inside it, also with the spaces taken out ("page lyt" = "pagelyt"). */
export function brandMatcher(terms: string[]): (query: string) => boolean {
  const ts = terms.map(norm).filter(Boolean);
  const tight = ts.map((t) => t.replace(/ /g, ""));
  return (query: string) => {
    if (!ts.length) return false;
    const q = norm(query);
    const qt = q.replace(/ /g, "");
    return ts.some((t, i) => (t.length < 4 ? ` ${q} `.includes(` ${t} `) : q.includes(t) || qt.includes(tight[i])));
  };
}

export type SplitSide = { clicks: number; impressions: number; prevClicks: number; prevImpressions: number; searches: number; top: string[] };
export type BrandSplit = { brand: SplitSide; other: SplitSide; hasPrev: boolean; named: number };

/** Clicks and impressions from searches that name the brand against all others. Uses the per-search rows (with the
    window before) when the cache has them, else adds up the search+page rows. `named`: the share of all clicks that
    Google reports a search for (the rest are anonymised and can't be split). */
export function brandSplit(d: GscData, terms: string[]): BrandSplit {
  const isBrand = brandMatcher(terms);
  const rows: GscSearch[] = d.searches ?? [...d.queries.reduce((m, r) => {
    const had = m.get(r.query);
    m.set(r.query, had ? { ...had, clicks: had.clicks + r.clicks, impressions: had.impressions + r.impressions } : { query: r.query, clicks: r.clicks, impressions: r.impressions, position: r.position, prevClicks: 0, prevImpressions: 0, prevPosition: null });
    return m;
  }, new Map<string, GscSearch>()).values()];
  const side = (): SplitSide => ({ clicks: 0, impressions: 0, prevClicks: 0, prevImpressions: 0, searches: 0, top: [] });
  const brand = side(), other = side();
  for (const r of [...rows].sort((a, b) => b.clicks - a.clicks)) {
    const s = isBrand(r.query) ? brand : other;
    s.clicks += r.clicks;
    s.impressions += r.impressions;
    s.prevClicks += r.prevClicks;
    s.prevImpressions += r.prevImpressions;
    if (r.clicks || r.impressions) s.searches++;
    if (s.top.length < 5 && r.clicks > 0) s.top.push(r.query);
  }
  const named = d.totals.clicks ? Math.min(1, (brand.clicks + other.clicks) / d.totals.clicks) : 0;
  return { brand, other, hasPrev: !!d.searches, named };
}

/* ---------- Pages competing for the same search ---------- */

export type Competing = { query: string; clicks: number; impressions: number; main: string; pages: (GscRow & { url: string; share: number })[] };

/** Searches where two or more of the site's pages each take a real share (10%+) of the impressions. The main page
    is the one with the most clicks (then the best position); the others split the signals. Brand searches are left
    out (home and about pages sharing the brand name is normal). */
export function competing(d: GscData, brand: string[] = [], max = 20): Competing[] {
  const isBrand = brandMatcher(brand);
  const by = new Map<string, Map<string, GscQuery>>();
  for (const r of d.queries) {
    if (!r.query || isBrand(r.query)) continue;
    const pages = by.get(r.query) ?? new Map<string, GscQuery>();
    const k = pageKey(r.page);
    const had = pages.get(k);
    pages.set(k, had ? { ...had, clicks: had.clicks + r.clicks, impressions: had.impressions + r.impressions, position: Math.min(had.position, r.position) } : r);
    by.set(r.query, pages);
  }
  const out: Competing[] = [];
  for (const [query, pages] of by) {
    if (pages.size < 2) continue;
    const rows = [...pages.values()];
    const impressions = rows.reduce((a, r) => a + r.impressions, 0);
    if (impressions < 50) continue;
    const real = rows.filter((r) => r.impressions >= 10 && r.impressions / impressions >= 0.1);
    if (real.length < 2) continue;
    real.sort((a, b) => b.clicks - a.clicks || a.position - b.position);
    out.push({
      query,
      clicks: rows.reduce((a, r) => a + r.clicks, 0),
      impressions,
      main: real[0].page,
      pages: real.slice(0, 5).map((r) => ({ url: r.page, clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position, share: r.impressions / impressions })),
    });
  }
  return out.sort((a, b) => b.impressions - a.impressions).slice(0, max);
}

/** The competing searches a page is part of, for the page drill. */
export const competingOn = (url: string, list: Competing[]) => list.filter((c) => c.pages.some((p) => pageKey(p.url) === pageKey(url)));

/* ---------- Searches that lost or gained clicks ---------- */

export type SearchMove = GscSearch & { change: number; page: string | null };

/** The page a search lands on most (by clicks, then impressions). */
export function topPageFor(d: GscData, query: string): string | null {
  let best: GscQuery | null = null;
  for (const r of d.queries) if (r.query === query && (!best || r.clicks > best.clicks || (r.clicks === best.clicks && r.impressions > best.impressions))) best = r;
  return best?.page ?? null;
}

/** Searches down at least 30% on the window before (with 5+ clicks to lose). Needs the per-search rows. */
export function searchDrops(d: GscData, max = 20): SearchMove[] {
  return (d.searches ?? [])
    .filter((s) => s.prevClicks >= 5 && s.clicks < s.prevClicks * 0.7)
    .map((s) => ({ ...s, change: s.clicks - s.prevClicks, page: topPageFor(d, s.query) }))
    .sort((a, b) => a.change - b.change)
    .slice(0, max);
}

/** Searches up at least 50% (or new) with 5+ clicks now. */
export function searchRises(d: GscData, max = 20): SearchMove[] {
  return (d.searches ?? [])
    .filter((s) => s.clicks >= 5 && s.clicks >= s.prevClicks * 1.5)
    .map((s) => ({ ...s, change: s.clicks - s.prevClicks, page: topPageFor(d, s.query) }))
    .sort((a, b) => b.change - a.change)
    .slice(0, max);
}

/** Searches that lost clicks and land on this page. */
export const dropsOn = (url: string, list: SearchMove[]) => list.filter((m) => m.page && pageKey(m.page) === pageKey(url));

/* ---------- Search appearance (rich results) ---------- */

const LOOKS: Record<string, string> = {
  AMP_BLUE_LINK: "AMP result",
  AMP_TOP_STORIES: "AMP top stories",
  BREADCRUMB: "Breadcrumbs",
  EVENT: "Event",
  EVENT_DETAILS: "Event details",
  EVENT_LISTING: "Event listing",
  FAQ_RICH_RESULT: "FAQ",
  HOWTO_RICH_RESULT: "How-to",
  JOB_DETAILS: "Job details",
  JOB_LISTING: "Job listing",
  LEARNING_VIDEOS: "Learning videos",
  MERCHANT_LISTINGS: "Merchant listings",
  ORGANIC_SHOPPING: "Shopping (organic)",
  PRACTICE_PROBLEMS: "Practice problems",
  PRODUCT_SNIPPETS: "Product snippets",
  RECIPE_FEATURE: "Recipe (feature)",
  RECIPE_RICH_SNIPPET: "Recipe snippet",
  REVIEW_SNIPPET: "Review stars",
  SPECIAL_ANNOUNCEMENT: "Special announcement",
  TRANSLATED_RESULT: "Translated result",
  VIDEO: "Video",
  WEBLITE: "Web Light",
  SITELINKS: "Sitelinks",
};
export const lookName = (key: string) => (Object.hasOwn(LOOKS, key) ? LOOKS[key] : null) ?? key.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Scan findings about structured data (the markup rich results come from). */
export const SCHEMA_FINDINGS = ["no-structured-data", "bad-json-ld", "schema-required", "schema-recommended", "crawl-schema-incomplete"];

/** Search Console in a few lines, for the assistant's instructions. */
export function gscBrief(d: GscData, findings: Finding[], homeUrl: string, key: (f: Finding) => string, brand: string[] = []): string {
  const out: string[] = [];
  const c = change(d.totals.clicks, d.totals.prevClicks);
  out.push(`Google Search Console (${d.property}), ${d.range.start} to ${d.range.end}: ${n0(d.totals.clicks)} clicks${c == null ? "" : ` (${c > 0 ? "+" : ""}${c}% vs the 28 days before)`}, ${n0(d.totals.impressions)} impressions, average position ${d.totals.position.toFixed(1)}.`);
  const t = trafficMap(findings, d, homeUrl, key);
  const top = byTraffic(findings, t, key).filter((f) => (t.get(key(f))?.clicks ?? 0) > 0).slice(0, 8);
  if (top.length) out.push(`Clicks at stake per open issue (28 days): ${top.map((f) => `[${f.id}] ${n0(t.get(key(f))!.clicks)}`).join(", ")}.`);
  const sd = strikingDistance(d, 6);
  if (sd.length) out.push(`Near page one (position 8–20): ${sd.map((q) => `"${q.query}" pos ${q.position.toFixed(1)}, ${n0(q.impressions)} impressions`).join("; ")}.`);
  const dr = drops(d, 4);
  if (dr.length) out.push(`Pages that lost clicks: ${dr.map((p) => `${p.url} ${n0(p.prevClicks)}→${n0(p.clicks)}`).join("; ")}.`);
  const ni = notIndexed(d);
  if (ni.length) out.push(`Not indexed by Google: ${ni.slice(0, 5).map((i) => `${i.url} (${i.coverage ?? i.verdict})`).join("; ")}.`);
  if (brand.length) {
    const b = brandSplit(d, brand);
    const pc = (s: SplitSide) => (b.hasPrev ? change(s.clicks, s.prevClicks) : null);
    const fmt = (s: SplitSide) => `${n0(s.clicks)} clicks${pc(s) == null ? "" : ` (${pc(s)! > 0 ? "+" : ""}${pc(s)}%)`}`;
    out.push(`Brand searches (${brand.join(", ")}): ${fmt(b.brand)}; non-brand: ${fmt(b.other)}${b.named < 0.95 ? ` (Google names the search for ${Math.round(b.named * 100)}% of clicks)` : ""}.`);
  }
  const cp = competing(d, brand, 4);
  if (cp.length) out.push(`Pages competing for the same search: ${cp.map((c) => `"${c.query}" (${n0(c.impressions)} impressions) split across ${c.pages.map((p) => `${p.url} ${Math.round(p.share * 100)}%`).join(", ")}`).join("; ")}.`);
  const sl = searchDrops(d, 5);
  if (sl.length) out.push(`Searches that lost clicks: ${sl.map((m) => `"${m.query}" ${n0(m.prevClicks)}→${n0(m.clicks)}${m.prevPosition ? `, pos ${m.prevPosition.toFixed(1)}→${m.position ? m.position.toFixed(1) : "gone"}` : ""}${m.page ? ` (${m.page})` : ""}`).join("; ")}.`);
  const sr = searchRises(d, 3);
  if (sr.length) out.push(`Rising searches: ${sr.map((m) => `"${m.query}" ${n0(m.prevClicks)}→${n0(m.clicks)}`).join("; ")}.`);
  const lk = (d.appearance ?? []).filter((a) => a.clicks || a.impressions);
  if (lk.length) out.push(`Rich results: ${lk.slice(0, 6).map((a) => `${lookName(a.key)} ${n0(a.clicks)} clicks / ${n0(a.impressions)} impressions`).join("; ")}.`);
  return out.join("\n");
}
