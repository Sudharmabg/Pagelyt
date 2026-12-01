import assert from "node:assert/strict";
import { test } from "node:test";
import { byVisits, channelRows, conversionsFor, conversionsMap, convertingPages, eventRows, ga4Brief, ga4Drops, gaPath, keyEventsOn, keyEventCandidates, lowEngagement, noConversions, stoppedKeyEvents, unusedKeyEvents, visitsFor, visitsMap, type Ga4Data, type Ga4Landing, type Ga4Page } from "./ga4-insights.ts";
import type { Finding } from "../scan/types.ts";

const T = { sessions: 1000, engaged: 600, users: 800, newUsers: 400, views: 2000, avgDuration: 90, keyEvents: 20 };
const pg = (path: string, sessions: number, engaged: number, prevSessions = sessions): Ga4Page => ({ path, sessions, engaged, views: sessions * 2, prevSessions, prevEngaged: engaged });
const data = (pages: Ga4Page[], extra: Partial<Ga4Data> = {}): Ga4Data => ({
  property: "properties/1",
  name: "Example – GA4",
  range: { start: "2026-10-16", end: "2026-11-12" },
  prevRange: { start: "2026-09-18", end: "2026-10-15" },
  totals: T,
  prev: { ...T, sessions: 800 },
  daily: [],
  pages,
  channels: [],
  pageChannels: [],
  ...extra,
});
const f = (id: string, module: Finding["module"], severity: Finding["severity"], urls?: string[]): Finding => ({ id, module, severity, title: id, why: "", fix: "", ...(urls ? { pages: { cols: [], rows: urls.map((url) => ({ url, cells: [] })) } } : {}) });
const key = (x: Finding) => x.id;

test("gaPath compares URLs and GA4 paths", () => {
  assert.equal(gaPath("https://www.example.com/about/?x=1#top"), "/about");
  assert.equal(gaPath("/about/"), "/about");
  assert.equal(gaPath("https://example.com"), "/");
  assert.equal(gaPath("pricing"), "/pricing");
});

test("visitsFor sums a finding's pages, the whole site for site-wide areas, the homepage otherwise", () => {
  const d = data([pg("/", 500, 300), pg("/a/", 40, 10), pg("/b", 10, 5)]);
  assert.deepEqual(visitsFor(f("t", "seo", "high", ["https://example.com/a", "https://www.example.com/b/", "https://example.com/zzz"]), d), { sessions: 50, engaged: 15, scope: "pages", pages: 2 });
  assert.deepEqual(visitsFor(f("hsts", "security", "medium"), d), { sessions: 1000, engaged: 600, scope: "site", pages: 0 });
  assert.deepEqual(visitsFor(f("meta", "seo", "low"), d), { sessions: 500, engaged: 300, scope: "homepage", pages: 1 });
  const v = visitsMap([f("a", "seo", "low", ["https://example.com/b"]), f("b", "seo", "high", ["https://example.com/a"])], d, key);
  assert.deepEqual(byVisits([f("a", "seo", "low"), f("b", "seo", "high")], v, key).map((x) => x.id), ["b", "a"]);
});

test("ga4Drops finds pages down 30% or more and the channel that lost most", () => {
  const d = data([pg("/a", 30, 10, 100), pg("/b", 90, 50, 100), pg("/c", 2, 1, 10)], {
    pageChannels: [
      { path: "/a", channel: "Organic Search", sessions: 10, prevSessions: 70 },
      { path: "/a", channel: "Direct", sessions: 20, prevSessions: 30 },
    ],
  });
  const dr = ga4Drops(d);
  assert.deepEqual(dr.map((p) => [p.path, p.lost, p.channel, p.channelLost]), [["/a", 70, "Organic Search", 60]]);
});

test("lowEngagement flags busy pages well under the site's rate", () => {
  const d = data([pg("/busy-bad", 400, 80), pg("/busy-ok", 400, 260), pg("/quiet", 20, 1)]);
  assert.deepEqual(lowEngagement(d).map((p) => p.path), ["/busy-bad"]);
});

test("channelRows and ga4Brief", () => {
  const d = data([pg("/", 500, 300), pg("/a", 100, 20, 200)], { channels: [{ channel: "Direct", sessions: 200, engaged: 100, prevSessions: 0 }, { channel: "Organic Search", sessions: 600, engaged: 400, prevSessions: 500 }] });
  assert.deepEqual(channelRows(d).map((c) => [c.channel, c.change]), [["Organic Search", 20], ["Direct", null]]);
  const brief = ga4Brief(d, [f("slow", "performance", "high", ["https://example.com/a"])], key, { insights: [{ title: "Hello", detail: "x", action: "y", priority: "low", pages: [], findings: [] }], basedOn: "t", model: "m" });
  assert.match(brief, /1,000 visits \(\+25% vs the 28 days before\)/);
  assert.match(brief, /\[slow\] 100 visits, 20% engaged/);
  assert.match(brief, /\/a 200→100, issues: slow/);
  assert.match(brief, /AI insights already shown to the owner: Hello/);
});

