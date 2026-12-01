import type { Finding, TrackingSummary } from "./types";

/* Tracking setup, from the homepage HTML (stage 1) and the script files the rendered page loaded (stage 6): Google Tag
   Manager containers, GA4 measurement IDs, Google Ads tags, old Universal Analytics code, Consent Mode and other
   analytics tools. Each GTM container found in the HTML is read from Google's public gtm.js (up to MAX_CONTAINERS),
   which lists the IDs its tags send to, so we can tell when GA4 is sent twice (page code and GTM) or not at all. */

export const MAX_CONTAINERS = 2;

const ids = (s: string, re: RegExp) => [...new Set([...s.matchAll(re)].map((m) => m[1] ?? m[0]))].filter((x) => !/^(GTM|G|AW|UA)-X+(-X+)?$/i.test(x) && !/-(0+|1234+)$/.test(x));

const GTM_RE = /\b(GTM-[A-Z0-9]{4,9})\b/g;
const GA4_RE = /(?<=["'=/\s(,])(G-[A-Z0-9]{8,12})(?=["'&\s\\),;]|$)/g;
const ADS_RE = /(?<=["'=/\s(,])(AW-\d{6,12})(?=["'&\s\\/),;]|$)/g;
const UA_RE = /(?<=["'=\s(,])(UA-\d{4,10}-\d{1,4})(?=["'&\s\\),;])/g;
const ANALYTICS_JS = /google-analytics\.com\/(?:analytics|ga)\.js|\bga\(\s*['"]create['"]/;
const GTAG = /googletagmanager\.com\/gtag\/js|\bgtag\(\s*['"](?:config|js)['"]/;
const CONSENT_DEFAULT = /\b(?:gtag|dataLayer\.push)\(\s*\[?\s*['"]consent['"]\s*,\s*['"]default['"]|setDefaultConsentState|["']consent["']\s*,\s*["']default["']/;
/** Consent tools that send Google's Consent Mode signals themselves (from their own script, which we don't read). */
const CMP = /cookiebot|onetrust|cookielaw\.org|cookieyes|complianz|iubenda|usercentrics|didomi|osano|termly|consentmanager\.net|quantcast\.mgr|choice\.js|trustarc|axeptio|klaro|cookiefirst|borlabs|cookie-script\.com|cookiehub|consentframework|cmp\.inmobi/i;
const OTHER: [string, RegExp][] = [
  ["Plausible", /plausible\.io\/js|data-domain=.*plausible/i],
  ["Fathom", /usefathom\.com|cdn\.usefathom/i],
  ["Matomo", /matomo\.js|piwik\.js|_paq\.push/i],
  ["Segment", /cdn\.segment\.com|analytics\.load\(/i],
  ["Mixpanel", /mixpanel\.(?:init|com\/)|cdn\.mxpnl\.com/i],
  ["Amplitude", /amplitude\.com\/libs|cdn\.amplitude\.com|amplitude\.getInstance/i],
  ["PostHog", /posthog\.init|posthog\.com\/static|i\.posthog\.com/i],
  ["Heap", /heap\.load\(|heapanalytics\.com/i],
  ["Microsoft Clarity", /clarity\.ms\/tag/i],
  ["Hotjar", /static\.hotjar\.com/i],
  ["Adobe Analytics", /assets\.adobedtm\.com|omtrdc\.net|s_code\.js/i],
  ["Cloudflare Web Analytics", /static\.cloudflareinsights\.com\/beacon/i],
  ["Vercel Analytics", /\/_vercel\/insights\/script\.js|va\.vercel-scripts\.com/i],
  ["Umami", /umami\.(?:is|js)|data-website-id=/i],
  ["Simple Analytics", /simpleanalyticscdn\.com|scripts\.simpleanalytics/i],
  ["Yandex Metrica", /mc\.yandex\.ru\/metrika/i],
  ["Statcounter", /statcounter\.com\/counter/i],
  ["Meta Pixel", /connect\.facebook\.net\/[^"']*fbevents\.js/i],
];

/** The page's side, from its HTML (inline scripts included). Containers aren't read yet (`read: false`). */
export function trackingFromHtml(html: string): TrackingSummary {
  const s = html.slice(0, 1_500_000);
  const ua = ids(s, UA_RE);
  const ga4 = gtagIds(s);
  return {
    gtm: ids(s, GTM_RE).slice(0, 6).map((id) => ({ id, read: false, ga4: [], ads: [], consent: false })),
    ga4,
    ads: ids(s, ADS_RE),
    ua: ua.length ? ua : ANALYTICS_JS.test(s) ? ["analytics.js"] : [],
    gtag: GTAG.test(s),
    consent: CONSENT_DEFAULT.test(s) ? "page" : CMP.test(s) ? "tool" : null,
    dataLayer: /\bdataLayer\b/.test(s),
    other: OTHER.filter(([, re]) => re.test(s)).map(([n]) => n),
  };
}

/** GA4 IDs the page itself sends to: in a gtag.js URL or a `gtag('config', …)` call. An ID that only appears in a
    GTM snippet's surroundings isn't counted (GTM may hold it instead). */
function gtagIds(s: string): string[] {
  const out = new Set<string>();
  for (const m of s.matchAll(/gtag\/js\?id=(G-[A-Z0-9]{8,12})/g)) out.add(m[1]);
  for (const m of s.matchAll(/gtag\(\s*['"]config['"]\s*,\s*['"](G-[A-Z0-9]{8,12})['"]/g)) out.add(m[1]);
  return [...out].filter((x) => !/^G-X+$/i.test(x));
}

/** What one GTM container's public gtm.js sends to: GA4 IDs (GA4 and Google tags), Ads conversion IDs, and whether
    it sets a Consent Mode default (a template allowed to write consent state, or a consent tool's tag). Only the
    container's own data block is read: Google's runtime after it holds consent code in every container. null when
    the file isn't a container we can read. */
export function readContainer(js: string): { ga4: string[]; ads: string[]; consent: boolean } | null {
  const start = js.indexOf("var data =");
  const groups = js.indexOf('"security_groups"', start);
  const end = groups < 0 ? -1 : js.indexOf("/*", groups);
  if (start < 0 || end < 0) return null;
  const s = js.slice(start, end);
  const ads = new Set(ids(s, ADS_RE));
  for (const m of s.matchAll(/"vtp_conversionId"\s*:\s*"(\d{6,12})"/g)) ads.add(`AW-${m[1]}`);
  const writes = /"access_consent"\s*:\s*\{\s*"consentTypes"\s*:\s*\[[^\]]*"consentType"\s*:\s*"(?:ad_storage|analytics_storage)"\s*,\s*"read"\s*:\s*(?:true|false)\s*,\s*"write"\s*:\s*true/;
  return {
    ga4: [...new Set([...s.matchAll(/["'](G-[A-Z0-9]{8,12})["']/g)].map((m) => m[1]))].filter((x) => !/^G-X+$/i.test(x)),
    ads: [...ads],
    consent: /setDefaultConsentState/.test(s) || writes.test(s) || CMP.test(s),
  };
}

/** Adds what the rendered page loaded (script URLs from Lighthouse): GTM containers and gtag.js IDs injected by
    JavaScript, which the HTML alone misses, and analytics tools loaded the same way. */
export function addRendered(t: TrackingSummary, scripts: string[]): TrackingSummary {
  const gtm = [...t.gtm];
  const ga4 = new Set(t.ga4);
  const ads = new Set(t.ads);
  let gtag = t.gtag;
  const urls = scripts.map((u) => /googletagmanager\.com\/(?:gtm\.js|gtag\/js)\?(?:[^#]*&)?id=([A-Za-z]{1,3}-[A-Za-z0-9]+)/.exec(u)?.[1].toUpperCase()).filter((x): x is string => !!x);
  for (const id of urls.filter((x) => x.startsWith("GTM-")))
    if (!gtm.some((c) => c.id === id)) gtm.push({ id, read: false, ga4: [], ads: [], consent: false });
  // A container's Google tag loads gtag.js itself, so with Tag Manager present a gtag.js URL isn't proof of page code.
  // Those IDs are kept apart (gtagSeen) so the dashboard can settle it with the container's own tag list.
  const seen = gtm.length ? urls.filter((id) => /^(G-[A-Z0-9]{8,12}|AW-\d+)$/.test(id)) : [];
  for (const id of gtm.length ? [] : urls) {
    gtag = true;
    if (/^G-[A-Z0-9]{8,12}$/.test(id)) ga4.add(id);
    if (/^AW-\d+$/.test(id)) ads.add(id);
  }
  const all = scripts.join("\n");
  const other = [...new Set([...t.other, ...OTHER.filter(([, re]) => re.test(all)).map(([n]) => n)])];
  return { ...t, gtm, ga4: [...ga4], ads: [...ads], gtag, other, ...(seen.length ? { gtagSeen: [...new Set(seen)] } : {}) };
}

/** Every Google tag ID in the setup: the page's own and each container's. */
export function googleIds(t: TrackingSummary): string[] {
  return [...new Set([...t.gtm.map((c) => c.id), ...t.ga4, ...t.gtm.flatMap((c) => c.ga4), ...t.ads, ...t.gtm.flatMap((c) => c.ads)])];
}

/** GA4 IDs both the page code and a GTM container send to, with the container. */
export function sentTwice(t: TrackingSummary): { id: string; gtm: string }[] {
  const out: { id: string; gtm: string }[] = [];
  for (const id of t.ga4) {
    const c = t.gtm.find((x) => x.ga4.includes(id));
    if (c) out.push({ id, gtm: c.id });
  }
  return out;
}

const F = (module: Finding["module"], severity: Finding["severity"], id: string, title: string, why: string, fix: string, evidence?: string): Finding => ({ id, module, severity, title, why, fix, ...(evidence ? { evidence } : {}) });

/** Findings from the homepage HTML and its containers (stage 1). "No analytics" waits for the rendered page (stage 6). */
export function trackingFindings(t: TrackingSummary): Finding[] {
  const out: Finding[] = [];
  const twice = sentTwice(t);
  if (twice.length)
    out.push(F("health", "medium", "ga4-sent-twice", "Google Analytics is set up twice",
      `The same GA4 measurement ID is loaded by the page's own Google tag and again inside Google Tag Manager. Every page view and event can be counted twice, so visits, engagement and key events in Analytics look better than they are.`,
      "Keep one sender. Either remove the gtag snippet from the page code and let Tag Manager send GA4, or remove the GA4 or Google tag from the Tag Manager container and publish it.",
      twice.map((x) => `${x.id}: page code and ${x.gtm}`).join("; ")));

  const read = t.gtm.filter((c) => c.read);
  const gtmGa4 = read.some((c) => c.ga4.length);
  if (read.length && read.length === t.gtm.length && !gtmGa4 && !t.ga4.length && !t.gtag)
    out.push(F("health", "low", "gtm-no-ga4", "Tag Manager is installed but doesn't send Google Analytics",
      "Your Google Tag Manager container loads on every page, but we found no GA4 tag in it and no Google tag in the page code, so Google Analytics may be getting no data from this site.",
      "In Tag Manager add a Google tag with your GA4 measurement ID (G-…), set it to fire on All Pages, and publish the container. If you use another analytics tool on purpose, you can ignore this.",
      t.gtm.map((c) => c.id).join(", ")));

  if (t.ua.length)
    out.push(F("health", "low", "universal-analytics-leftover", "Old Universal Analytics code still loads",
      "Google stopped processing Universal Analytics data in July 2024. This code collects nothing now, but it still downloads and runs on every visit, and it can make people think tracking is working when it isn't.",
      "Remove the old analytics.js or UA- tag from the page code or from Tag Manager, and check that GA4 (a G- ID) is set up instead.",
      t.ua.join(", ")));

  const google = googleIds(t).length > 0 || t.gtag;
  const consent = t.consent ?? (read.some((c) => c.consent) ? "container" : null);
  if (google && !consent && t.gtm.every((c) => c.read))
    out.push(F("privacy", "low", "google-consent-mode-missing", "Google tags run without Consent Mode",
      "Google needs Consent Mode signals for visitors in the EEA and the UK to keep ad measurement and remarketing working, and Analytics uses them to estimate the visits of people who decline cookies. We found Google tags but no Consent Mode default on the page or in Tag Manager.",
      "Set a Consent Mode default (denied until the visitor agrees) before Google tags load, then update it when they choose. Most consent tools have a Google Consent Mode setting; in Tag Manager you can use a Consent Mode template; in code, call gtag('consent', 'default', {...}) first.",
      googleIds(t).slice(0, 6).join(", ") || "gtag.js"));
  return out;
}

/** Stage 6, once the rendered page's scripts are known: no Google tag and no other analytics tool anywhere. */
export function noAnalyticsFinding(t: TrackingSummary): Finding | null {
  if (googleIds(t).length || t.gtag || t.other.length || t.ua.length) return null;
  return F("health", "low", "no-analytics", "No analytics found on the homepage",
    "We found no Google Analytics, Tag Manager or other analytics tool on the homepage, so you may have no record of how many people visit, where they come from or what they do. If you track visits another way (server logs, a privacy tool we don't recognise), you can ignore this.",
    "Add an analytics tool. Google Analytics 4 is free: create a property, then add its Google tag to every page (or through Google Tag Manager).");
}

/** The Tag Manager containers to read in stage 1, and a container's public address. */
export const containerUrl = (id: string) => `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
