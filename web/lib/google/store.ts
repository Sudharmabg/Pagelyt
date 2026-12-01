/* Server only. Google connections, site ↔ property links and the cached data (migration 0010), through Supabase
   REST with the service-role key. Every function that takes a user id must be called only after the route has
   verified that user. */

import { live, rest, getScanRow } from "../scan/store";
import { featuresOpen, getPlan } from "../scan/store-ext";
import { openToken, sealToken } from "./crypto";
import { GoogleError, refreshAccess, revoke, SCOPES, type Product } from "./oauth";
import { fetchGsc } from "./gsc";
import { existingSitemap } from "../scan/sitemap-existing";
import { fetchGa4 } from "./ga4";
import { AdsTokenError, fetchAds } from "./ads";
import { fetchGtm } from "./gtm";
import type { GtmData } from "./gtm-insights";
import { fetchCrux, CRUX_PAGES } from "./crux";
import type { CruxData } from "./crux-insights";
import { pageIndex } from "./gsc-insights";
import { fetchImpact, MAX_AGE_DAYS, MAX_FIXES } from "./impact";
import type { FixEvent, ImpactData } from "./impact-insights";
import { findingKey } from "../scan/score";
import type { Finding } from "../scan/types";
import type { AdsData } from "./ads-insights";
import type { Ga4Data } from "./ga4-insights";
import type { GscData } from "./gsc-insights";

/** Google data comes with the Professional and Business plans (open to everyone while billing is off). */
export async function canUseGoogle(userId: string) {
  return featuresOpen() || ["professional", "business"].includes(await getPlan(userId));
}

export type Connection = { user_id: string; google_email: string | null; scopes: string[]; refresh_token_enc: string; created_at: string; updated_at: string };
export type Link = { site_id: string; user_id: string; gsc_property: string | null; ga4_property: string | null; ga4_name: string | null; ads_customer: string | null; ads_login: string | null; ads_name: string | null; gtm_container?: string | null; gtm_public_id?: string | null; gtm_name?: string | null; brand_terms?: string[] | null };
export type Source = "gsc" | "gsc_7" | "gsc_90" | "gsc_ai" | "ga4" | "ga4_7" | "ga4_90" | "ga4_ai" | "ads" | "ads_7" | "ads_90" | "ads_ai" | "all_ai" | "gtm" | "crux" | "impact";
/** The date windows the Google data view offers. 28 days is the main one (findings, AI, PDF use it). */
export type Days = 7 | 28 | 90;
export const asDays = (v: unknown): Days => (v === 7 || v === 90 ? v : 28);
/** The cache row for a product and window: "gsc" for 28 days, "gsc_7" / "gsc_90" for the others. */
export const sourceOf = (p: Product, days: Days): Source => (days === 28 || p === "gtm" ? p : (`${p}_${days}` as Source));
export type CacheRow<T> = { site_id: string; source: string; data: T | null; error: string | null; fetched_at: string };
export type Site = { id: string; user_id: string; host: string; url: string; last_scan_id: string | null };

const q = encodeURIComponent;

export async function getConnection(userId: string): Promise<Connection | null> {
  if (!live()) return null;
  return (await rest<Connection[]>(`google_connections?user_id=eq.${q(userId)}&select=*&limit=1`))[0] ?? null;
}

export const hasScope = (c: Connection | null, p: Product) => !!c?.scopes.includes(SCOPES[p]);

