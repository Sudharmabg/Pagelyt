import assert from "node:assert/strict";
import { test } from "node:test";
import type { Finding } from "../scan/types.ts";
import { toRecord } from "./crux.ts";
import { cruxBrief, cwv, direction, failingPages, felt, fmtMetric, latest, metricOfFinding, realImpact, trendOf, type CruxData, type CruxRecord } from "./crux-insights.ts";

const dates = ["2026-10-04", "2026-10-11", "2026-10-18", "2026-10-25", "2026-11-01", "2026-11-08"];
const series = (p75: (number | null)[]) => ({ p75, good: p75.map((v) => (v == null ? null : 0.7)), poor: p75.map((v) => (v == null ? null : 0.1)) });
const rec = (lcp: (number | null)[], inp: (number | null)[], cls: (number | null)[]): CruxRecord => ({ dates, metrics: { lcp: series(lcp), inp: series(inp), cls: series(cls) } });
const F = (id: string, module = "performance", urls: string[] = []) => ({ id, module, severity: "warning", title: id, ...(urls.length ? { pages: { rows: urls.map((url) => ({ url })) } } : {}) }) as unknown as Finding;

test("toRecord: maps names, string numbers, NaN and the good/poor bins", () => {
  const r = toRecord({
    record: {
      metrics: {
        largest_contentful_paint: { percentilesTimeseries: { p75s: [2000, "2600"] }, histogramTimeseries: [{ densities: [0.8, "0.6"] }, { densities: [0.1, 0.3] }, { densities: [0.1, 0.1] }] },
        experimental_time_to_first_byte: { percentilesTimeseries: { p75s: ["NaN", 900] } },
        round_trip_time: { percentilesTimeseries: { p75s: [100, 100] } },
        cumulative_layout_shift: { percentilesTimeseries: { p75s: [null, null] } },
      },
      collectionPeriods: [{ lastDate: { year: 2026, month: 11, day: 1 } }, { lastDate: { year: 2026, month: 11, day: 8 } }],
    },
  });
  assert.deepEqual(r?.dates, ["2026-11-01", "2026-11-08"]);
  assert.deepEqual(r?.metrics.lcp, { p75: [2000, 2600], good: [0.8, 0.6], poor: [0.1, 0.1] });
  assert.deepEqual(r?.metrics.ttfb?.p75, [null, 900]);
  assert.equal(r?.metrics.cls, undefined); // all empty
  assert.equal(Object.keys(r!.metrics).length, 2); // round_trip_time ignored
  assert.equal(toRecord({}), null);
});

test("latest, cwv and trends", () => {
  const r = rec([2000, 2100, 2200, 2300, 2400, null], [150, 150, 150, 150, 250, 260], [0.05, 0.05, 0.05, 0.05, 0.05, 0.05]);
  assert.equal(latest(r, "lcp")?.p75, 2400); // skips the empty last week
  assert.equal(latest(r, "lcp")?.date, "2026-11-01");
  assert.deepEqual(cwv(r), { pass: false, failing: ["inp"] });
  assert.deepEqual(cwv(rec([2000], [100], [0.01])), { pass: true, failing: [] });
  assert.equal(cwv(null), null);
  const t = trendOf(r, "inp")!;
  assert.equal(t.now, 260);
  assert.equal(t.month, 150);
  assert.equal(t.firstDate, "2026-10-04");
  assert.equal(direction("inp", t.now, t.month), "worse");
  assert.equal(direction("cls", 0.1, 0.09), "same");
  assert.equal(direction("lcp", 2000, 2500), "better");
  assert.equal(fmtMetric("lcp", 2640), "2.6 s");
  assert.equal(fmtMetric("inp", 180), "180 ms");
  assert.equal(fmtMetric("cls", 0.123), "0.12");
});

const data: CruxData = {
  origin: "https://example.com",
  site: { phone: rec([3000], [150], [0.05]), desktop: rec([1800], [80], [0.02]) },
  pages: [
    { url: "https://example.com/a", clicks: 10, rec: rec([4500], [150], [0.05]) },
    { url: "https://example.com/b", clicks: 50, rec: rec([2000], [150], [0.3]) },
    { url: "https://example.com/c", clicks: 30, rec: rec([2000], [150], [0.05]) },
    { url: "https://example.com/d", clicks: 90, rec: null },
  ],
  pagesFrom: "search",
};

test("failing pages and what real visitors feel of each finding", () => {
  assert.deepEqual(failingPages(data).map((p) => [p.url, p.failing]), [["https://example.com/b", ["cls"]], ["https://example.com/a", ["lcp"]]]);
  assert.equal(metricOfFinding(F("img-dimensions")), "cls");
  assert.equal(metricOfFinding(F("unknown-perf")), "lcp");
  assert.equal(metricOfFinding(F("missing-title", "seo")), null);
  assert.deepEqual(realImpact(F("lcp"), data), { metric: "lcp", failing: 1, measured: 3, site: "ni" });
  assert.deepEqual(realImpact(F("cls", "performance", ["https://example.com/c"]), data), { metric: "cls", failing: 0, measured: 1, site: "good" });
  assert.equal(felt(realImpact(F("cls", "performance", ["https://example.com/c"]), data)), false);
  assert.equal(felt(realImpact(F("cls", "performance", ["https://www.example.com/b/"]), data)), true);
  assert.equal(realImpact(F("missing-title", "seo"), data), null);
});

test("cruxBrief: verdicts, failing pages and felt issues", () => {
  const b = cruxBrief(data, [F("lcp"), F("cls", "performance", ["https://example.com/c"]), F("missing-title", "seo")]);
  assert.match(b, /Phones: Core Web Vitals FAIL \(LCP\)/);
  assert.match(b, /Desktops: Core Web Vitals PASS/);
  assert.match(b, /3 of 4 have their own phone numbers; 2 fail/);
  assert.match(b, /\[lcp\] LCP over "good" on 1 of 3 measured pages/);
  assert.doesNotMatch(b, /\[cls\]/);
  assert.match(cruxBrief({ ...data, site: { phone: null, desktop: null }, pages: [] }), /Phones: not enough Chrome traffic/);
});
