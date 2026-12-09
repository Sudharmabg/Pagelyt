import { test } from "node:test";
import assert from "node:assert/strict";
import { compareSnippet, samePage, siteQuery } from "./lookup";

test("site: queries and page matching ignore scheme, www and trailing slashes", () => {
  assert.equal(siteQuery(new URL("https://www.Example.com/")), "site:example.com");
  assert.equal(siteQuery(new URL("https://example.com/blog/post/")), "site:example.com/blog/post");
  assert.ok(samePage("http://www.example.com/blog/", "https://example.com/blog#top"));
  assert.ok(!samePage("https://example.com/blog", "https://example.com/blog?page=2"));
  assert.ok(!samePage("https://example.com/a", "https://example.com/b"));
});

const meta = { title: "Teeth Whitening in Pune | Smile Clinic", description: "Professional whitening in one 60-minute visit. Book online and see prices.", h1: "Teeth whitening that lasts", ogTitle: "" };

test("titles: same, site name added, cut off, rewritten (and from where)", () => {
  assert.equal(compareSnippet(meta, { title: "Teeth Whitening in Pune | Smile Clinic", snippet: "" }).title, "same");
  assert.equal(compareSnippet(meta, { title: "Teeth Whitening in Pune | Smile Clinic - Smile Clinic Pune", snippet: "" }).title, "brand-added");
  const cut = compareSnippet({ ...meta, title: "Teeth Whitening in Pune – Fast, Safe, Affordable Whitening by Expert Dentists" }, { title: "Teeth Whitening in Pune - Fast, Safe, Affordable Whitening by ...", snippet: "" });
  assert.equal(cut.title, "cut");
  assert.match(cut.notes[0].text, /cuts your title/);
  const h1 = compareSnippet(meta, { title: "Teeth whitening that lasts - Smile Clinic", snippet: "" });
  assert.equal(h1.title, "rewritten");
  assert.equal(h1.titleFrom, "h1");
  assert.match(h1.notes[0].text, /main heading \(H1\)/);
  const none = compareSnippet({ ...meta, title: "" }, { title: "Smile Clinic", snippet: "" });
  assert.equal(none.title, "rewritten");
  assert.match(none.notes[0].text, /no title tag/);
});

test("descriptions: used, mixed, replaced or missing; dates and dots ignored", () => {
  assert.equal(compareSnippet(meta, { title: meta.title, snippet: "3 Mar 2024 — Professional whitening in one 60-minute visit. Book online and see prices." }).description, "same");
  assert.equal(compareSnippet(meta, { title: meta.title, snippet: "Professional whitening in one 60-minute visit…" }).description, "same");
  assert.equal(compareSnippet(meta, { title: meta.title, snippet: "Book a professional whitening visit online; prices start at Rs 4,000 for one session." }).description, "partial");
  assert.equal(compareSnippet(meta, { title: meta.title, snippet: "Our dentists have cared for families across the city since 2009." }).description, "replaced");
  const no = compareSnippet({ ...meta, description: "" }, { title: meta.title, snippet: "Anything" });
  assert.equal(no.description, "no-meta");
  assert.ok(no.notes.some((n) => /no meta description/.test(n.text)));
});