/** Saves a new grant. Scopes add up (incremental consent); a reply without a refresh token keeps the old one. */
export async function saveConnection(userId: string, g: { refresh: string | null; scopes: string[]; email: string | null }) {
  const old = await getConnection(userId);
  const refresh = g.refresh ? await sealToken(g.refresh) : old?.refresh_token_enc;
  if (!refresh) throw new GoogleError("token", "Google sent no refresh token");
  const scopes = [...new Set([...(g.refresh ? [] : (old?.scopes ?? [])), ...g.scopes])];
  const row = { user_id: userId, google_email: g.email ?? old?.google_email ?? null, scopes, refresh_token_enc: refresh, updated_at: new Date().toISOString() };
  await rest("google_connections?on_conflict=user_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
}

/** Revokes the grant at Google and forgets everything Pagelyt stored from it. */
export async function disconnect(userId: string) {
  const c = await getConnection(userId);
  if (c) await revoke(await openToken(c.refresh_token_enc).catch(() => ""));
  const sites = await rest<{ site_id: string }[]>(`google_links?user_id=eq.${q(userId)}&select=site_id`);
  if (sites.length) await rest(`google_cache?site_id=in.(${sites.map((s) => q(s.site_id)).join(",")})`, { method: "DELETE" });
  await rest(`google_links?user_id=eq.${q(userId)}`, { method: "DELETE" });
  await rest(`google_connections?user_id=eq.${q(userId)}`, { method: "DELETE" });
}

/** A fresh access token, or null when the person has revoked access at Google (the connection is then removed). */
export async function accessFor(c: Connection): Promise<string | null> {
  try {
    return await refreshAccess(await openToken(c.refresh_token_enc));
  } catch (e) {
    if (e instanceof GoogleError && e.kind === "revoked") {
      await rest(`google_connections?user_id=eq.${q(c.user_id)}`, { method: "DELETE" });
      return null;
    }
    throw e;
  }
}

export async function ownSite(siteId: string, userId: string): Promise<Site | null> {
  if (!live() || !/^[0-9a-f-]{36}$/i.test(siteId)) return null;
  return (await rest<Site[]>(`sites?id=eq.${q(siteId)}&user_id=eq.${q(userId)}&select=id,user_id,host,url,last_scan_id&limit=1`))[0] ?? null;
}

export async function siteForHost(host: string, userId: string): Promise<Site | null> {
  if (!live()) return null;
  return (await rest<Site[]>(`sites?host=eq.${q(host)}&user_id=eq.${q(userId)}&select=id,user_id,host,url,last_scan_id&limit=1`))[0] ?? null;
}

export async function getLink(siteId: string): Promise<Link | null> {
  return (await rest<Link[]>(`google_links?site_id=eq.${q(siteId)}&select=site_id,user_id,gsc_property,ga4_property,ga4_name,ads_customer,ads_login,ads_name,gtm_container,gtm_public_id,gtm_name,brand_terms&limit=1`))[0] ?? null;
}

export async function setGscProperty(siteId: string, userId: string, property: string | null) {
  const row = { site_id: siteId, user_id: userId, gsc_property: property, updated_at: new Date().toISOString() };
  await rest("google_links?on_conflict=site_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
  // A different property makes the cached numbers wrong.
  await rest(`google_cache?site_id=eq.${q(siteId)}&source=in.(gsc,gsc_7,gsc_90,gsc_ai,all_ai)`, { method: "DELETE" });
}

export async function setGa4Property(siteId: string, userId: string, property: string | null, name: string | null) {
  const row = { site_id: siteId, user_id: userId, ga4_property: property, ga4_name: name, updated_at: new Date().toISOString() };
  await rest("google_links?on_conflict=site_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
  await rest(`google_cache?site_id=eq.${q(siteId)}&source=in.(ga4,ga4_7,ga4_90,ga4_ai,all_ai)`, { method: "DELETE" });
}

export async function setAdsAccount(siteId: string, userId: string, acct: { id: string; login: string | null; name: string } | null) {
  const row = { site_id: siteId, user_id: userId, ads_customer: acct?.id ?? null, ads_login: acct?.login ?? null, ads_name: acct?.name ?? null, updated_at: new Date().toISOString() };
  await rest("google_links?on_conflict=site_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
  await rest(`google_cache?site_id=eq.${q(siteId)}&source=in.(ads,ads_7,ads_90,ads_ai,all_ai)`, { method: "DELETE" });
}

/** Links a site to a Tag Manager container (its API path, public GTM- ID and name), or unlinks it with null. */
export async function setGtmContainer(siteId: string, userId: string, c: { path: string; publicId: string; name: string } | null) {
  const row = { site_id: siteId, user_id: userId, gtm_container: c?.path ?? null, gtm_public_id: c?.publicId ?? null, gtm_name: c?.name ?? null, updated_at: new Date().toISOString() };
  await rest("google_links?on_conflict=site_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
  await rest(`google_cache?site_id=eq.${q(siteId)}&source=in.(gtm,all_ai)`, { method: "DELETE" });
}

/** Saves the owner's brand terms for the Search Console brand split (null goes back to the guess from the domain).
    The AI insights are rebuilt, since they quote the split. */
export async function setBrandTerms(siteId: string, userId: string, terms: string[] | null) {
  const row = { site_id: siteId, user_id: userId, brand_terms: terms, updated_at: new Date().toISOString() };
  await rest("google_links?on_conflict=site_id", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
  await rest(`google_cache?site_id=eq.${q(siteId)}&source=in.(gsc_ai,all_ai)`, { method: "DELETE" });
}

export async function getCache<T>(siteId: string, source: Source): Promise<CacheRow<T> | null> {
  return (await rest<CacheRow<T>[]>(`google_cache?site_id=eq.${q(siteId)}&source=eq.${source}&select=*&limit=1`))[0] ?? null;
}

export async function putCache(siteId: string, source: Source, data: unknown, error: string | null) {
  // After a failure the row counts as stale again an hour later, so the next dashboard open after that retries.
  const at = error ? Date.now() - STALE_MS + 60 * 60 * 1000 : Date.now();
  const row = { site_id: siteId, source, data, error, fetched_at: new Date(at).toISOString() };
  await rest("google_cache?on_conflict=site_id,source", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" });
}

/** Cached data is refetched when it is older than this (on dashboard open; there is no cron job). */
export const STALE_MS = 24 * 60 * 60 * 1000;
export const isStale = (c: { fetched_at: string } | null) => !c || Date.now() - Date.parse(c.fetched_at) > STALE_MS;

/** The promise's answer, or `fallback` if it fails or takes longer than `ms`. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

/** Fetches Search Console for a site and caches it. On a Google error the old data is kept and the error stored. */
export async function refreshGsc(site: Site, conn: Connection, property: string, days: Days = 28): Promise<CacheRow<GscData> | { revoked: true }> {
  const access = await accessFor(conn);
  if (!access) return { revoked: true };
  const scan = site.last_scan_id ? await getScanRow(site.last_scan_id) : null;
  const src = sourceOf("gsc", days);
  try {
    const prior = days === 28 ? (await getCache<GscData>(site.id, src).catch(() => null))?.data?.inspections ?? [] : [];
    const home = scan?.result?.url ?? site.url;
    // A scan crawls at most 30 pages, so a bigger site's other pages come from its own sitemap.
    const sitemap = days === 28 ? await withTimeout(existingSitemap(new URL(home).origin, 500).then((r) => r.urls), 5000, []) : [];
    const crawl = [...(scan?.result?.crawl?.list.map((p) => p.url) ?? []), ...sitemap];
    const data = await fetchGsc(access, property, { url: home, findings: scan?.result?.findings ?? [], crawl }, days, prior);
    await putCache(site.id, src, data, null);
  } catch (e) {
    const old = await getCache<GscData>(site.id, src);
    const msg = e instanceof GoogleError && e.kind === "denied" ? "This Google account can no longer read that Search Console property." : "Google didn't answer just now. Try again in a few minutes.";
    console.error("gsc refresh", e instanceof Error ? e.message : e);
    await putCache(site.id, src, old?.data ?? null, msg);
  }
  return (await getCache<GscData>(site.id, src))!;
}

/** Fetches Google Analytics for a site and caches it. On a Google error the old data is kept and the error stored. */
export async function refreshGa4(site: Site, conn: Connection, link: Link, days: Days = 28): Promise<CacheRow<Ga4Data> | { revoked: true }> {
  const access = await accessFor(conn);
  if (!access) return { revoked: true };
  const src = sourceOf("ga4", days);
  try {
    const data = await fetchGa4(access, link.ga4_property!, link.ga4_name, days);
    await putCache(site.id, src, data, null);
  } catch (e) {
    const old = await getCache<Ga4Data>(site.id, src);
    const msg = e instanceof GoogleError && e.kind === "denied" ? "This Google account can no longer read that Analytics property." : "Google didn't answer just now. Try again in a few minutes.";
    console.error("ga4 refresh", e instanceof Error ? e.message : e);
    await putCache(site.id, src, old?.data ?? null, msg);
  }
  return (await getCache<Ga4Data>(site.id, src))!;
}

/** Fetches Google Ads for a site and caches it. On a Google error the old data is kept and the error stored. */
export async function refreshAds(site: Site, conn: Connection, link: Link, days: Days = 28): Promise<CacheRow<AdsData> | { revoked: true }> {
  const access = await accessFor(conn);
  if (!access) return { revoked: true };
  const src = sourceOf("ads", days);
  try {
    const data = await fetchAds(access, { id: link.ads_customer!, login: link.ads_login, name: link.ads_name }, days);
    await putCache(site.id, src, data, null);
  } catch (e) {
    const old = await getCache<AdsData>(site.id, src);
    const msg =
      e instanceof AdsTokenError
        ? "Pagelyt's Google Ads access is still waiting for Google's approval, so it can't read real accounts yet."
        : e instanceof GoogleError && e.kind === "denied"
          ? "This Google account can no longer read that Google Ads account."
          : "Google didn't answer just now. Try again in a few minutes.";
    console.error("ads refresh", e instanceof Error ? e.message : e);
    await putCache(site.id, src, old?.data ?? null, msg);
  }
  return (await getCache<AdsData>(site.id, src))!;
}

/** Reads the linked Tag Manager container's live version and caches it (one window: a container has no dates). */
export async function refreshGtm(site: Site, conn: Connection, link: Link): Promise<CacheRow<GtmData> | { revoked: true }> {
  const access = await accessFor(conn);
  if (!access) return { revoked: true };
  try {
    const data = await fetchGtm(access, { path: link.gtm_container!, publicId: link.gtm_public_id ?? "", name: link.gtm_name ?? "" });
    await putCache(site.id, "gtm", data, null);
  } catch (e) {
    const old = await getCache<GtmData>(site.id, "gtm");
    const msg = e instanceof GoogleError && e.kind === "denied" ? "This Google account can no longer read that Tag Manager container." : "Google didn't answer just now. Try again in a few minutes.";
    console.error("gtm refresh", e instanceof Error ? e.message : e);
    await putCache(site.id, "gtm", old?.data ?? null, msg);
  }
  return (await getCache<GtmData>(site.id, "gtm"))!;
}

/** Real-user speed for a site (no Google sign-in needed). Top pages: the most-clicked in the 28-day Search Console
    cache when there is one, else the homepage and the scan's crawled pages. A failure keeps the old numbers. */
export async function refreshCrux(site: Site, link: Link | null): Promise<CacheRow<CruxData>> {
  const scan = site.last_scan_id ? await getScanRow(site.last_scan_id).catch(() => null) : null;
  const home = scan?.result?.url ?? site.url;
  const gsc = link?.gsc_property ? (await getCache<GscData>(site.id, "gsc").catch(() => null))?.data : null;
  const fromSearch = gsc ? [...pageIndex(gsc).values()].filter((p) => p.clicks > 0).sort((a, b) => b.clicks - a.clicks).map((p) => ({ url: p.url, clicks: p.clicks })) : [];
  const crawl = [home, ...(scan?.result?.crawl?.list.map((p) => p.url) ?? [])].filter((u, i, a) => a.indexOf(u) === i).map((url) => ({ url, clicks: 0 }));
  const pages = (fromSearch.length ? fromSearch : crawl).slice(0, CRUX_PAGES);
  try {
    const data = await fetchCrux(new URL(home).origin, pages, fromSearch.length ? "search" : "crawl");
    await putCache(site.id, "crux", data, null);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("crux refresh", msg);
    const old = await getCache<CruxData>(site.id, "crux").catch(() => null);
    // 403 / 400 from Google mean the API key can't use the Chrome UX Report API, which waiting won't fix.
    const keyIssue = /^CrUX (403|400)\b/.test(msg);
    const why = keyIssue
      ? "Google refused Pagelyt's API key for the Chrome UX Report. Turn on the Chrome UX Report API in the key's Google Cloud project, and add it to the key's API restrictions if it has any."
      : "Google's Chrome UX Report didn't answer just now. Try again in a few minutes.";
    await putCache(site.id, "crux", old?.data ?? null, why);
  }
  return (await getCache<CruxData>(site.id, "crux"))!;
}

type FixRow = { site_id: string; finding_key: string; finding_id: string; module: string; title: string; pages: string[]; scan_id: string | null; fixed_at: string };

/** The site's recorded fixes from the last MAX_AGE_DAYS, newest first (migration 0026). */
export async function listFixes(siteId: string): Promise<FixEvent[]> {
  const since = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();
  const rows = await rest<FixRow[]>(`fix_events?site_id=eq.${q(siteId)}&fixed_at=gte.${q(since)}&select=*&order=fixed_at.desc&limit=${MAX_FIXES}`);
  return rows.map((r) => ({ key: r.finding_key, findingId: r.finding_id, module: r.module, title: r.title, pages: r.pages ?? [], fixedAt: r.fixed_at }));
}

/** Records the issues just marked as fixed on a report (with the pages they were on) and forgets the ones reopened,
    for the fix-impact view. Only the report's own site; a failure here never blocks saving the fixed list. */
export async function recordFixes(site: Site, scanId: string, findings: Finding[], before: string[], after: string[]) {
  const was = new Set(before), now = new Set(after);
  const added = findings.filter((f) => now.has(findingKey(f)) && !was.has(findingKey(f)));
  const removed = before.filter((k) => !now.has(k));
  const at = new Date().toISOString();
  if (added.length) {
    const rows = added.map((f) => ({ site_id: site.id, finding_key: findingKey(f), finding_id: f.id, module: f.module, title: f.title.slice(0, 300), pages: (f.pages?.rows ?? []).map((r) => r.url).filter((u) => /^https?:\/\//i.test(u)).slice(0, 50), scan_id: scanId, fixed_at: at }));
    await rest("fix_events?on_conflict=site_id,finding_key", { method: "POST", body: JSON.stringify(rows), prefer: "resolution=merge-duplicates,return=minimal" });
  }
  // PostgREST list values are double-quoted, with " and \ escaped by a backslash (finding titles can hold commas).
  const quoted = (k: string) => `"${k.replace(/["\\]/g, (c) => "\\" + c)}"`;
  if (removed.length) await rest(`fix_events?site_id=eq.${q(site.id)}&finding_key=in.(${removed.map((k) => q(quoted(k))).join(",")})`, { method: "DELETE" });
  // The cached numbers were fetched for the old list.
  if (added.length || removed.length) await rest(`google_cache?site_id=eq.${q(site.id)}&source=eq.impact`, { method: "DELETE" });
}

/** Before/after numbers for the site's fixes, cached as 'impact'. Without a Google connection the fixes are listed
    with no numbers (real-user speed is added on the page from the crux cache). A failure keeps the old numbers. */
export async function refreshImpact(site: Site, conn: Connection | null, link: Link | null): Promise<CacheRow<ImpactData> | { revoked: true }> {
  const fixes = await listFixes(site.id);
  const needs = !!(link?.gsc_property || link?.ga4_property);
  const access = conn && needs ? await accessFor(conn) : null;
  if (conn && needs && !access) return { revoked: true };
  try {
    const scan = site.last_scan_id ? await getScanRow(site.last_scan_id).catch(() => null) : null;
    const open = scan?.result ? new Set(scan.result.findings.filter((f) => !(scan.fixed ?? []).includes(findingKey(f))).map(findingKey)) : null;
    const scanAt = scan?.created_at ?? null;
    const still = (f: FixEvent) => (!open || !scanAt || scanAt < f.fixedAt ? null : open.has(f.key));
    const data = await fetchImpact(access, access ? link : null, fixes, still);
    await putCache(site.id, "impact", data, null);
  } catch (e) {
    console.error("impact refresh", e instanceof Error ? e.message : e);
    const old = await getCache<ImpactData>(site.id, "impact").catch(() => null);
    await putCache(site.id, "impact", old?.data ?? null, "Google didn't answer just now. Try again in a few minutes.");
  }
  return (await getCache<ImpactData>(site.id, "impact"))!;
}
