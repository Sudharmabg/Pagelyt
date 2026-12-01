import assert from "node:assert/strict";
import { test } from "node:test";
import type { CruxData } from "./crux-insights.ts";
import { basisOf, impactBrief, impactOf, impactSummary, speedChange, sumDays, windowsFor, type FixSeries, type ImpactDay } from "./impact-insights.ts";
import { pageRegexes, pathsOf } from "./impact.ts";

const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Days from `from` for `n` days, with clicks / sessions from the functions. */
const series = (from: string, n: number, clicks: (k: number) => number, sessions: (k: number) => number = () => 0): ImpactDay[] =>
  Array.from({ length: n }, (_, k) => ({ date: add(from, k), clicks: clicks(k), impressions: clicks(k) * 20, pos: clicks(k) * 20 * (k < 28 ? 8 : 5), sessions: sessions(k), keyEvents: 0 }));
const FIX = "2026-10-29T12:00:00Z"; // the day after 28 days from 2026-10-01
const fix = (over: Partial<FixSeries> = {}): FixSeries => ({ key: "seo:meta:Missing", findingId: "meta", module: "seo", title: "Missing meta", pages: ["https://example.com/a"], fixedAt: FIX, days: [], stillFound: null, ...over });

test("windows around a fix and sums", () => {
  const w = windowsFor(FIX, "2026-11-10");
  assert.deepEqual(w.before, { from: "2026-10-01", to: "2026-10-28" });
  assert.deepEqual(w.after, { from: "2026-10-30", to: "2026-11-10" });
  assert.equal(windowsFor(FIX, "2026-12-30").after?.to, "2026-11-26"); // capped at 28 days
  assert.equal(windowsFor(FIX, "2026-10-29").after, null);
  const t = sumDays(series("2026-10-01", 40, () => 2), "2026-10-01", "2026-10-28");
  assert.equal(t.days, 28);
  assert.equal(t.clicks, 56);
  assert.equal(basisOf([{ key: "b", fixedAt: FIX }, { key: "a", fixedAt: "2026-11-01T00:00:00Z" }]), "a@2026-11-01|b@2026-10-29");
});

test("impact: per-day change, site baseline and lift decide the verdict", () => {
  // Pages: 10 a day before, 15 after (+50%). Site: 100 → 110 (+10%). Lift +40 → helped.
  const site = series("2026-10-01", 56, (k) => (k < 28 ? 100 : 110), () => 50);
  const pages = series("2026-10-01", 56, (k) => (k < 28 ? 10 : 15), (k) => (k < 28 ? 20 : 20));
  const i = impactOf(fix({ days: pages }), { gscEnd: "2026-11-25", ga4End: "2026-11-25", site });
  assert.equal(i.state, "better");
  assert.equal(i.basis, "clicks");
  assert.equal(Math.round(i.clicks!.pct!), 50);
  assert.equal(Math.round(i.clicks!.site!), 10);
  assert.equal(Math.round(i.clicks!.lift!), 40);
  assert.equal(Math.round(i.sessions!.pct!), 0);
  assert.equal(i.position?.before, 8);
  assert.equal(i.position?.after, 5);
  assert.equal(i.daysAfter, 27);
  // Same pages, but the whole site rose by 50% too: no clear change.
  const up = series("2026-10-01", 56, (k) => (k < 28 ? 100 : 150));
  assert.equal(impactOf(fix({ days: pages }), { gscEnd: "2026-11-25", ga4End: null, site: up }).state, "flat");
  // Only 4 days after: measuring.
  assert.equal(impactOf(fix({ days: pages }), { gscEnd: "2026-11-02", ga4End: null, site }).state, "measuring");
  // Site-wide fix: judged on the site's own numbers, no baseline.
  const sw = impactOf(fix({ pages: [] }), { gscEnd: "2026-11-25", ga4End: null, site });
  assert.equal(sw.sitewide, true);
  assert.equal(sw.clicks!.site, null);
  assert.equal(sw.state, "flat"); // +10% with no baseline is under the site-wide bar (20)
});

test("impact: no numbers, summary and brief", () => {
  const none = impactOf(fix(), { gscEnd: null, ga4End: null, site: [] });
  assert.equal(none.state, "nodata");
  const site = series("2026-10-01", 56, () => 100);
  const pages = series("2026-10-01", 56, (k) => (k < 28 ? 10 : 6));
  const d = { range: { start: "2026-10-01", end: "2026-11-28" }, gscEnd: "2026-11-25", ga4End: null, site, fixes: [fix({ days: pages, stillFound: true })], basis: "" };
  const s = impactSummary([impactOf(d.fixes[0], d)]);
  assert.equal(s.worse, 1);
  assert.equal(Math.round(s.extraClicksPerDay), -4);
  const b = impactBrief(d);
  assert.match(b, /1 fixes, 0 helped, 1 dropped/);
  assert.match(b, /\[seo:meta:Missing\] Missing meta: fixed 2026-10-29, 1 page; dropped \(by Google clicks\); clicks 10 → 6\.0\/day \(−40%, site 0%\)/);
  assert.match(b, /still found in the latest scan/);
});

test("speed change for speed fixes from the CrUX history", () => {
  const crux: CruxData = {
    origin: "https://example.com",
    site: { phone: { dates: ["2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15"], metrics: { lcp: { p75: [3600, 3500, 3000, 2400], good: [0.5, 0.5, 0.6, 0.8], poor: [0.2, 0.2, 0.1, 0.05] } } }, desktop: null },
    pages: [],
    pagesFrom: "crawl",
  };
  const s = speedChange({ findingId: "lcp", module: "performance", pages: ["https://example.com/a"], fixedAt: FIX }, crux)!;
  assert.deepEqual([s.before, s.after, s.dir, s.page], [3600, 2400, "better", false]);
  assert.equal(speedChange({ findingId: "meta", module: "seo", pages: [], fixedAt: FIX }, crux), null);
  // A speed fix with no traffic numbers is judged on speed.
  const i = impactOf(fix({ findingId: "lcp", module: "performance" }), { gscEnd: null, ga4End: null, site: [] }, crux);
  assert.deepEqual([i.basis, i.state], ["speed", "better"]);
});

test("pages asked about and the Search Console filters", () => {
  const p = pathsOf([
    { key: "a", findingId: "a", module: "seo", title: "A", pages: ["https://example.com/x/", "https://www.example.com/y?z=1"], fixedAt: "2026-10-01T00:00:00Z" },
    { key: "b", findingId: "b", module: "seo", title: "B", pages: ["https://example.com/", "https://example.com/x"], fixedAt: "2026-11-01T00:00:00Z" },
  ]);
  assert.deepEqual(p, ["/", "/x", "/y"]);
  const [re] = pageRegexes(["/", "/x", "/a.b"]).map((x) => new RegExp(x));
  assert.ok(re.test("https://example.com/"));
  assert.ok(re.test("https://www.example.com/x/"));
  assert.ok(re.test("https://example.com/a.b?utm=1"));
  assert.ok(!re.test("https://example.com/axb"));
  assert.ok(!re.test("https://example.com/x/deeper"));
  assert.ok(pageRegexes(Array.from({ length: 400 }, (_, i) => `/a-fairly-long-path-number-${i}`)).length > 1);
});
