import assert from "node:assert/strict";
import { test } from "node:test";
import { beaconTip, openFindings } from "./beacon-tips.ts";
import type { Finding, ScanResult } from "./scan/types.ts";

const f = (id: string, module: Finding["module"], severity: Finding["severity"], title = id): Finding => ({ id, module, severity, title, why: "", fix: "" });
const scan = (findings: Finding[], extra: Partial<ScanResult> = {}): ScanResult => ({
  url: "https://example.com/",
  host: "example.com",
  scannedAt: "2026-12-11T00:00:00Z",
  overall: 72,
  modules: [
    { key: "seo", name: "SEO", score: 64 },
    { key: "accessibility", name: "Accessibility", score: 90 },
  ],
  findings,
  ...extra,
});

test("openFindings drops fixed ones and puts important first", () => {
  const s = scan([f("a", "seo", "low"), f("b", "seo", "high"), f("c", "seo", "medium")]);
  assert.deepEqual(openFindings(s, ["b"]).map((x) => x.id), ["c", "a"]);
});

test("overview greets with the score and the top open fix", () => {
  const t = beaconTip(scan([f("meta", "seo", "medium", "Missing meta description"), f("hsts", "security", "high", "No HSTS header")]), "overview");
  assert.equal(t.text, "Score 72. 1 important issue. Start with “No HSTS header”.");
  assert.equal(t.asks[0], "How do I fix “No HSTS header”?");
});

test("overview with nothing open says so", () => {
  assert.match(beaconTip(scan([f("x", "seo", "high")]), "overview", ["x"]).text, /nothing left to fix/);
});

test("an area view talks about that area only", () => {
  const t = beaconTip(scan([f("hsts", "security", "high"), f("meta", "seo", "medium", "Missing meta description")]), "seo");
  assert.equal(t.text, "SEO scores 64 with 1 open issue. Start with “Missing meta description”.");
  assert.match(beaconTip(scan([]), "accessibility").text, /nothing left to fix/);
});

test("speed uses the mobile score and LCP", () => {
  const vitals = { mobile: { score: 48, fcp: null, lcp: 4200, cls: null, tbt: null, speedIndex: null }, desktop: null, field: null };
  assert.equal(beaconTip(scan([], { vitals }), "speed").text, "Phones score 48 for speed and the main content appears after 4.2s. Google wants under 2.5s.");
  assert.match(beaconTip(scan([]), "speed").text, /wasn't measured/);
});

test("unknown views are treated as tools", () => {
  assert.match(beaconTip(scan([]), "spf-checker").text, /pre-filled for example\.com/);
});
