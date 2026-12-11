import { LIMITS, guard } from "@/lib/ratelimit";
import { userFromRequest } from "@/lib/auth";
import { signPrint } from "@/lib/google/crypto";
import { googleOn } from "@/lib/google/oauth";
import { brandFor, listProperties } from "@/lib/google/gsc";
import { listGa4Properties } from "@/lib/google/ga4";
import { adsOn, listAdsAccounts, type AdsAccount } from "@/lib/google/ads";
import type { AdsAi, AdsData } from "@/lib/google/ads-insights";
import { listGtmContainers, type GtmContainer } from "@/lib/google/gtm";
import type { GtmData } from "@/lib/google/gtm-insights";
import { cruxOn } from "@/lib/google/crux";
import type { CruxData } from "@/lib/google/crux-insights";
import { accessFor, canUseGoogle, getCache, getConnection, getLink, hasScope, isStale, ownSite, type CacheRow } from "@/lib/google/store";
import type { GscData } from "@/lib/google/gsc-insights";
import type { GscAi } from "@/lib/google/gsc-ai";
import { allBasis, type AllAi } from "@/lib/google/all-ai";
import type { Ga4Ai, Ga4Data } from "@/lib/google/ga4-insights";
import { getScanRow, live } from "@/lib/scan/store";

/* GET ?siteId=<id>[&props=1|&ga4props=1|&adsprops=1|&gtmprops=1][&scanId=<id>]: the Google connection, the site's linked Search
   Console property, Analytics property and Google Ads account with their cached data, plus the AI's insights on
   Analytics and on Ads. props=1 / ga4props=1 / adsprops=1 also list what the connected account can read (Google
   calls), for the pickers. With the owner's scanId and Search Console, Analytics or Ads data, `printToken` lets the print page include
   those sections. Without siteId it only describes
   the connection (account page). */

const H = { "cache-control": "no-store" };
const view = <T,>(c: CacheRow<T> | null) => (c ? { data: c.data, error: c.error, fetchedAt: c.fetched_at, stale: isStale(c) } : null);

export async function GET(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return Response.json({ error: "Please sign in first." }, { status: 401, headers: H });
  const limited = await guard(LIMITS.user(user.id));
  if (limited) return limited;
  const configured = googleOn() && live();
  const allowed = await canUseGoogle(user.id);
  const conn = configured ? await getConnection(user.id) : null;
  const base = { configured, allowed, connected: !!conn, email: conn?.google_email ?? null, gsc: hasScope(conn, "gsc"), ga4: hasScope(conn, "ga4"), adsOn: adsOn(), ads: hasScope(conn, "ads"), gtm: hasScope(conn, "gtm") };

  const p = new URL(req.url).searchParams;
  const siteId = p.get("siteId");
  if (!siteId || !configured) return Response.json(base, { headers: H });
  const site = await ownSite(siteId, user.id);
  if (!site) return Response.json({ error: "Site not found." }, { status: 404, headers: H });

  const link = await getLink(site.id);
  const [cache, ga4Cache, ai, adsCache, adsAi, gscAi, allAi, gtmCache, cruxCache, impactCache] = await Promise.all([
    link?.gsc_property ? getCache<GscData>(site.id, "gsc") : null,
    link?.ga4_property ? getCache<Ga4Data>(site.id, "ga4") : null,
    link?.ga4_property ? getCache<Ga4Ai>(site.id, "ga4_ai") : null,
    link?.ads_customer ? getCache<AdsData>(site.id, "ads") : null,
    link?.ads_customer ? getCache<AdsAi>(site.id, "ads_ai") : null,
    link?.gsc_property ? getCache<GscAi>(site.id, "gsc_ai") : null,
    link ? getCache<AllAi>(site.id, "all_ai").catch(() => null) : null,
    link?.gtm_container ? getCache<GtmData>(site.id, "gtm").catch(() => null) : null,
    cruxOn() ? getCache<CruxData>(site.id, "crux").catch(() => null) : null,
    p.get("scanId") ? getCache(site.id, "impact").catch(() => null) : null,
  ]);
  const basis = allBasis({
    gsc: cache?.data ? { data: cache.data, at: cache.fetched_at } : null,
    ga4: ga4Cache?.data ? { data: ga4Cache.data, at: ga4Cache.fetched_at } : null,
    ads: adsCache?.data ? { data: adsCache.data, at: adsCache.fetched_at } : null,
  });

  let properties: string[] | undefined;
  let ga4Properties: { property: string; name: string; account: string }[] | undefined;
  const wantGsc = p.get("props") === "1" && conn && base.gsc;
  let adsAccounts: AdsAccount[] | undefined;
  const wantGa = p.get("ga4props") === "1" && conn && base.ga4;
  const wantAds = p.get("adsprops") === "1" && conn && base.ads && base.adsOn;
  let gtmContainers: GtmContainer[] | undefined;
  const wantGtm = p.get("gtmprops") === "1" && conn && base.gtm;
  if (wantGsc || wantGa || wantAds || wantGtm) {
    try {
      const access = await accessFor(conn!);
      if (wantGsc) properties = access ? (await listProperties(access)).map((x) => x.siteUrl) : [];
      if (wantGa) ga4Properties = access ? await listGa4Properties(access) : [];
      if (wantAds) adsAccounts = access ? await listAdsAccounts(access).catch(() => []) : [];
      if (wantGtm) gtmContainers = access ? await listGtmContainers(access) : [];
    } catch {
      if (wantGsc) properties = [];
      if (wantGa) ga4Properties = [];
      if (wantAds) adsAccounts = [];
      if (wantGtm) gtmContainers = [];
    }
  }

  const scanId = p.get("scanId");
  let printToken: string | undefined;
  if (scanId && (cache?.data || ga4Cache?.data || adsCache?.data || cruxCache?.data || impactCache?.data) && /^[A-Za-z0-9_-]{6,32}$/.test(scanId)) {
    const row = await getScanRow(scanId).catch(() => null);
    if (row?.user_id === user.id && row.host === site.host) printToken = await signPrint(scanId);
  }

  return Response.json(
    {
      ...base,
      property: link?.gsc_property ?? null,
      properties,
      cache: view(cache),
      gscAi: gscAi?.data ? { ...gscAi.data, at: gscAi.fetched_at, current: gscAi.data.basedOn === cache?.fetched_at } : null,
      ga4Property: link?.ga4_property ?? null,
      ga4Name: link?.ga4_name ?? null,
      ga4Properties,
      ga4Cache: view(ga4Cache),
      ai: ai?.data ? { ...ai.data, at: ai.fetched_at, current: ai.data.basedOn === ga4Cache?.fetched_at } : null,
      adsCustomer: link?.ads_customer ?? null,
      adsName: link?.ads_name ?? null,
      adsAccounts,
      adsCache: view(adsCache),
      adsAi: adsAi?.data ? { ...adsAi.data, at: adsAi.fetched_at, current: adsAi.data.basedOn === adsCache?.fetched_at } : null,
      brandTerms: brandFor(link, site.host),
      brandSaved: !!link?.brand_terms?.length,
      gtmContainer: link?.gtm_container ?? null,
      gtmPublicId: link?.gtm_public_id ?? null,
      gtmName: link?.gtm_name ?? null,
      gtmContainers,
      gtmCache: view(gtmCache),
      cruxOn: cruxOn(),
      cruxCache: view(cruxCache),
      allAi: allAi?.data ? { ...allAi.data, at: allAi.fetched_at, current: allAi.data.basedOn === basis } : null,
      printToken,
    },
    { headers: H }
  );
}
