import { test } from "node:test";
import assert from "node:assert/strict";
import { guessCountry, countryOf } from "./country";
import { parseBrave, parseBrightData, parseSerpApi } from "./providers";
import { numbered, rankFrom, sameSite } from "./rank";
import { cacheKey, nextMonth, searchPage } from "./index";
import { gapPoints, mainWords, matches, signalsOf, type Signals } from "./gap";
import type { SerpPage } from "./types";

test("country is guessed from the domain ending, then the language region, then US", () => {
  assert.equal(guessCountry("sharmadental.in"), "in");
  assert.equal(guessCountry("shop.example.co.uk"), "gb");
  assert.equal(guessCountry("example.com.au"), "au");
  assert.equal(guessCountry("startup.io"), "us");
  assert.equal(guessCountry("startup.co", "en-IN"), "in");
  assert.equal(guessCountry("example.com", "en_GB"), "gb");
  assert.equal(guessCountry("example.com", "en"), "us");
  assert.equal(guessCountry("example.it"), "it");
  assert.equal(countryOf("de").lang, "de");
  assert.equal(countryOf("zz").code, "us");
});

test("SerpApi results parse into organic rows and page features", () => {
  const p = parseSerpApi({
    organic_results: [
      { position: 1, link: "https://www.alpha.com/a", title: "Alpha", snippet: "A" },
      { position: 2, link: "not-a-url", title: "Bad" },
      { position: 3, link: "https://beta.org/b", title: "Beta", snippet: "B" },
    ],
    answer_box: { title: "x" },
    related_questions: [{ question: "What is it?" }, { question: " " }],
    local_results: { places: [{}] },
    ai_overview: { text_blocks: [] },
    related_searches: [{ query: "alpha near me" }],
  });
  assert.equal(p.engine, "google");
  assert.deepEqual(p.organic.map((o) => o.host), ["alpha.com", "beta.org"]);
  assert.deepEqual(p.features, { featuredSnippet: true, questions: ["What is it?"], localPack: true, aiOverview: true, videos: false });
  assert.deepEqual(p.related, ["alpha near me"]);
});

test("Bright Data and Brave results parse too", () => {
  const b = parseBrightData({ organic: [{ link: "https://x.com/", title: "X", description: "d" }], people_also_ask: [{ question: "Q?" }], related: [{ text: "x price" }], snack_pack: [{}] });
  assert.equal(b.organic[0].snippet, "d");
  assert.deepEqual(b.features.questions, ["Q?"]);
  assert.equal(b.features.localPack, true);
  assert.deepEqual(b.related, ["x price"]);
  const v = parseBrave({ web: { results: [{ url: "https://y.com/p", title: "<strong>Y</strong> &amp; Z", description: "about <strong>y</strong>" }] }, faq: { results: [{ question: "Why?" }] } });
  assert.equal(v.engine, "brave");
  assert.equal(v.organic[0].title, "Y & Z");
  assert.equal(v.organic[0].snippet, "about y");
  assert.deepEqual(v.features.questions, ["Why?"]);
});

const page = (hosts: string[], over: Partial<SerpPage> = {}): SerpPage => ({
  engine: "google",
  organic: hosts.map((h) => ({ url: `https://${h}/page`, host: h.replace(/^www\./, ""), title: h, snippet: "" })),
  features: { featuredSnippet: false, questions: [], localPack: false, aiOverview: false, videos: false },
  related: [],
  fetchedAt: "2026-12-01T00:00:00.000Z",
  ...over,
});