const ld = (path: string, sessions: number, keyEvents: number, prevSessions = sessions, prevKeyEvents = keyEvents): Ga4Landing => ({ path, sessions, engaged: sessions / 2, keyEvents, prevSessions, prevKeyEvents });
const evData = () =>
  data([pg("/", 500, 300), pg("/pricing", 160, 80)], {
    events: [
      { name: "page_view", count: 2000, prevCount: 1800, users: 800, keyEvents: 0, prevKeyEvents: 0 },
      { name: "generate_lead", count: 15, prevCount: 10, users: 14, keyEvents: 15, prevKeyEvents: 10 },
      { name: "purchase", count: 0, prevCount: 6, users: 0, keyEvents: 0, prevKeyEvents: 6 },
    ],
    keyEventNames: ["generate_lead", "purchase", "sign_up"],
    landings: [ld("/", 600, 5, 500, 6), ld("/pricing/", 150, 9, 120, 3), ld("/pricing?utm=x", 10, 1, 0, 0), ld("/blog/a", 300, 0)],
    eventPages: [
      { name: "generate_lead", path: "/thanks", count: 12, keyEvents: 12 },
      { name: "generate_lead", path: "/contact", count: 3, keyEvents: 3 },
      { name: "page_view", path: "/", count: 900, keyEvents: 0 },
    ],
  });

test("eventRows puts key events first, adds set-up key events that never fired, and finds each top page", () => {
  const rows = eventRows(evData());
  assert.deepEqual(rows.map((r) => [r.name, r.state, r.count, r.topPage]), [
    ["generate_lead", "live", 15, "/thanks"],
    ["purchase", "stopped", 0, null],
    ["page_view", null, 2000, "/"],
    ["sign_up", "unused", 0, null],
  ]);
  assert.equal(rows[0].change, 50);
  assert.deepEqual(stoppedKeyEvents(evData()).map((r) => r.name), ["purchase"]);
  assert.deepEqual(unusedKeyEvents(evData()).map((r) => r.name), ["sign_up"]);
  assert.deepEqual(eventRows(data([])), []);
});

test("convertingPages merges landing paths and noConversions finds busy pages without key events", () => {
  const conv = convertingPages(evData());
  assert.deepEqual(conv.map((r) => [r.path, r.sessions, r.keyEvents]), [["/pricing", 160, 10], ["/", 600, 5]]);
  assert.equal(conv[0].change, 233);
  assert.deepEqual(noConversions(evData()).map((r) => r.path), ["/blog/a"]);
  assert.deepEqual(noConversions(data([])), []);
});

test("conversionsFor uses the finding's pages, the whole site or the homepage; null without landing data", () => {
  const d = evData();
  assert.equal(conversionsFor(f("t", "seo", "high", ["https://example.com/pricing", "https://example.com/blog/a"]), d), 10);
  assert.equal(conversionsFor(f("hsts", "security", "medium"), d), 20);
  assert.equal(conversionsFor(f("meta", "seo", "low"), d), 5);
  assert.equal(conversionsFor(f("meta", "seo", "low"), data([])), null);
  assert.equal(conversionsMap([f("a", "seo", "low")], data([]), key), null);
  assert.deepEqual(keyEventsOn("https://example.com/thanks/", d).map((e) => e.name), ["generate_lead"]);
});

test("ga4Brief mentions key events, silent ones and converting pages", () => {
  const brief = ga4Brief(evData(), [f("slow", "performance", "high", ["https://example.com/pricing"])], key);
  assert.match(brief, /Key events: generate_lead 15 \(\+50% vs the 28 days before\)/);
  assert.match(brief, /stopped firing \(likely broken tracking\): purchase \(had 6 before\)/);
  assert.match(brief, /set up but never fired \(often Google Analytics defaults, not a fault\): sign_up/);
  assert.doesNotMatch(brief, /could be marked as key events/);
  assert.match(brief, /\[slow\] .* 10 key events from visits starting there/);
  assert.match(brief, /\/pricing 10 from 160 visits \(6\.3%\)/);
  assert.match(brief, /Busy landing pages with no key events: \/blog\/a 300 visits/);
  assert.match(brief, /Top other events: page_view 2,000/);
});

test("keyEventCandidates suggests the site's own events, skipping automatic ones", () => {
  const d = data([], {
    events: [
      { name: "page_view", count: 300, prevCount: 0, users: 9, keyEvents: 0, prevKeyEvents: 0 },
      { name: "cta_click", count: 58, prevCount: 0, users: 3, keyEvents: 0, prevKeyEvents: 0 },
      { name: "form_start", count: 9, prevCount: 0, users: 4, keyEvents: 0, prevKeyEvents: 0 },
      { name: "login", count: 11, prevCount: 0, users: 3, keyEvents: 0, prevKeyEvents: 0 },
    ],
    keyEventNames: ["purchase"],
  });
  assert.deepEqual(keyEventCandidates(d).map((e) => e.name), ["cta_click", "login"]);
  assert.match(ga4Brief(d, [], key), /could be marked as key events: cta_click 58; login 11/);
});
