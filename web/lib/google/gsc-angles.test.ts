import assert from "node:assert/strict";
import { test } from "node:test";
import { brandMatcher, brandSplit, cleanBrandTerms, competing, competingOn, dropsOn, gscBrief, lookName, searchDrops, searchRises, type GscData, type GscQuery, type GscSearch } from "./gsc-insights.ts";
import { guessBrand } from "./gsc.ts";

const q = (query: string, page: string, clicks: number, impressions: number, position = 6): GscQuery => ({ query, page, clicks, impressions, ctr: impressions ? clicks / impressions : 0, position });
const s = (query: string, clicks: number, prevClicks: number, position = 5, prevPosition: number | null = 4): GscSearch => ({ query, clicks, impressions: clicks * 20, position, prevClicks, prevImpressions: prevClicks * 20, prevPosition });
const data = (o: Partial<GscData> = {}): GscData => ({
  property: "sc-domain:acme-tools.com",
  range: { start: "2026-10-14", end: "2026-11-10" },
  prevRange: { start: "2026-09-16", end: "2026-10-13" },
  totals: { clicks: 200, impressions: 9000, ctr: 0.02, position: 9, prevClicks: 180, prevImpressions: 8000 },
  daily: [],
  pages: [],
  queries: [],
  inspections: [],
  ...o,
});

test("brand terms: guessed from the domain, cleaned, matched with or without spaces", () => {
  assert.deepEqual(guessBrand("www.pagelyt.dev"), ["pagelyt"]);
  assert.deepEqual(guessBrand("shop.acme-tools.co.uk"), ["acme tools", "acmetools"]);
  assert.deepEqual(guessBrand("ab.io"), []);
  assert.deepEqual(cleanBrandTerms(["  Pagelyt ", "pagelyt", "x", 4, "Page-Lyt"]), ["pagelyt", "page lyt"]);
  const m = brandMatcher(["pagelyt", "hq"]);
  assert.equal(m("Page Lyt pricing"), true);
  assert.equal(m("pagelyt.dev login"), true);
  assert.equal(m("seo checker"), false);
  // Short terms only match as a whole word.
  assert.equal(m("hq office"), true);
  assert.equal(m("headquarters"), false);
  assert.equal(brandMatcher([])("pagelyt"), false);
});

test("brand split: per-search rows with the window before; named share of all clicks", () => {
  const d = data({ searches: [s("acme pricing", 60, 50), s("acme tools login", 20, 30), s("best audit tool", 70, 40), s("seo checker", 30, 30)] });
  const b = brandSplit(d, ["acme"]);
  assert.deepEqual([b.brand.clicks, b.brand.prevClicks, b.other.clicks, b.other.prevClicks, b.hasPrev, b.named], [80, 80, 100, 70, true, 0.9]);
  assert.deepEqual(b.other.top, ["best audit tool", "seo checker"]);
  // Older caches without searches: adds up search+page rows, no "before".
  const old = brandSplit(data({ queries: [q("acme pricing", "/a", 5, 50), q("acme pricing", "/b", 5, 50), q("tool", "/a", 3, 30)] }), ["acme"]);
  assert.deepEqual([old.brand.clicks, old.brand.searches, old.other.clicks, old.hasPrev], [10, 1, 3, false]);
});

test("competing pages: 2+ pages with 10%+ of impressions; brand searches and small ones left out", () => {
  const d = data({
    queries: [
      q("audit tool", "https://acme.com/a", 10, 300, 7),
      q("audit tool", "https://www.acme.com/b/", 4, 200, 12),
      q("audit tool", "https://acme.com/c", 0, 20, 30), // under 10%
      q("speed test", "https://acme.com/a", 9, 400),
      q("speed test", "https://acme.com/a#top", 1, 30), // same page
      q("acme pricing", "https://acme.com/", 30, 300),
      q("acme pricing", "https://acme.com/pricing", 20, 300),
      q("tiny", "https://acme.com/a", 0, 20),
      q("tiny", "https://acme.com/b", 0, 20),
    ],
  });
  const c = competing(d, ["acme"]);
  assert.deepEqual(c.map((x) => x.query), ["audit tool"]);
  assert.equal(c[0].main, "https://acme.com/a");
  assert.deepEqual(c[0].pages.map((p) => Math.round(p.share * 100)), [58, 38]);
  assert.equal(competingOn("https://acme.com/b", c).length, 1);
  // Without brand terms the brand search counts too.
  assert.deepEqual(competing(d).map((x) => x.query), ["acme pricing", "audit tool"]);
});

test("search drops and rises, with the page each lands on", () => {
  const d = data({
    searches: [s("lost one", 2, 20, 14, 6), s("small", 2, 4), s("gone", 0, 9, 0, 3), s("up", 30, 10), s("new", 8, 0, 7, null), s("flat", 10, 10)],
    queries: [q("lost one", "https://acme.com/x", 1, 50), q("lost one", "https://acme.com/y", 1, 90), q("up", "https://acme.com/z", 30, 500)],
  });
  const dr = searchDrops(d);
  assert.deepEqual(dr.map((m) => [m.query, m.change]), [["lost one", -18], ["gone", -9]]);
  assert.equal(dr[0].page, "https://acme.com/y");
  assert.deepEqual(searchRises(d).map((m) => m.query), ["up", "new"]);
  assert.equal(dropsOn("https://acme.com/y/", dr).length, 1);
  assert.deepEqual(searchDrops(data()), []);
});

test("rich result names and the brief's new lines", () => {
  assert.equal(lookName("REVIEW_SNIPPET"), "Review stars");
  assert.equal(lookName("SOMETHING_NEW"), "Something new");
  const d = data({
    searches: [s("acme pricing", 50, 40), s("audit tool", 10, 30, 12, 5)],
    queries: [q("audit tool", "https://acme.com/a", 6, 300), q("audit tool", "https://acme.com/b", 4, 200)],
    appearance: [{ key: "FAQ_RICH_RESULT", clicks: 12, impressions: 400, prevClicks: 5, prevImpressions: 200 }],
  });
  const b = gscBrief(d, [], "https://acme.com/", (f) => f.id, ["acme"]);
  assert.match(b, /Brand searches \(acme\): 50 clicks \(\+25%\); non-brand: 10 clicks \(-67%\)/);
  assert.match(b, /"audit tool" \(500 impressions\) split across https:\/\/acme\.com\/a 60%, https:\/\/acme\.com\/b 40%/);
  assert.match(b, /Searches that lost clicks: "audit tool" 30→10, pos 5\.0→12\.0 \(https:\/\/acme\.com\/a\)/);
  assert.match(b, /Rich results: FAQ 12 clicks \/ 400 impressions/);
  // No brand terms: no brand line.
  assert.doesNotMatch(gscBrief(d, [], "https://acme.com/", (f) => f.id), /Brand searches/);
});
