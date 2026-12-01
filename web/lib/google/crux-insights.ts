/* Real-user speed from the Chrome UX Report (CrUX History API) as Pagelyt caches it, and the pure calculations on
   top: pass or fail on Core Web Vitals, trends over about six months, pages that fail, and which speed findings
   real visitors feel. Client-safe (no secrets, no fetch). */

import type { Finding } from "../scan/types";
import { pageKey } from "./gsc-insights";

export type CruxMetric = "lcp" | "inp" | "cls" | "fcp" | "ttfb";
/** One metric over time, oldest first, lined up with `CruxRecord.dates`: the 75th percentile and the share of
    visits rated good and poor (0–1). null where Google had too little data that week. */
export type CruxSeries = { p75: (number | null)[]; good: (number | null)[]; poor: (number | null)[] };
/** `dates`: the last day of each 28-day collection period (weekly steps). */
export type CruxRecord = { dates: string[]; metrics: Partial<Record<CruxMetric, CruxSeries>> };
export type CruxPage = { url: string; clicks: number; rec: CruxRecord | null };
export type CruxData = {
  origin: string;
  site: { phone: CruxRecord | null; desktop: CruxRecord | null };
  /** Phone numbers for the top pages; rec null = too little Chrome traffic for its own numbers. */
  pages: CruxPage[];
  /** Where the page list came from: Search Console clicks, or the scan's crawl when it isn't connected. */
  pagesFrom: "search" | "crawl";
};

export const METRICS: CruxMetric[] = ["lcp", "inp", "cls", "fcp", "ttfb"];
/** The three that make up Core Web Vitals. */
export const CWV: CruxMetric[] = ["lcp", "inp", "cls"];
export const METRIC_NAMES: Record<CruxMetric, string> = { lcp: "Largest Contentful Paint", inp: "Interaction to Next Paint", cls: "Cumulative Layout Shift", fcp: "First Contentful Paint", ttfb: "Time to First Byte" };
export const METRIC_SHORT: Record<CruxMetric, string> = { lcp: "LCP", inp: "INP", cls: "CLS", fcp: "FCP", ttfb: "TTFB" };
/** Google's thresholds: good up to the first value, poor above the second. */
export const LIMITS: Record<CruxMetric, [number, number]> = { lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25], fcp: [1800, 3000], ttfb: [800, 1800] };

export type Rating = "good" | "ni" | "poor";
export function rateOf(m: CruxMetric, v: number): Rating {
  const [g, p] = LIMITS[m];
  return v <= g ? "good" : v <= p ? "ni" : "poor";
}

/** "2.6 s", "180 ms", "0.12". */
export function fmtMetric(m: CruxMetric, v: number | null | undefined): string {
  if (v == null) return "–";
  if (m === "cls") return v.toFixed(2);
  return v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
}

const lastIdx = (xs: (number | null)[]) => {
  for (let i = xs.length - 1; i >= 0; i--) if (xs[i] != null) return i;
  return -1;
};

export type Latest = { p75: number; good: number | null; poor: number | null; rating: Rating; date: string };

/** The most recent week with a value for this metric. */
export function latest(rec: CruxRecord | null | undefined, m: CruxMetric): Latest | null {
  const s = rec?.metrics[m];
  if (!s) return null;
  const i = lastIdx(s.p75);
  if (i < 0) return null;
  const p75 = s.p75[i]!;
  return { p75, good: s.good[i] ?? null, poor: s.poor[i] ?? null, rating: rateOf(m, p75), date: rec!.dates[i] ?? "" };
}

/** Core Web Vitals verdict: pass when LCP, INP and CLS are all good (a metric Google has no value for is left out);
    null when there are no Core Web Vitals numbers at all. `failing`: the metrics over "good". */
export function cwv(rec: CruxRecord | null | undefined): { pass: boolean; failing: CruxMetric[] } | null {
  const vals = CWV.map((m) => [m, latest(rec, m)] as const).filter(([, l]) => l);
  if (!vals.length || !latest(rec, "lcp")) return null;
  const failing = vals.filter(([, l]) => l!.rating !== "good").map(([m]) => m);
  return { pass: !failing.length, failing };
}

/** How a metric's 75th percentile moved: against about a month before (4 weekly steps) and the oldest week kept. */
export function trendOf(rec: CruxRecord | null | undefined, m: CruxMetric): { now: number; month: number | null; first: number | null; firstDate: string | null } | null {
  const s = rec?.metrics[m];
  if (!s) return null;
  const i = lastIdx(s.p75);
  if (i < 0) return null;
  const f = s.p75.findIndex((v) => v != null);
  const j = i - 4;
  return { now: s.p75[i]!, month: j >= 0 ? s.p75[j] : null, first: f >= 0 && f < i ? s.p75[f] : null, firstDate: f >= 0 && f < i ? rec!.dates[f] : null };
}

/** For a metric where less is better: "worse" when it rose 10%+ (and 0.02+ for CLS), "better" when it fell as much. */
export function direction(m: CruxMetric, now: number, before: number | null): "better" | "worse" | "same" | null {
  if (before == null) return null;
  const d = now - before;
  const big = m === "cls" ? Math.abs(d) >= 0.02 : before > 0 && Math.abs(d) / before >= 0.1;
  return !big ? "same" : d > 0 ? "worse" : "better";
}

