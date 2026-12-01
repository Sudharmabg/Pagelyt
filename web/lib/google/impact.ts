/* Server only. Fix impact: daily Search Console and Analytics numbers for the pages of the issues the owner marked
   as fixed, and for the whole site, from 28 days before the oldest fix to today. Two or three Search Console requests
   and one Analytics batch per refresh, whatever the number of fixes. The fixes themselves are recorded in fix_events
   (migration 0026) when they are marked. */

import { gaPath } from "./ga4-insights";
import { gJson } from "./oauth";
import { basisOf, WINDOW, type FixEvent, type FixSeries, type ImpactData, type ImpactDay } from "./impact-insights";

const WM = "https://www.googleapis.com/webmasters/v3";
const DATA = "https://analyticsdata.googleapis.com/v1beta";
/** Fixes older than this aren't measured any more (Search Console keeps 16 months, but the comparison is long done). */
export const MAX_AGE_DAYS = 120;
/** At most this many fixes and pages are asked about. */
export const MAX_FIXES = 40;
const MAX_PAGES = 150;
/** Search Console page filter: a regular expression per request, kept under Google's length limit. */
const MAX_RE = 3500;

const DAY_MS = 86_400_000;
const day = (d: Date) => d.toISOString().slice(0, 10);
const back = (d: Date, n: number) => new Date(d.getTime() - n * DAY_MS);
const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The pages asked about (paths), most recent fixes first, at most MAX_PAGES. */
export function pathsOf(fixes: FixEvent[]): string[] {
  const out: string[] = [];
  for (const f of [...fixes].sort((a, b) => b.fixedAt.localeCompare(a.fixedAt))) for (const u of f.pages) {
    const p = gaPath(u);
    if (!out.includes(p)) out.push(p);
    if (out.length >= MAX_PAGES) return out;
  }
  return out;
}

/** Search Console page filters: each a regular expression matching any of its paths on any host, with or without a
    trailing slash or query string. */
export function pageRegexes(paths: string[]): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length) out.push(`^https?://[^/]+(${cur.join("|")})/?(\\?.*)?$`);
    cur = [];
  };
  for (const p of paths) {
    const part = p === "/" ? "" : reEscape(p);
    if (cur.join("|").length + part.length + 40 > MAX_RE) flush();
    cur.push(part);
  }
  flush();
  return out;
}

type GRow = { keys?: string[]; clicks: number; impressions: number; position: number };
type Report = { rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[] };

