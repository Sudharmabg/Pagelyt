import { test } from "node:test";
import assert from "node:assert/strict";
import { searchesToCheck, topicsFrom } from "./suggest";

const site = { name: "Smile Clinic", title: "Teeth Whitening in Pune | Smile Clinic", pages: [{ title: "Dental Implants - Smile Clinic" }, { title: "Contact us | Smile Clinic" }] };

test("topics come from page titles, without the site's name or generic pages", () => {
  assert.deepEqual(topicsFrom(site), ["teeth whitening in pune", "dental implants"]);
  assert.deepEqual(topicsFrom(null), []);
});

test("Search Console searches win, by views, leaving out brand searches", () => {
  const gsc = [
    { query: "smile clinic pune", impressions: 900, position: 1 },
    { query: "teeth whitening pune", impressions: 300, position: 8 },
    { query: "teeth whitening pune", impressions: 100, position: 12 },
    { query: "dental implant cost", impressions: 350, position: 14 },
  ];
  const out = searchesToCheck(site, gsc);
  assert.deepEqual(out.map((x) => x.query), ["teeth whitening pune", "dental implant cost"]);
  assert.equal(out[0].impressions, 400);
  assert.equal(out[0].position, 9);
  assert.equal(out[0].from, "gsc");
});

test("without Search Console, page-title topics are used", () => {
  assert.deepEqual(searchesToCheck(site, null).map((x) => x.from), ["site", "site"]);
});
