import type { TrackingSummary } from "../scan/types";
import type { AdsData } from "./ads-insights";
import type { Ga4Data } from "./ga4-insights";

/* Client-safe: a Google Tag Manager container's published (live) version as Pagelyt keeps it, and the audit run on
   it, checked against the site's Analytics and Google Ads numbers and what the scan saw on the homepage. Read by the
   Tracking setup section of the Analytics tab, the AI insights, Ask Pagelyt, the MCP tool and the PDF. */

export type GtmTagKind = "google-tag" | "ga4-event" | "ads-conversion" | "ads-remarketing" | "floodlight" | "conversion-linker" | "ua" | "html" | "image" | "template" | "other";

/** One tag in the live version. `event`: a GA4 event tag's event name; `tagId`: the Google ID it sends to (G-…, AW-…,
    UA-…). `consent`: the tag's own consent setting ("notSet": it fires whatever the visitor chose, unless a consent
    tool blocks it). `vendor`: the company a non-Google tag sends data to, when we can tell. */
export type GtmTag = {
  id: string;
  name: string;
  type: string;
  kind: GtmTagKind;
  google: boolean;
  paused: boolean;
  triggers: number;
  event: string | null;
  tagId: string | null;
  consent: "needed" | "notNeeded" | "notSet";
  vendor: string | null;
};

/** `container`: the API path (accounts/…/containers/…); `version`: the live version, null when never published;
    `changes`: edits waiting in the container's workspaces (null when unreadable). */
export type GtmData = {
  container: string;
  publicId: string;
  name: string;
  domains: string[];
  version: { id: string; name: string | null; at: string | null } | null;
  tags: GtmTag[];
  triggers: number;
  variables: number;
  changes: number | null;
};

export const KIND_NAMES: Record<GtmTagKind, string> = {
  "google-tag": "Google tag",
  "ga4-event": "GA4 event",
  "ads-conversion": "Ads conversion",
  "ads-remarketing": "Ads remarketing",
  floodlight: "Floodlight",
  "conversion-linker": "Conversion linker",
  ua: "Universal Analytics",
  html: "Custom HTML",
  image: "Custom image",
  template: "Template",
  other: "Other",
};

/** Key events Google Analytics sets up by itself in many properties; one that never fires isn't a fault. */
const GA_DEFAULT_KEY = new Set(["purchase", "close_convert_lead", "qualify_lead", "first_open", "in_app_purchase", "app_store_subscription_convert", "app_store_subscription_renew"]);

export const live = (g: GtmData) => g.tags.filter((t) => !t.paused);

/** `level`: "bad" breaks numbers now, "warn" likely loses data, "info" worth knowing. `tags`: the tag names involved. */
export type GtmCheck = { id: string; level: "bad" | "warn" | "info"; title: string; detail: string; tags?: string[] };

