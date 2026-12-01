import assert from "node:assert/strict";
import { test } from "node:test";
import { gtmAudit, gtmBrief, gtmTotals, type GtmData, type GtmTag } from "./gtm-insights.ts";
import { matchGtmContainer, toTag } from "./gtm.ts";
import type { Ga4Data } from "./ga4-insights.ts";
import type { AdsData } from "./ads-insights.ts";
import type { TrackingSummary } from "../scan/types.ts";

const tag = (o: Partial<GtmTag> & { name: string }): GtmTag => ({ id: o.name, type: "html", kind: "html", google: false, paused: false, triggers: 1, event: null, tagId: null, consent: "notSet", vendor: null, ...o });
const box = (tags: GtmTag[], o: Partial<GtmData> = {}): GtmData => ({ container: "accounts/1/containers/2", publicId: "GTM-AB12CD3", name: "example.com", domains: [], version: { id: "12", name: null, at: new Date().toISOString() }, tags, triggers: 4, variables: 3, changes: 0, ...o });
const track = (o: Partial<TrackingSummary> = {}): TrackingSummary => ({ gtm: [{ id: "GTM-AB12CD3", read: true, ga4: [], ads: [], consent: true }], ga4: [], ads: [], ua: [], gtag: false, consent: "container", dataLayer: true, other: [], ...o });
const ga4 = (events: [string, number][], keyEventNames: string[] = []) => ({ events: events.map(([name, count]) => ({ name, count, prevCount: 0, users: 1, keyEvents: 0, prevKeyEvents: 0 })), keyEventNames, days: 28 }) as unknown as Ga4Data;

const GT = tag({ name: "Google tag", type: "googtag", kind: "google-tag", google: true, tagId: "G-ABCDE12345" });

test("API tags become Pagelyt tags, constants resolved", () => {
  const c = new Map([["GA4 ID", "G-ABCDE12345"]]);
  const t = toTag({ tagId: "1", name: "GA4 - lead", type: "gaawe", parameter: [{ key: "eventName", value: "generate_lead" }, { key: "measurementIdOverride", value: "{{GA4 ID}}" }], firingTriggerId: ["5"], consentSettings: { consentStatus: "notSet" } }, c);
  assert.deepEqual([t.kind, t.google, t.event, t.tagId, t.triggers], ["ga4-event", true, "generate_lead", "G-ABCDE12345", 1]);
  const fb = toTag({ tagId: "2", name: "Pixel", type: "html", parameter: [{ key: "html", value: "<script>fbq('init','1')</script>" }], paused: true }, c);
  assert.deepEqual([fb.kind, fb.google, fb.vendor, fb.paused, fb.triggers], ["html", false, "Meta", true, 0]);
  assert.equal(toTag({ tagId: "3", name: "Ads", type: "awct", parameter: [{ key: "conversionId", value: "123456789" }] }, c).tagId, "AW-123456789");
});

test("container matching: the one on the homepage, else a single domain or name match", () => {
  const list = [
    { path: "a/1", publicId: "GTM-ONE", name: "Main", account: "A", domains: ["www.example.com"] },
    { path: "a/2", publicId: "GTM-TWO", name: "example.com staging", account: "A", domains: [] },
  ];
  assert.equal(matchGtmContainer("example.com", list, ["GTM-TWO"])?.publicId, "GTM-TWO");
  assert.equal(matchGtmContainer("example.com", list)?.publicId, "GTM-ONE");
  assert.equal(matchGtmContainer("other.com", list), null);
});

test("audit: double GA4, silent event tags, key events without tags, no trigger, UA, consent, Ads", () => {
  const g = box([
    GT,
    { ...GT, id: "gt2", name: "Google tag (old)" },
    tag({ name: "GA4 - lead", type: "gaawe", kind: "ga4-event", google: true, event: "generate_lead" }),
    tag({ name: "GA4 - demo", type: "gaawe", kind: "ga4-event", google: true, event: "book_demo" }),
    tag({ name: "Orphan", triggers: 0 }),
    tag({ name: "UA", type: "ua", kind: "ua", google: true }),
    tag({ name: "Pixel", vendor: "Meta" }),
    tag({ name: "Ads conv", type: "awct", kind: "ads-conversion", google: true, tagId: "AW-1" }),
    tag({ name: "Old", paused: true }),
  ], { changes: 3 });
  const ads = { totals: { cost: 10, clicks: 40, impressions: 900, conversions: 0, value: 0 }, days: 28 } as unknown as AdsData;
  const checks = gtmAudit(g, { ga4: ga4([["generate_lead", 4]], ["generate_lead", "sign_up", "purchase"]), ads, tracking: track({ ga4: ["G-ABCDE12345"], gtag: true }) });
  const ids = checks.map((c) => c.id);
  assert.deepEqual(ids, ["google-tag-twice", "page-and-gtm", "ga4-event-silent", "key-event-no-tag", "no-trigger", "ua-tags", "ads-no-conversions", "consent-not-set", "paused", "unpublished"]);
  assert.deepEqual(checks.find((c) => c.id === "ga4-event-silent")?.tags, ["GA4 - demo (book_demo)"]);
  // GA's own default key events (purchase) aren't blamed on a missing tag.
  assert.match(checks.find((c) => c.id === "key-event-no-tag")!.detail, /sign_up\. /);
  assert.deepEqual(checks.find((c) => c.id === "consent-not-set")?.tags, ["Orphan", "Pixel (Meta)"]);
  assert.deepEqual(gtmTotals(g), { live: 8, paused: 1, google: 6, events: 2, vendors: ["Meta"] });
  assert.match(gtmBrief(g, checks), /GTM-AB12CD3.*8 live tags \(6 Google, 2 GA4 event tags\), 1 paused, 3 unpublished changes/);
});

test("audit: container not on the homepage, never published, clean container", () => {
  assert.equal(gtmAudit(box([GT]), { tracking: track({ gtm: [] }) })[0].id, "not-on-site");
  assert.deepEqual(gtmAudit(box([], { version: null })).map((c) => c.id), ["never-published"]);
  assert.deepEqual(gtmAudit(box([GT]), { tracking: track(), ga4: ga4([["page_view", 10]]) }), []);
});