export type FailingPage = CruxPage & { failing: CruxMetric[] };

/** Top pages whose real-user phone numbers fail Core Web Vitals, most clicks first. */
export function failingPages(d: CruxData): FailingPage[] {
  return d.pages
    .map((p) => ({ ...p, failing: cwv(p.rec)?.failing ?? [] }))
    .filter((p) => p.failing.length)
    .sort((a, b) => b.clicks - a.clicks);
}

/** The real-user metric each speed finding is about (Lighthouse audits and the scan's own checks). */
const FINDING_METRIC: Record<string, CruxMetric> = { lcp: "lcp", cls: "cls", "img-dimensions": "cls", inp: "inp", tbt: "inp", "lh-score": "lcp", "slow-response": "ttfb", "no-compression": "ttfb", "heavy-html": "ttfb", "no-caching": "ttfb", "render-blocking": "fcp" };
export const metricOfFinding = (f: Finding): CruxMetric | null => (Object.hasOwn(FINDING_METRIC, f.id) ? FINDING_METRIC[f.id] : f.module === "performance" ? "lcp" : null);

export type RealImpact = { metric: CruxMetric; failing: number; measured: number; site: Rating | null };

/** What real visitors feel of a speed finding: on its listed pages (or all top pages when it lists none), how many
    with real-user numbers are over "good" for its metric, and the whole site's rating on phones. null for findings
    that aren't about speed, or with no real-user data. */
export function realImpact(f: Finding, d: CruxData): RealImpact | null {
  const metric = metricOfFinding(f);
  if (!metric) return null;
  const want = f.pages?.rows.length ? new Set(f.pages.rows.map((r) => pageKey(r.url))) : null;
  const pages = d.pages.filter((p) => p.rec && (!want || want.has(pageKey(p.url))));
  const vals = pages.map((p) => latest(p.rec, metric)).filter((l): l is Latest => !!l);
  const site = latest(d.site.phone, metric)?.rating ?? null;
  if (!vals.length && !site) return null;
  return { metric, failing: vals.filter((l) => l.rating !== "good").length, measured: vals.length, site };
}

/** Speed findings real visitors feel (site over "good" for its metric, or a measured page that is). */
export function felt(i: RealImpact | null | undefined) {
  return !!i && (i.failing > 0 || (i.site != null && i.site !== "good"));
}

export function realImpactMap(findings: Finding[], d: CruxData, key: (f: Finding) => string): Map<string, RealImpact> {
  const m = new Map<string, RealImpact>();
  for (const f of findings) {
    const i = realImpact(f, d);
    if (i) m.set(key(f), i);
  }
  return m;
}

const line = (rec: CruxRecord | null, label: string) => {
  if (!rec) return `${label}: not enough Chrome traffic for real-user numbers.`;
  const v = cwv(rec);
  const parts = METRICS.map((m) => {
    const l = latest(rec, m);
    if (!l) return null;
    const t = trendOf(rec, m);
    const dir = t ? direction(m, t.now, t.month) : null;
    return `${METRIC_SHORT[m]} ${fmtMetric(m, l.p75)} (${l.rating === "ni" ? "needs work" : l.rating}${dir && dir !== "same" ? `, ${dir} than a month ago` : ""})`;
  }).filter(Boolean);
  return `${label}: Core Web Vitals ${v == null ? "unknown" : v.pass ? "PASS" : `FAIL (${v.failing.map((m) => METRIC_SHORT[m]).join(", ")})`}; ${parts.join(", ")}.`;
};

/** Real-user speed in a few lines, for the assistant and the AI insights. */
export function cruxBrief(d: CruxData, findings: Finding[] = [], key: (f: Finding) => string = (f) => f.id): string {
  const out = [`Real-user speed (Chrome UX Report, 75th percentile of the last 28 days, ${d.origin}):`, line(d.site.phone, "Phones"), line(d.site.desktop, "Desktops")];
  const fail = failingPages(d);
  const measured = d.pages.filter((p) => p.rec).length;
  if (d.pages.length) out.push(`Top pages (${d.pagesFrom === "search" ? "by Google clicks" : "from the crawl"}): ${measured} of ${d.pages.length} have their own phone numbers; ${fail.length} fail Core Web Vitals${fail.length ? `: ${fail.slice(0, 6).map((p) => `${p.url} (${p.failing.map((m) => `${METRIC_SHORT[m]} ${fmtMetric(m, latest(p.rec, m)?.p75)}`).join(", ")})`).join("; ")}` : ""}.`);
  const imp = findings.map((f) => [f, realImpact(f, d)] as const).filter(([, i]) => felt(i));
  if (imp.length) out.push(`Speed issues real visitors feel: ${imp.slice(0, 6).map(([f, i]) => `[${key(f)}] ${METRIC_SHORT[i!.metric]}${i!.measured ? ` over "good" on ${i!.failing} of ${i!.measured} measured pages` : ` site ${i!.site === "ni" ? "needs work" : i!.site}`}`).join(", ")}.`);
  return out.join("\n");
}