test("rank finds the site's best result across pages, subdomains included", () => {
  assert.ok(sameSite("blog.mysite.co.uk", "mysite.co.uk"));
  assert.ok(!sameSite("mysite.com", "mysite.co.uk"));
  const p1 = page(["a.com", "b.com", "c.com", "d.com", "e.com", "f.com", "g.com", "h.com", "i.com", "j.com"]);
  const p2 = page(["k.com", "l.com", "blog.mysite.com", "m.com", "mysite.com"], { fetchedAt: "2026-11-30T00:00:00.000Z" });
  assert.deepEqual(numbered([p1, p2]).slice(10, 13).map((o) => o.pos), [11, 12, 13]);
  const r = rankFrom("my search", "www.mysite.com", "us", [p1, p2], false);
  assert.equal(r.position, 13);
  assert.equal(r.url, "https://blog.mysite.com/page");
  assert.equal(r.others.length, 1);
  assert.equal(r.others[0].pos, 15);
  assert.equal(r.top.length, 10);
  assert.equal(r.depth, 15);
  assert.equal(r.fetchedAt, "2026-11-30T00:00:00.000Z");
  const none = rankFrom("x", "nothere.com", "us", [p1], false);
  assert.equal(none.position, null);
  assert.equal(none.depth, 10);
});

test("cache keys ignore case and extra spaces; quota resets on the 1st", () => {
  assert.equal(cacheKey("google", { q: "  Best  Dentist ", country: "in", lang: "en", page: 0 }), "google|in|en|0|best dentist");
  assert.equal(nextMonth(new Date("2026-12-09T10:00:00Z")), "2027-01-01");
  assert.equal(nextMonth(new Date("2026-01-31T23:00:00Z")), "2026-02-01");
});

test("without Supabase or keys, search uses made-up results and caches them", async () => {
  const r = { q: "teeth whitening", country: "in", lang: "en", page: 0 };
  const a = await searchPage(r);
  assert.equal(a.stale, false);
  assert.equal(a.page.organic.length, 10);
  const b = await searchPage(r);
  assert.equal(b.page.fetchedAt, a.page.fetchedAt); // second call came from the cache
});

test("search words skip stop words and fold plurals", () => {
  assert.deepEqual(mainWords("Best dentists in Pune"), ["dentist", "pune"]);
  assert.ok(matches("Top Dentist in Pune | Smile Clinic", mainWords("best dentists near me pune")));
  assert.ok(!matches("Smile Clinic – Home", mainWords("dentist pune")));
});

test("page signals and gap points compare the owner's page with the top results", () => {
  const html = (title: string, h1: string, words: number, ld = "", desc = true) =>
    `<html><head><title>${title}</title>${desc ? '<meta name="description" content="d">' : ""}${ld ? `<script type="application/ld+json">${ld}</script>` : ""}</head><body><h1>${h1}</h1><h2>a</h2><h2>b</h2><h3>c</h3><h3>d</h3><h3>e</h3><p>${"word ".repeat(words)}</p><img src="x.png"></body></html>`;
  const faq = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [] });
  const s = signalsOf(html("Dentist in Pune | A", "Dentist in Pune", 1200, faq), "https://a.com/", "dentist pune");
  assert.equal(s.titleMatch, true);
  assert.equal(s.h1Match, true);
  assert.equal(s.headings, 5);
  assert.deepEqual(s.schema, ["FAQPage"]);
  assert.ok(s.words >= 1200);
  assert.equal(s.noAlt, 1);

  const rivals: Signals[] = ["a", "b", "c"].map((h) => signalsOf(html(`Dentist in Pune | ${h}`, "Best dentist in Pune", 1500, faq), `https://${h}.com/`, "dentist pune"));
  const me = { ...signalsOf(html("Smile Clinic – Home", "Welcome", 300, "", false), "https://me.com/", "dentist pune"), headings: 0 };
  const pts = gapPoints(me, rivals, "dentist pune");
  const text = pts.map((p) => p.text).join("\n");
  assert.match(text, /3 of 3 top results use the words of "dentist pune" in their title/);
  assert.match(text, /main heading/);
  assert.match(text, /about 1,500 words/);
  assert.match(text, /FAQ markup/);
  assert.match(text, /no meta description/);
  assert.ok(pts.every((p) => p.tone !== "ok"));

  const strong = signalsOf(html("Dentist Pune", "Dentist Pune", 2000, faq), "https://me.com/", "dentist pune");
  assert.ok(gapPoints(strong, rivals, "dentist pune").every((p) => p.tone === "ok"));
  assert.deepEqual(gapPoints({ ...me, ok: false }, rivals, "x"), []);
});