const blank = (date: string): ImpactDay => ({ date, clicks: 0, impressions: 0, pos: 0, sessions: 0, keyEvents: 0 });
/** GA4 dates are "20261101". */
const gaDay = (v: string) => (/^\d{8}$/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}` : v);

export async function fetchImpact(
  access: string | null,
  link: { gsc_property?: string | null; ga4_property?: string | null } | null,
  fixes: FixEvent[],
  stillFound: (f: FixEvent) => boolean | null,
  now = new Date()
): Promise<ImpactData> {
  const oldest = fixes.reduce((m, f) => (f.fixedAt < m ? f.fixedAt : m), now.toISOString());
  const startD = new Date(Math.max(Date.parse(oldest) - WINDOW * DAY_MS, now.getTime() - (MAX_AGE_DAYS + WINDOW) * DAY_MS));
  const start = day(startD);
  const gscEnd = day(back(now, 3));
  const ga4End = day(back(now, 1));
  const paths = pathsOf(fixes);
  const gsc = !!(access && link?.gsc_property);
  const ga4 = !!(access && link?.ga4_property);

  const site = new Map<string, ImpactDay>();
  const byPath = new Map<string, Map<string, ImpactDay>>();
  const at = (m: Map<string, ImpactDay>, date: string) => {
    let d = m.get(date);
    if (!d) m.set(date, (d = blank(date)));
    return d;
  };
  const pathDay = (path: string, date: string) => {
    let m = byPath.get(path);
    if (!m) byPath.set(path, (m = new Map()));
    return at(m, date);
  };

  const gq = (body: Record<string, unknown>) =>
    gJson<{ rows?: GRow[] }>(access!, `${WM}/sites/${encodeURIComponent(link!.gsc_property!)}/searchAnalytics/query`, { startDate: start, endDate: gscEnd, ...body }).then((r) => r.rows ?? []);
  const [siteRows, pageRows, ga] = await Promise.all([
    gsc ? gq({ dimensions: ["date"], rowLimit: 500 }) : null,
    gsc && paths.length
      ? Promise.all(pageRegexes(paths).map((expression) => gq({ dimensions: ["date", "page"], rowLimit: 25000, dimensionFilterGroups: [{ filters: [{ dimension: "page", operator: "includingRegex", expression }] }] }))).then((x) => x.flat())
      : null,
    ga4
      ? gJson<{ reports?: Report[] }>(access!, `${DATA}/${link!.ga4_property}:batchRunReports`, {
          requests: [
            { dateRanges: [{ startDate: start, endDate: ga4End }], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "keyEvents" }], limit: 500 },
            ...(paths.length
              ? [{
                  dateRanges: [{ startDate: start, endDate: ga4End }],
                  dimensions: [{ name: "date" }, { name: "landingPage" }],
                  metrics: [{ name: "sessions" }, { name: "keyEvents" }],
                  dimensionFilter: { filter: { fieldName: "landingPage", inListFilter: { values: paths.flatMap((p) => (p === "/" ? ["/"] : [p, `${p}/`])) } } },
                  limit: 50000,
                }]
              : []),
          ],
        })
      : null,
  ]);

  for (const r of siteRows ?? []) {
    const d = at(site, r.keys?.[0] ?? "");
    d.clicks += r.clicks;
    d.impressions += r.impressions;
    d.pos += r.position * r.impressions;
  }
  for (const r of pageRows ?? []) {
    const d = pathDay(gaPath(r.keys?.[1] ?? ""), r.keys?.[0] ?? "");
    d.clicks += r.clicks;
    d.impressions += r.impressions;
    d.pos += r.position * r.impressions;
  }
  const [gaSite, gaPages] = ga?.reports ?? [];
  const num = (v?: string) => Number(v ?? 0) || 0;
  for (const r of gaSite?.rows ?? []) {
    const d = at(site, gaDay(r.dimensionValues?.[0]?.value ?? ""));
    d.sessions += num(r.metricValues?.[0]?.value);
    d.keyEvents += num(r.metricValues?.[1]?.value);
  }
  for (const r of gaPages?.rows ?? []) {
    const d = pathDay(gaPath(r.dimensionValues?.[1]?.value ?? ""), gaDay(r.dimensionValues?.[0]?.value ?? ""));
    d.sessions += num(r.metricValues?.[0]?.value);
    d.keyEvents += num(r.metricValues?.[1]?.value);
  }

  const sorted = (m: Map<string, ImpactDay>) => [...m.values()].filter((d) => d.date).sort((a, b) => a.date.localeCompare(b.date));
  const series: FixSeries[] = fixes.map((f) => {
    const sum = new Map<string, ImpactDay>();
    for (const p of new Set(f.pages.map(gaPath))) for (const d of byPath.get(p)?.values() ?? []) {
      const s = at(sum, d.date);
      s.clicks += d.clicks;
      s.impressions += d.impressions;
      s.pos += d.pos;
      s.sessions += d.sessions;
      s.keyEvents += d.keyEvents;
    }
    return { ...f, days: sorted(sum), stillFound: stillFound(f) };
  });
  return { range: { start, end: day(now) }, gscEnd: gsc ? gscEnd : null, ga4End: ga4 ? ga4End : null, site: sorted(site), fixes: series, basis: basisOf(fixes) };
}
