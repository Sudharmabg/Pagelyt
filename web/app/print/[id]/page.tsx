import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ReportView, type ReportBrand } from "../../r/report-view";
import { firstBrand } from "@/lib/scan/agency";
import { overallScore } from "@/lib/scan/score";
import { emailConfirmed } from "@/lib/owners";
import { getScanRow, guestLocked, inviteLocked } from "@/lib/scan/store";
import { AutoPrint } from "./auto-print";
import { readPrint } from "@/lib/google/crypto";
import { canUseGoogle, getCache, getLink, siteForHost } from "@/lib/google/store";
import type { CruxData } from "@/lib/google/crux-insights";
import type { ImpactData } from "@/lib/google/impact-insights";
import type { GtmData } from "@/lib/google/gtm-insights";
import type { Ga4Ai, Ga4Data } from "@/lib/google/ga4-insights";
import type { AdsAi, AdsData } from "@/lib/google/ads-insights";
import type { GscData } from "@/lib/google/gsc-insights";
import { brandFor } from "@/lib/google/gsc";

/* The branded report laid out for print. Browser Rendering opens this page to make the server PDF, and the
   dashboard's "Save as PDF" opens it with ?auto=1 to print the full report in the browser.
   Private by link like the dashboard (the scan id is the secret), and never indexed. The owner's Google Analytics
   and Google Ads sections are added only with ?g=<pass> signed for this scan (the owner's PDF request or the dashboard's print). */

export const metadata: Metadata = { title: "Website report", robots: { index: false, follow: false } };

export default async function PrintReport({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; g?: string }> }) {
  await connection();
  const row = await getScanRow((await params).id);
  if (!row || row.status !== "done" || !row.result) notFound();
  if (inviteLocked(row) || guestLocked(row)) notFound(); // an admin's shared scan stays closed until somebody signs in to it
  // Locked like the dashboard until the owning account has entered its email code.
  if (row.user_id && !(await emailConfirmed(row.user_id).catch(() => true))) notFound();
  const brand: ReportBrand | null = row.user_id ? await firstBrand(row.user_id).catch(() => null) : null;
  const res = { ...row.result, overall: overallScore(row.result.modules) };
  const sp = await searchParams;
  const auto = sp.auto === "1";
  const google = sp.g && row.user_id ? await googleFor(sp.g, row.id, row.user_id, row.host) : null;
  return (
    <>
      <ReportView brand={brand} res={res} ai={null} showDetails analytics={google?.analytics} ads={google?.ads} search={google?.search} speed={google?.speed} impact={google?.impact} />
      {auto && <AutoPrint />}
    </>
  );
}

type Sections = { speed: CruxData | null; impact: ImpactData | null; search: { d: GscData; brand: string[] } | null; analytics: { d: Ga4Data; ai: Ga4Ai | null; gtm: GtmData | null } | null; ads: { d: AdsData; ai: AdsAi | null; gsc: GscData | null } | null };

async function googleFor(pass: string, scanId: string, userId: string, host: string): Promise<Sections | null> {
  try {
    if (!(await readPrint(pass, scanId)) || !(await canUseGoogle(userId))) return null;
    const site = await siteForHost(host, userId);
    if (!site) return null;
    const [link, crux, fx] = await Promise.all([getLink(site.id), getCache<CruxData>(site.id, "crux").catch(() => null), getCache<ImpactData>(site.id, "impact").catch(() => null)]);
    const speed = crux?.data ?? null;
    const impact = fx?.data?.fixes.length ? fx.data : null;
    if (!link) return { speed, impact, search: null, analytics: null, ads: null };
    const [ga, ai, ads, adsAi, gsc, gtm] = await Promise.all([
      link.ga4_property ? getCache<Ga4Data>(site.id, "ga4") : null,
      link.ga4_property ? getCache<Ga4Ai>(site.id, "ga4_ai") : null,
      link.ads_customer ? getCache<AdsData>(site.id, "ads") : null,
      link.ads_customer ? getCache<AdsAi>(site.id, "ads_ai") : null,
      link.gsc_property ? getCache<GscData>(site.id, "gsc") : null,
      link.ga4_property && link.gtm_container ? getCache<GtmData>(site.id, "gtm").catch(() => null) : null,
    ]);
    return {
      speed,
      impact,
      search: gsc?.data ? { d: gsc.data, brand: brandFor(link, site.host) } : null,
      analytics: ga?.data ? { d: ga.data, ai: ai?.data && ai.data.basedOn === ga.fetched_at ? ai.data : null, gtm: gtm?.data ?? null } : null,
      ads: ads?.data ? { d: ads.data, ai: adsAi?.data && adsAi.data.basedOn === ads.fetched_at ? adsAi.data : null, gsc: gsc?.data ?? null } : null,
    };
  } catch {
    return null;
  }
}
