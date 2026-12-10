import assert from "node:assert/strict";
import { test } from "node:test";
import { GUIDES } from "./guides.ts";
import { GUIDE_EXTRA } from "./guides-extra.ts";
import { GUIDE_SEARCH } from "./guides-search.ts";

test("search content belongs to real guides and is complete enough to quote", () => {
  for (const [id, s] of Object.entries(GUIDE_SEARCH)) {
    assert.ok(GUIDES[id], `search content for unknown guide ${id}`);
    assert.ok(s.searchTitle.length >= 30 && s.searchTitle.length <= 80, `${id}: search title length ${s.searchTitle.length}`);
    const words = s.whatIs.split(/\s+/).length;
    assert.ok(words >= 40 && words <= 90, `${id}: whatIs has ${words} words`);
    assert.ok(s.seenAs.length >= 2, `${id}: needs at least two warning texts`);
    assert.ok(GUIDE_EXTRA[id].faq.length >= 4 && GUIDE_EXTRA[id].faq.length <= 6, `${id}: needs 4 to 6 questions`);
    for (const p of s.platforms ?? []) assert.ok(p.where || p.code || p.note, `${id}/${p.name}: empty tab`);
    const names = (s.platforms ?? []).map((p) => p.name);
    assert.equal(new Set(names).size, names.length, `${id}: duplicate tab names`);
  }
});

test("every fix guide has its search layer", () => {
  for (const id of Object.keys(GUIDES)) assert.ok(GUIDE_SEARCH[id], `${id} has no search title, answer or warning texts`);
});
