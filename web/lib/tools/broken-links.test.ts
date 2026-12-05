import assert from "node:assert/strict";
import { test } from "node:test";
import { pageLinks } from "./broken-crawl.ts";
import { brokenCsv, crawlable, linkRows, linkState, toCheck, type LinkPage } from "./broken-links.ts";

test("pageLinks reads links and images, resolves them and skips mailto, tel and #", () => {
  const html = `<a href="/about">About   us</a><a href="/about#team">Team</a><a href="mailto:a@b.c">Mail</a>
    <a href="tel:123">Call</a><a href="#top">Top</a><a href="https://other.com/x"><img src="/logo.png" alt="Other"></a>
    <img src="hero.jpg" alt="Hero"><a href="javascript:void(0)">JS</a><a href="ftp://x.com">FTP</a>`;
  const l = pageLinks(html, "https://example.com/blog/post");
  assert.deepEqual(l.map((x) => [x.href, x.kind]), [
    ["https://example.com/about", "link"],
    ["https://other.com/x", "link"],
    ["https://example.com/logo.png", "image"],
    ["https://example.com/blog/hero.jpg", "image"],
  ]);
  assert.equal(l[0].text, "About us");
  assert.equal(l[1].text, "Other");
  assert.equal(pageLinks('<base href="https://cdn.example.com/"><a href="x">x</a>', "https://example.com/")[0].href, "https://cdn.example.com/x");
});

test("linkState separates broken, refused and moved links", () => {
  assert.equal(linkState(undefined), "unchecked");
  assert.equal(linkState({ status: 200 }), "ok");
  assert.equal(linkState({ status: 404 }), "broken");
  assert.equal(linkState({ status: 0 }), "broken");
  assert.equal(linkState({ status: 503 }), "broken");
  assert.equal(linkState({ status: 403 }), "blocked");
  assert.equal(linkState({ status: 999 }), "blocked");
  assert.equal(linkState({ status: 0, blocked: true }), "blocked");
  assert.equal(linkState({ status: 200, final: "https://x.com/new" }, "https://x.com/old"), "redirect");
  assert.equal(linkState({ status: 200, final: "https://x.com/a#b" }, "https://x.com/a"), "ok");
});

test("crawlable keeps the crawl on the site's own pages", () => {
  assert.ok(crawlable("https://www.example.com/a", "example.com"));
  assert.ok(!crawlable("https://example.com/file.pdf", "example.com"));
  assert.ok(!crawlable("https://shop.example.com/", "example.com"));
  assert.ok(!crawlable("mailto:x@example.com", "example.com"));
});

test("linkRows merges crawled and checked statuses, and toCheck skips both", () => {
  const pages: LinkPage[] = [
    { url: "https://example.com/", status: 200, html: true, links: [{ href: "https://example.com/a", text: "A", kind: "link" }, { href: "https://gone.com/", text: "Gone", kind: "link" }, { href: "https://example.com/x.png", text: "(image)", kind: "image" }] },
    { url: "https://example.com/a", status: 404, html: true, links: [] },
    { url: "https://example.com/b", status: 200, html: true, links: [{ href: "https://gone.com/#x", text: "Gone again", kind: "link" }] },
  ];
  const checked = new Map([["https://gone.com/", { status: 0 }]]);
  assert.deepEqual(toCheck(pages, checked), ["https://example.com/x.png"]);
  const rows = linkRows(pages, checked, "example.com");
  const by = (u: string) => rows.find((r) => r.url === u)!;
  assert.equal(by("https://example.com/a").state, "broken");
  assert.equal(by("https://example.com/a").internal, true);
  assert.equal(by("https://gone.com/").sources.length, 2);
  assert.equal(by("https://gone.com/").internal, false);
  assert.equal(by("https://example.com/x.png").state, "unchecked");
  const csv = brokenCsv(rows).split("\n");
  assert.equal(csv.length, 4);
  assert.match(csv[1], /^https:\/\/example.com\/a,404,link,https:\/\/example.com\/,A$/);
});
