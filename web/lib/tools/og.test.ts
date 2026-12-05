import assert from "node:assert/strict";
import { test } from "node:test";
import { ogReport, suggestTags } from "./og.ts";
import { readSocialTags } from "./og-page.ts";

const PAGE = `<!doctype html><html><head>
<title>Sharma Dental | Pune</title>
<meta name="description" content="Family dental care in Pune.">
<link rel="canonical" href="https://example.com/">
<meta property="og:type" content="website">
<meta property="og:url" content="https://example.com/">
<meta property="og:site_name" content="Sharma Dental">
<meta property="og:title" content="Gentle dental care for the whole family">
<meta property="og:description" content="Cleanings, braces and whitening in Pune.">
<meta property="og:image" content="https://example.com/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Our clinic">
<meta name="twitter:card" content="summary_large_image">
</head><body></body></html>`;

const IMG = { url: "https://example.com/share.jpg", status: 200, type: "image/jpeg", bytes: 120_000 };

test("readSocialTags reads og, twitter and page fallbacks", () => {
  const t = readSocialTags(PAGE, "https://example.com/");
  assert.equal(t.title, "Sharma Dental | Pune");
  assert.equal(t.description, "Family dental care in Pune.");
  assert.equal(t.canonical, "https://example.com/");
  assert.equal(t.og["og:title"][0], "Gentle dental care for the whole family");
  assert.equal(t.twitter["twitter:card"], "summary_large_image");
  assert.equal(t.byName.length, 0);
  assert.equal(t.tags.length, 10);
});

test("ogReport passes a complete page and uses declared size when the image can't load", () => {
  const r = ogReport(readSocialTags(PAGE, "https://example.com/"), IMG, null);
  assert.equal(r.verdict, "ok", JSON.stringify(r.issues));
  assert.deepEqual(r.size, { w: 1200, h: 630 });
  assert.equal(r.preview.site, "Sharma Dental");
  assert.equal(r.preview.card, "summary_large_image");
});

test("ogReport flags a bare page, falls back to <title>, and spots name= tags", () => {
  const t = readSocialTags('<title>Home</title><meta name="og:title" content="Hi">', "https://example.com/a");
  assert.deepEqual(t.byName, ["og:title"]);
  const r = ogReport(t, null, null);
  assert.equal(r.verdict, "bad");
  assert.ok(r.issues.some((i) => /No og:image/.test(i.text) && i.level === "error"));
  assert.ok(r.issues.some((i) => /name= instead of property=/.test(i.text)));
  const bare = ogReport(readSocialTags("<title>Home</title>", "https://example.com/"), null, null);
  assert.equal(bare.preview.title, "Home");
  assert.ok(bare.issues.some((i) => /no Open Graph tags/.test(i.text)));
});

test("ogReport checks the image: status, type, size and pixels", () => {
  const t = readSocialTags(PAGE.replace('content="https://example.com/share.jpg"', 'content="/share.jpg"'), "https://example.com/");
  const rel = ogReport(t, IMG, { w: 1200, h: 630 });
  assert.ok(rel.issues.some((i) => /relative/.test(i.text)));
  assert.equal(rel.preview.image, "https://example.com/share.jpg");
  const base = readSocialTags(PAGE, "https://example.com/");
  assert.ok(ogReport(base, { ...IMG, status: 404 }, null).issues.some((i) => /HTTP 404/.test(i.text)));
  assert.ok(ogReport(base, { ...IMG, type: "image/svg+xml" }, null).issues.some((i) => /SVG/.test(i.text)));
  assert.ok(ogReport(base, { ...IMG, bytes: 9 * 1024 * 1024 }, null).issues.some((i) => /8 MB/.test(i.text)));
  assert.ok(ogReport(base, IMG, { w: 150, h: 150 }).issues.some((i) => /at least 200/.test(i.text)));
  assert.ok(ogReport(base, IMG, { w: 500, h: 500 }).issues.some((i) => /small thumbnail/.test(i.text)));
  assert.ok(ogReport(base, IMG, { w: 1000, h: 1000 }).issues.some((i) => /cut/.test(i.text)));
});

test("ogReport compares og:url with the canonical, and suggestTags escapes values", () => {
  const t = readSocialTags(PAGE.replace('og:url" content="https://example.com/"', 'og:url" content="https://example.com/old"'), "https://example.com/");
  assert.ok(ogReport(t, IMG, null).issues.some((i) => /differs from the canonical/.test(i.text)));
  const s = suggestTags(readSocialTags('<title>A "quoted" & title</title>', "https://example.com/"), null);
  assert.match(s, /og:title" content="A &quot;quoted&quot; &amp; title"/);
  assert.match(s, /twitter:card" content="summary_large_image"/);
});
