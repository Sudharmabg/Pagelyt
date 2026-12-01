import assert from "node:assert/strict";
import { test } from "node:test";
import { addRendered, noAnalyticsFinding, readContainer, sentTwice, trackingFindings, trackingFromHtml } from "./tracking.ts";

const GTM = `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-AB12CD3');</script>`;
const GTAG = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABCDE12345"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-ABCDE12345');gtag('config','AW-123456789');</script>`;

test("trackingFromHtml reads GTM, gtag, Ads, UA and consent", () => {
  const t = trackingFromHtml(`<html><head>${GTM}${GTAG}<script src="https://www.google-analytics.com/analytics.js"></script><script>ga('create','UA-1234567-1')</script></head></html>`);
  assert.deepEqual(t.gtm.map((c) => c.id), ["GTM-AB12CD3"]);
  assert.deepEqual(t.ga4, ["G-ABCDE12345"]);
  assert.deepEqual(t.ads, ["AW-123456789"]);
  assert.deepEqual(t.ua, ["UA-1234567-1"]);
  assert.equal(t.gtag, true);
  assert.equal(t.dataLayer, true);
  assert.equal(t.consent, null);
  assert.equal(trackingFromHtml(`${GTAG}<script>gtag('consent', 'default', {ad_storage:'denied'})</script>`).consent, "page");
  assert.equal(trackingFromHtml(`${GTAG}<script src="https://consent.cookiebot.com/uc.js"></script>`).consent, "tool");
  // Placeholders from copied docs are not real IDs.
  assert.deepEqual(trackingFromHtml(`<script>gtag('config','G-XXXXXXXXXX')</script><p>GTM-XXXXXX</p>`).gtm, []);
  assert.deepEqual(trackingFromHtml(`<script src="https://plausible.io/js/script.js"></script>`).other, ["Plausible"]);
});

test("readContainer finds GA4 and Ads IDs and consent defaults", () => {
  const box = (tags: string, perms = "") => `// Copyright\nvar data = {"resource":{"tags":[${tags}]},"runtime":[],"permissions":{${perms}},"security_groups":{}};\n/*\n runtime */ ZC("consent","default",k); setDefaultConsentState`;
  const js = box(`{"function":"__googtag","vtp_tagId":"G-ABCDE12345"},{"function":"__awct","vtp_conversionId":"987654321"}`);
  // Google's runtime after the data block always mentions consent defaults: not counted.
  assert.deepEqual(readContainer(js), { ga4: ["G-ABCDE12345"], ads: ["AW-987654321"], consent: false });
  assert.equal(readContainer(box("", `"__cvt_1":{"access_consent":{"consentTypes":[{"consentType":"ad_storage","read":true,"write":true}]}}`))?.consent, true);
  assert.equal(readContainer(box(`{"function":"__html","vtp_html":"<script src=\\"https://consent.cookiebot.com/uc.js\\">"}`))?.consent, true);
  assert.equal(readContainer("<html>not a container</html>"), null);
});

test("findings: sent twice, GTM without GA4, UA leftover, Consent Mode", () => {
  const base = trackingFromHtml(`${GTM}${GTAG}`);
  const both = { ...base, gtm: [{ id: "GTM-AB12CD3", read: true, ga4: ["G-ABCDE12345"], ads: [], consent: false }] };
  assert.deepEqual(sentTwice(both), [{ id: "G-ABCDE12345", gtm: "GTM-AB12CD3" }]);
  const ids = trackingFindings(both).map((f) => f.id);
  assert.deepEqual(ids, ["ga4-sent-twice", "google-consent-mode-missing"]);

  const gtmOnly = { ...trackingFromHtml(GTM), gtm: [{ id: "GTM-AB12CD3", read: true, ga4: [], ads: [], consent: true }] };
  assert.deepEqual(trackingFindings(gtmOnly).map((f) => f.id), ["gtm-no-ga4"]);
  // An unread container could hold GA4 or set Consent Mode: say nothing.
  assert.deepEqual(trackingFindings(trackingFromHtml(GTM)).map((f) => f.id), []);
  assert.deepEqual(trackingFindings(trackingFromHtml(GTAG)).map((f) => f.id), ["google-consent-mode-missing"]);
  assert.ok(trackingFindings(trackingFromHtml(`<script>ga('create','UA-1234567-1')</script>`)).some((f) => f.id === "universal-analytics-leftover"));
});

test("rendered scripts add containers and gtag IDs; no analytics only when nothing is found", () => {
  const empty = trackingFromHtml("<html></html>");
  assert.equal(noAnalyticsFinding(empty)?.id, "no-analytics");
  const r = addRendered(empty, ["https://www.googletagmanager.com/gtag/js?id=G-ABCDE12345&l=dataLayer", "https://example.com/app.js"]);
  assert.deepEqual(r.ga4, ["G-ABCDE12345"]);
  assert.equal(noAnalyticsFinding(r), null);
  // With Tag Manager on the page, a gtag.js URL is the container's own Google tag, not page code.
  const g = addRendered(empty, ["https://www.googletagmanager.com/gtm.js?id=GTM-ZZ99YY", "https://www.googletagmanager.com/gtag/js?id=G-ABCDE12345"]);
  assert.deepEqual([g.gtm.map((c) => c.id), g.ga4, g.gtagSeen], [["GTM-ZZ99YY"], [], ["G-ABCDE12345"]]);
  assert.equal(noAnalyticsFinding(addRendered(empty, ["https://static.cloudflareinsights.com/beacon.min.js"])), null);
});