export function gtmAudit(g: GtmData, o: { ga4?: Ga4Data | null; ads?: AdsData | null; tracking?: TrackingSummary | null } = {}): GtmCheck[] {
  const out: GtmCheck[] = [];
  const on = live(g);
  const names = (ts: GtmTag[]) => ts.map((t) => t.name);

  if (!g.version) out.push({ id: "never-published", level: "bad", title: "This container has never been published", detail: "Nothing in it runs on the site until you publish a version in Tag Manager." });

  if (o.tracking && !o.tracking.gtm.some((c) => c.id === g.publicId))
    out.push({ id: "not-on-site", level: "warn", title: `${g.publicId} wasn't on the homepage when we scanned it`, detail: o.tracking.gtm.length ? `The homepage loads ${o.tracking.gtm.map((c) => c.id).join(", ")} instead, so this container's tags may not run there.` : "Its tags may not be running. If the container loads only after a visitor accepts cookies, this is expected; otherwise add the Tag Manager snippet to every page." });

  // The same Google tag twice, or GTM and the page code both sending to one GA4 ID: every hit is counted twice.
  const byId = new Map<string, GtmTag[]>();
  for (const t of on.filter((t) => t.kind === "google-tag" && t.tagId)) byId.set(t.tagId!, [...(byId.get(t.tagId!) ?? []), t]);
  for (const [id, ts] of byId) if (ts.length > 1) out.push({ id: "google-tag-twice", level: "bad", title: `${ts.length} Google tags send to ${id}`, detail: "Each page view can be counted more than once. Keep one Google tag per ID, fired on All Pages.", tags: names(ts) });
  const pageToo = (o.tracking?.ga4 ?? []).filter((id) => byId.has(id));
  if (pageToo.length) out.push({ id: "page-and-gtm", level: "bad", title: `GA4 is sent from both the page code and Tag Manager`, detail: `${pageToo.join(", ")} is set up in the page's own gtag snippet and in a Google tag here, so visits and events are counted twice. Remove one of them.`, tags: names(pageToo.flatMap((id) => byId.get(id) ?? [])) });

  // GA4 event tags whose event never reached Analytics.
  if (o.ga4?.events) {
    const seen = new Set(o.ga4.events.filter((e) => e.count > 0).map((e) => e.name));
    const silent = on.filter((t) => t.kind === "ga4-event" && t.triggers > 0 && t.event && !/\{\{/.test(t.event) && !seen.has(t.event));
    if (silent.length) out.push({ id: "ga4-event-silent", level: "warn", title: `${silent.length} GA4 event ${silent.length === 1 ? "tag" : "tags"} sent nothing to Analytics in ${o.ga4.days ?? 28} days`, detail: "Their trigger may never match, the tag may send to another GA4 property, or the action is rare. Check each in Tag Manager's Preview mode.", tags: silent.map((t) => `${t.name} (${t.event})`) });

    const sent = new Set(on.filter((t) => t.kind === "ga4-event" && t.event).map((t) => t.event!));
    const noTag = (o.ga4.keyEventNames ?? []).filter((k) => !seen.has(k) && !sent.has(k) && !GA_DEFAULT_KEY.has(k));
    if (noTag.length) out.push({ id: "key-event-no-tag", level: "warn", title: `${noTag.length === 1 ? "A key event has" : `${noTag.length} key events have`} no tag sending ${noTag.length === 1 ? "it" : "them"}`, detail: `Marked as key events in Analytics, never fired, and no GA4 event tag here sends ${noTag.length === 1 ? "it" : "them"}: ${noTag.join(", ")}. Add a GA4 event tag with that exact event name, or unmark it.` });
  }

  const noTrigger = on.filter((t) => t.triggers === 0);
  if (noTrigger.length) out.push({ id: "no-trigger", level: "warn", title: `${noTrigger.length} ${noTrigger.length === 1 ? "tag has" : "tags have"} no trigger`, detail: "A tag without a firing trigger never runs. Add a trigger, or delete the tag if it isn't needed.", tags: names(noTrigger) });

  const ua = on.filter((t) => t.kind === "ua");
  if (ua.length) out.push({ id: "ua-tags", level: "warn", title: `${ua.length} old Universal Analytics ${ua.length === 1 ? "tag" : "tags"}`, detail: "Google stopped processing Universal Analytics data in July 2024. These tags still load on every visit but record nothing. Delete them and publish.", tags: names(ua) });

  const ads = on.filter((t) => t.kind === "ads-conversion" && t.triggers > 0);
  if (ads.length && o.ads && o.ads.totals.clicks > 0 && o.ads.totals.conversions === 0)
    out.push({ id: "ads-no-conversions", level: "warn", title: "Ads conversion tags, but Google Ads recorded no conversions", detail: `Google Ads had ${o.ads.totals.clicks} clicks and 0 conversions in ${o.ads.days ?? 28} days. Check that the conversion ID and label match the conversion action in Google Ads and that the trigger fires (Preview mode).`, tags: names(ads) });

  const noConsent = on.filter((t) => !t.google && t.consent === "notSet" && t.kind !== "conversion-linker");
  if (noConsent.length) out.push({ id: "consent-not-set", level: "warn", title: `${noConsent.length} non-Google ${noConsent.length === 1 ? "tag has" : "tags have"} no consent setting`, detail: "Unless your consent tool blocks them, they run before the visitor chooses. In each tag's Advanced settings, set Consent settings to require the consent it needs (for example ad_storage).", tags: noConsent.map((t) => (t.vendor ? `${t.name} (${t.vendor})` : t.name)) });

  const paused = g.tags.filter((t) => t.paused);
  if (paused.length) out.push({ id: "paused", level: "info", title: `${paused.length} paused ${paused.length === 1 ? "tag" : "tags"}`, detail: "Paused tags don't run. Delete the ones you no longer need so the container stays easy to read.", tags: names(paused) });

  if (g.changes) out.push({ id: "unpublished", level: "info", title: `${g.changes} ${g.changes === 1 ? "change isn't" : "changes aren't"} published`, detail: "Edits in a Tag Manager workspace do nothing on the site until you submit and publish them." });

  const at = g.version?.at ? Date.parse(g.version.at) : NaN;
  if (Number.isFinite(at) && Date.now() - at > 365 * 864e5) out.push({ id: "old-publish", level: "info", title: "Not published for over a year", detail: "Worth a review: old tags for tools you no longer use slow the site and may still collect data." });

  if (g.version && !on.length) out.push({ id: "empty", level: "info", title: "No live tags", detail: "The published version has no tags that run." });

  const rank = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Counts for the summary tiles. */
export function gtmTotals(g: GtmData) {
  const on = live(g);
  return {
    live: on.length,
    paused: g.tags.length - on.length,
    google: on.filter((t) => t.google).length,
    events: on.filter((t) => t.kind === "ga4-event").length,
    vendors: [...new Set(on.map((t) => t.vendor).filter((v): v is string => !!v))],
  };
}

/** The GTM side for AI briefs (Analytics insights, the combined analysis, Ask Pagelyt and the MCP tool). */
export function gtmBrief(g: GtmData, checks: GtmCheck[]): string {
  const t = gtmTotals(g);
  const lines = [
    `Google Tag Manager container ${g.publicId} (${g.name}): ${g.version ? `live version ${g.version.id}${g.version.at ? `, published ${g.version.at.slice(0, 10)}` : ""}` : "never published"}; ${t.live} live tags (${t.google} Google, ${t.events} GA4 event tags), ${t.paused} paused${g.changes ? `, ${g.changes} unpublished changes` : ""}.`,
  ];
  if (t.vendors.length) lines.push(`Other tools it loads: ${t.vendors.join(", ")}.`);
  const ev = live(g).filter((x) => x.kind === "ga4-event" && x.event).map((x) => x.event!);
  if (ev.length) lines.push(`GA4 events its tags send: ${[...new Set(ev)].slice(0, 25).join(", ")}.`);
  for (const c of checks) lines.push(`Tag Manager ${c.level === "bad" ? "problem" : c.level === "warn" ? "warning" : "note"}: ${c.title}. ${c.detail}${c.tags?.length ? ` Tags: ${c.tags.slice(0, 8).join(", ")}.` : ""}`);
  return lines.join("\n");
}

/** The homepage's tracking setup from the scan, and the Tag Manager container with its audit when connected, for AI
    briefs. undefined when there is nothing to say (older reports without a tracking summary and no container). */
export function trackingBrief(t: TrackingSummary | null | undefined, g?: GtmData | null, o: { ga4?: Ga4Data | null; ads?: AdsData | null } = {}): string | undefined {
  const lines: string[] = [];
  if (t) {
    const gtm = t.gtm.map((c) => `${c.id}${c.read ? ` (sends to ${[...c.ga4, ...c.ads].join(", ") || "no GA4 or Ads ID"}${c.consent ? ", sets Consent Mode" : ""})` : ""}`);
    const consent = t.consent ? { page: "set in the page code", container: "set in Tag Manager", tool: "likely set by the consent tool" }[t.consent] : t.gtm.some((c) => c.consent) ? "set in Tag Manager" : "not found";
    lines.push(
      `Homepage tracking (from the scan): Tag Manager ${gtm.join("; ") || "none"}; GA4 in the page code ${t.ga4.join(", ") || (t.gtag ? "gtag.js without a GA4 ID" : "none")}; Google Ads in the page code ${t.ads.join(", ") || "none"}; Consent Mode ${consent}${t.ua.length ? `; old Universal Analytics still loads (${t.ua.join(", ")})` : ""}; other analytics ${t.other.join(", ") || "none"}.`
    );
  }
  if (g) lines.push(gtmBrief(g, gtmAudit(g, { ...o, tracking: t ?? null })));
  return lines.length ? lines.join("\n") : undefined;
}
