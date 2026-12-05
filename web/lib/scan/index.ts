import { runChecks } from "./checks";
import { SKIPPABLE, STAGE_LABELS, TOTAL_STAGES, skippedAreas } from "./labels";
import { checkLinks, collectLinks, detectTech, domainFindings, domainIntel, exposedFiles, linkFindings, securityTxt } from "./extras";
import { MAX_PAGES, PER_STAGE, crawlBatch, crawlFindings, crawlQueue, crawlSummary, inspect, internalLinks, sitemapLocs } from "./crawl";
import { normaliseUrl, safeFetch } from "./fetcher";
import { finishedAreas, overallScore, scoreModules } from "./score";
import { alertAfterScan } from "./alerts";
import { setSiteLastScan } from "./agency";
import { STEP_CLEAR, claimStep, getScanRow, previousResult, saveShot, updateScan, type ScanRow } from "./store";
import type { ChangeInfo, CodeSummary, TrackingSummary, CrawlPage, DomainInfo, Finding, ImageAudit, ModuleKey, ScanResult, Snapshot, TechItem, Vitals } from "./types";
import { fetchVitals, vitalsFindings } from "./vitals";
import { FEW_IMAGES, IMAGE_SAMPLE, imageFindings, imageList, imagesInCode, mergeRendered, ownScripts, probeImages, spreadSample } from "./images";
import { a11yFindings, coveredStaticIds } from "./a11y";
import { WCAG_VERSION, testedCriteria } from "./wcag";
import { compareSnapshots, textSignature, visualSignature } from "./visual";
import { MAX_FILE_BYTES, codeFindings, codeInput, pickScripts, type CodeFile, type CodeInput } from "./code";
import { MAX_CONTAINERS, addRendered, containerUrl, noAnalyticsFinding, readContainer, trackingFindings, trackingFromHtml } from "./tracking";
import * as cheerio from "cheerio";

/* A scan runs as a series of short stages, each its own request. Workers allow only ~50 outbound
   requests (and little CPU) per invocation, so one request cannot do the whole scan. Each stage
   stays well under that budget and parks its results in `scans.state` for the next one.
   The browser drives the loop (POST /api/scan, then POST /api/scan/:id/step until done), which
   also gives the progress screen real progress instead of guessed timings. */

export class ScanError extends Error {}
/** Development only: a step "stopped by Cloudflare" (see SCAN_TEST_CUT in advanceScan). */
export class TestCut extends Error {}

export { STAGE_LABELS, TOTAL_STAGES };

/** Most images remembered across the site, and how many of the crawled pages' images get a HEAD check. */
const SITE_IMAGES = 600;
const EXTRA_PROBES = 24;

type State = {
  finalUrl?: string;
  host?: string;
  findings?: Finding[];
  tech?: TechItem[];
  linkSample?: string[];
  imageSample?: string[];
  images?: ImageAudit | null;
  /** Every image found so far on the homepage and crawled pages, with the page it was on (capped at SITE_IMAGES). */
  siteImages?: { url: string; page: string }[];
  snapshot?: Snapshot;
  domain?: DomainInfo | null;
  links?: { checked: number; broken: number } | null;
  vitals?: Vitals | null;
  crawlQueue?: string[];
  sitemapUrls?: string[];
  crawlPages?: CrawlPage[];
  crawlLinked?: string[];
  /** For the "why the crawl stopped" note: pages known before crawling, homepage links, pages that timed out, sitemap kind. */
  crawlFound?: number;
  crawlLinkedCount?: number;
  crawlHomeLinks?: number;
  crawlMissed?: number;
  sitemapKind?: "none" | "index" | "list";
  /** Lighthouse accessibility audits that applied to the rendered homepage (for the WCAG summary). */
  a11yAudited?: string[];
  /** Code security: the homepage HTML's side (stage 1), the script files the rendered page loaded (stage 6, from
      Lighthouse; null when it didn't run) and the finished summary (stage 7). */
  codeIn?: CodeInput;
  codeRendered?: string[] | null;
  code?: CodeSummary | null;
  /** Tracking setup: from the HTML and up to MAX_CONTAINERS Tag Manager containers (stage 1), plus the rendered page's scripts (stage 6). */
  tracking?: TrackingSummary;
  /** Stages skipped after Cloudflare stopped them MAX_TRIES times (their inputs stay in the state, for "Try again"). */
  skipped?: number[];
};

/** Tries a stage gets before it is skipped (or, for stages 0 and 7, before the scan fails). */
const MAX_TRIES = 3;
/** How long a running step holds its lock. The speed stage waits up to 28 s for PageSpeed. */
const holdMs = (stage: number) => (stage === 5 ? 40_000 : 20_000);

async function tryText(u: URL): Promise<{ ok: boolean; body: string }> {
  try {
    const r = await safeFetch(u);
    const html = /^\s*<(!doctype|html)/i.test(r.body);
    return { ok: r.status === 200 && !html, body: r.body };
  } catch {
    return { ok: false, body: "" };
  }
}

function crawlHome(page: { url: string; status: number; body: string }, host: string): CrawlPage {
  return inspect(page.url, page.status, page.body, host).page;
}

export function checkUrl(raw: string): URL {
  const u = normaliseUrl(raw);
  if (!u) throw new ScanError("Enter a full public address such as https://example.com");
  return u;
}

/* Stage 1: the page itself plus the small files around it (about 12 subrequests). */
async function stagePage(row: ScanRow): Promise<State> {
  const start = checkUrl(row.url);
  let page;
  try {
    page = await safeFetch(start);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/Blocked/.test(msg)) throw new ScanError("That address is not publicly reachable.");
    throw new ScanError(`Could not reach ${start.hostname}${msg ? ` (${msg})` : ""}. Is the address correct?`);
  }
  const finalUrl = new URL(page.url);
  const origin = finalUrl.origin;
  const [robots, sitemap, llms, http] = await Promise.all([
    tryText(new URL("/robots.txt", origin)),
    tryText(new URL("/sitemap.xml", origin)),
    tryText(new URL("/llms.txt", origin)),
    finalUrl.protocol === "https:"
      ? safeFetch(new URL(`http://${finalUrl.host}/`)).then((r) => r.chain.some((c) => c.url.startsWith("https://")), () => null)
      : Promise.resolve(null),
  ]);
  const host = finalUrl.hostname.replace(/^www\./, "");
  const imgs = imageList(page);
  const $ = cheerio.load(page.body.slice(0, 400_000));
  // A page built by JavaScript has (almost) no images in its HTML: read the site's own scripts for image paths.
  if (imgs.count < FEW_IMAGES) {
    const codes = await Promise.all(ownScripts($, page.url).map((u) => safeFetch(u).then((r) => (r.status < 400 ? r.body : ""), () => "")));
    const have = new Set(imgs.all);
    for (const url of codes.flatMap((c) => imagesInCode(c, page.url))) {
      if (have.size >= SITE_IMAGES) break;
      if (!have.has(url)) {
        have.add(url);
        imgs.all.push(url);
      }
    }
    imgs.count = imgs.all.length;
    imgs.sample = imgs.all.slice(0, IMAGE_SAMPLE);
  }
  const codeIn = codeInput($, page.url, page.headers);
  const tracking = await readTracking(page.body);
  const pageTitle = $("title").first().text().trim().replace(/\s+/g, " ");
  $("script,style,noscript,svg,template").remove();
  const snapshot: Snapshot = { title: pageTitle, sig: null, text: textSignature($("body").text()), shot: false };
  const sitemapUrls = sitemap.ok ? sitemapLocs(sitemap.body, host) : [];
  const homeLinks = internalLinks(page.body, page.url, host);
  const queue = crawlQueue(finalUrl.href, host, sitemapUrls, homeLinks);
  const findings = runChecks({
    page,
    finalUrl,
    robots: robots.ok ? robots.body : null,
    sitemapOk: sitemap.ok || (robots.ok && /^sitemap:/im.test(robots.body)),
    llmsTxt: llms.ok,
    httpRedirectsToHttps: http,
  });
  findings.push(...trackingFindings(tracking));
  return {
    finalUrl: page.url,
    host,
    findings,
    tech: detectTech(page),
    linkSample: collectLinks(page).sample,
    imageSample: imgs.sample,
    images: { count: imgs.count, pages: 1, probed: [] },
    siteImages: imgs.all.map((url) => ({ url, page: page.url })),
    snapshot,
    sitemapUrls,
    crawlQueue: queue.queue,
    crawlFound: queue.found,
    crawlHomeLinks: homeLinks.length,
    crawlMissed: 0,
    sitemapKind: sitemapUrls.length ? "list" : sitemap.ok && /<sitemapindex/i.test(sitemap.body) ? "index" : "none",
    crawlPages: [crawlHome(page, host)],
    crawlLinked: homeLinks.slice(0, 600),
    codeIn,
    tracking,
  };
}

/** The page's tracking setup, with its first Tag Manager containers read from Google's public gtm.js (one subrequest each). */
async function readTracking(html: string): Promise<TrackingSummary> {
  const t = trackingFromHtml(html);
  const gtm = await Promise.all(
    t.gtm.map(async (c, i) => {
      if (i >= MAX_CONTAINERS) return c;
      try {
        const r = await safeFetch(new URL(containerUrl(c.id)), { accept: "*/*" });
        const got = r.status === 200 ? readContainer(r.body) : null;
        return got ? { ...c, read: true, ...got } : c;
      } catch {
        return c;
      }
    })
  );
  return { ...t, gtm };
}

/* Stage 2: DNS over HTTPS (incl. DS, CAA and up to 8 DKIM selectors), RDAP, nine exposure probes and
   security.txt (about 27 subrequests). */
async function stageDomain(st: State): Promise<State> {
  const finalUrl = new URL(st.finalUrl!);
  const [domain, exposed, sec] = await Promise.all([domainIntel(finalUrl.hostname), exposedFiles(finalUrl.origin), securityTxt(finalUrl.origin)]);
  return { ...st, domain, findings: [...st.findings!, ...domainFindings(domain), ...exposed, ...sec] };
}

/* Stage 3: a sample of up to 18 links and 16 images (HEAD), one subrequest each. */
async function stageLinks(st: State): Promise<State> {
  const [r, probed] = await Promise.all([checkLinks(st.linkSample ?? []), probeImages(st.imageSample ?? [])]);
  const home = st.finalUrl!;
  return { ...st, links: { checked: r.checked, broken: r.broken.length }, images: { ...st.images, count: st.images?.count ?? 0, probed: probed.map((p) => ({ ...p, page: home })) }, imageSample: undefined, findings: [...st.findings!, ...linkFindings(r)] };
}

/* Stages 4 and 5: crawl up to MAX_PAGES pages (PER_STAGE per stage). */
async function stageCrawl(st: State, part: 0 | 1): Promise<State> {
  const host = st.host!;
  const batch = (st.crawlQueue ?? []).slice(part * PER_STAGE, (part + 1) * PER_STAGE);
  const r = batch.length ? await crawlBatch(batch, host) : { pages: [], linked: [], images: [], missed: 0 };
  const pages = [...(st.crawlPages ?? []), ...r.pages].slice(0, MAX_PAGES);
  const linked = [...new Set([...(st.crawlLinked ?? []), ...r.linked])].slice(0, 600);
  // Images on the crawled pages join the homepage's (first page each image was seen on).
  const seen = new Set((st.siteImages ?? []).map((i) => i.url));
  const siteImages = [...(st.siteImages ?? [])];
  for (const i of r.images) {
    if (siteImages.length >= SITE_IMAGES) break;
    if (!seen.has(i.url)) {
      seen.add(i.url);
      siteImages.push(i);
    }
  }
  const withImages = new Set(siteImages.map((i) => i.page)).size;
  const images = st.images ? { ...st.images, count: siteImages.length, pages: withImages } : st.images;
  const next: State = { ...st, crawlPages: pages, crawlLinked: linked, siteImages, images, crawlMissed: (st.crawlMissed ?? 0) + r.missed };
  if (part === 1) {
    // Last crawl stage: turn what we saw into findings.
    next.findings = [...st.findings!, ...crawlFindings(pages, { sitemap: st.sitemapUrls ?? [], linked, home: st.finalUrl! })];
    next.crawlQueue = undefined;
    next.crawlLinked = undefined;
    // Pages the crawled pages link to that we never visited (the cap or the clock stopped us first).
    const visited = new Set(pages.map((p) => p.url.replace(/\/$/, "")));
    next.crawlLinkedCount = linked.filter((u) => !visited.has(u.replace(/\/$/, ""))).length;
  }
  return next;
}

/* Stage 6: PageSpeed Insights, mobile and desktop (2 subrequests, slow), plus storing its screenshot. Meanwhile, a
   HEAD request for up to EXTRA_PROBES images from the crawled pages (spread across pages). */
async function stageSpeed(row: ScanRow, st: State): Promise<State> {
  const site = st.siteImages ?? [];
  const extra = spreadSample(site, new Set((st.images?.probed ?? []).map((p) => p.url)), EXTRA_PROBES);
  const [{ vitals, shot, a11y, images: rendered, scripts }, extraProbed] = await Promise.all([fetchVitals(st.finalUrl!), probeImages(extra.map((i) => i.url))]);
  const pageOf = new Map(extra.map((i) => [i.url, i.page]));
  const checked = st.images ? { ...st.images, probed: [...st.images.probed, ...extraProbed.map((p) => ({ ...p, page: pageOf.get(p.url) }))] } : null;
  const images = checked || rendered.length ? mergeRendered(checked ?? { count: 0, probed: [] }, rendered, st.finalUrl!, new Set(site.map((i) => i.url))) : null;
  const img = images ? imageFindings(images, vitals?.weight) : [];
  let snapshot = st.snapshot;
  if (snapshot && shot) {
    snapshot = { ...snapshot, sig: visualSignature(shot.thumb ?? shot.full) };
    if (shot.full) {
      await saveShot(row.id, shot.full);
      snapshot.shot = true;
    }
  }
  // Rendered accessibility results replace the static checks Lighthouse re-ran on the real page.
  const covered = a11y ? coveredStaticIds(a11y) : new Set<string>();
  const base = st.findings!.filter((f) => !(f.module === "accessibility" && covered.has(f.id)));
  // Tags injected by JavaScript only show in the rendered page; "no analytics" is only said once that was seen.
  const tracking = st.tracking && vitals ? addRendered(st.tracking, scripts) : st.tracking;
  const none = tracking && vitals ? noAnalyticsFinding(tracking) : null;
  return { ...st, vitals, snapshot, images: images ?? st.images, siteImages: undefined, a11yAudited: a11y?.audited ?? [], codeRendered: vitals ? scripts : null, tracking, findings: [...base, ...(vitals ? vitalsFindings(vitals) : []), ...img, ...(a11y ? a11yFindings(a11y) : []), ...(none ? [none] : [])] };
}

/* Stage 7: Code security. Reads up to MAX_CODE_FILES of the script files the page loaded (one subrequest each) and
   checks them with the homepage HTML. Scans that started before this stage existed have no codeIn and skip it. */
async function stageCode(st: State): Promise<State> {
  const input = st.codeIn;
  if (!input) return { ...st, code: null };
  const rendered = st.codeRendered ?? [];
  const pick = pickScripts(input, rendered);
  const got = await Promise.all(
    pick.map(async (u): Promise<CodeFile | null> => {
      try {
        const r = await safeFetch(new URL(u), { accept: "*/*" });
        const type = String(r.headers["content-type"] ?? "");
        if (r.status >= 400 || /text\/html/i.test(type) || /^\s*<(!doctype|html)/i.test(r.body)) return null;
        return { url: r.url, body: r.body.slice(0, MAX_FILE_BYTES), mapHeader: !!(r.headers["sourcemap"] || r.headers["x-sourcemap"]) };
      } catch {
        return null;
      }
    })
  );
  const files = got.filter((f): f is CodeFile => !!f);
  const { findings, summary } = codeFindings(input, rendered, files, st.codeRendered != null);
  return { ...st, findings: [...st.findings!, ...findings], code: summary, codeIn: undefined, codeRendered: undefined };
}

/** Difference from the previous scan of the same site; never fails the scan. */
async function changeSince(row: ScanRow, snap: Snapshot | undefined): Promise<ChangeInfo | null> {
  if (!snap) return null;
  try {
    const prev = await previousResult(row);
    return prev?.result.snapshot ? compareSnapshots({ id: prev.id, at: prev.result.scannedAt, snap: prev.result.snapshot }, snap) : null;
  } catch {
    return null;
  }
}

/* Last stage: scoring and comparing with the previous scan. */
async function build(row: ScanRow, st: State, opts: { noChange?: boolean; keep?: ScanResult } = {}): Promise<ScanResult> {
  const order = { high: 0, medium: 1, low: 2 };
  const findings = [...st.findings!].sort((a, b) => order[a.severity] - order[b.severity]);
  const modules = scoreModules(findings, skippedAreas(st.skipped).unmeasured);
  return {
    url: st.finalUrl!,
    host: st.host ?? row.host,
    scannedAt: opts.keep?.scannedAt ?? new Date().toISOString(),
    overall: overallScore(modules),
    modules,
    findings,
    tech: st.tech,
    vitals: st.vitals ?? null,
    domain: st.domain ?? null,
    links: st.links ?? null,
    images: st.images ?? null,
    snapshot: st.snapshot ?? null,
    // A re-check keeps the comparison made when the scan finished; a build that keeps being stopped skips it.
    change: opts.keep ? (opts.keep.change ?? null) : opts.noChange ? null : await changeSince(row, st.snapshot),
    code: st.code ?? null,
    tracking: st.tracking ?? null,
    wcag: { version: WCAG_VERSION, tested: testedCriteria(st.a11yAudited ?? []), rendered: (st.a11yAudited?.length ?? 0) > 0 },
    // Kept even when only the homepage was crawled, so the dashboard can say why no other pages were found.
    crawl: st.crawlPages?.length
      ? crawlSummary(st.crawlPages, st.sitemapUrls?.length ?? 0, st.crawlFound == null ? undefined : { found: st.crawlFound, homeLinks: st.crawlHomeLinks ?? 0, linked: st.crawlLinkedCount ?? 0, missed: st.crawlMissed ?? 0, sitemap: st.sitemapKind ?? "none" })
      : null,
    ...(st.skipped?.length ? { skipped: st.skipped } : {}),
  };
}

/** A stage given up on: its inputs stay in the state so "Try again" on the report can run it later. */
function skipStage(st: State, stage: number): State {
  if (stage === 3) {
    // First crawl batch: just a few pages fewer, counted as missed. The second batch still runs.
    return { ...st, crawlMissed: (st.crawlMissed ?? 0) + Math.min(PER_STAGE, st.crawlQueue?.length ?? 0) };
  }
  return { ...st, skipped: [...new Set([...(st.skipped ?? []), stage])] };
}

async function runStage(row: ScanRow, st: State, stage: number): Promise<State> {
  switch (stage) {
    case 0: return stagePage(row);
    case 1: return stageDomain(st);
    case 2: return stageLinks(st);
    case 3: return stageCrawl(st, 0);
    case 4: return stageCrawl(st, 1);
    case 5: return stageSpeed(row, st);
    case 6: return stageCode(st);
    default: throw new ScanError("Unknown stage.");
  }
}

/** `areas`: the areas whose score is already final, so the dashboard can tick them off while the scan runs.
    `busy`: another viewer is running this stage right now; ask again in a few seconds. */
export type Progress = { id: string; stage: number; total: number; done: boolean; label: string; host: string; areas: { key: ModuleKey; score: number }[]; busy?: boolean };

/** Run the next stage of a scan. Safe to call again after it finishes, or after Cloudflare stopped a try part way:
    the stage then runs again, and after MAX_TRIES stopped tries it is skipped (see skipStage) so the report still
    finishes. `runner`: the browser tab driving the scan, which may take over its own stopped try at once. */
export async function advanceScan(id: string, runner: string | null = null): Promise<Progress> {
  const row = await getScanRow(id);
  if (!row) throw new ScanError("Report not found.");
  const total = TOTAL_STAGES;
  const prog = (stage: number, done: boolean, host = row.host, areas: Progress["areas"] = []): Progress => ({ id, stage, total, done, host, label: STAGE_LABELS[Math.min(stage, total - 1)], areas: areas.map((m) => ({ key: m.key, score: m.score })) });
  if (row.status === "done") return prog(total, true, row.host, row.result?.modules ?? []);
  if (row.status === "failed") throw new ScanError(row.error || "The scan failed. Please try again.");

  const st = row.state as State;
  const claim = await claimStep(row, runner, holdMs(row.stage));
  if (claim === "busy") return { ...prog(row.stage, false, row.host, finishedAreas(st.findings ?? [], row.stage)), busy: true };
  const clear = claim.locked ? STEP_CLEAR : {};
  const over = claim.tries > MAX_TRIES;
  // Development only: SCAN_TEST_CUT=5 (comma list of stages) makes that stage die like Cloudflare's error 1102,
  // after the lock is taken and before anything is saved. Never set in production.
  if (process.env.NODE_ENV !== "production" && !over && (process.env.SCAN_TEST_CUT ?? "").split(",").includes(String(row.stage))) throw new TestCut();
  try {
    if (row.stage >= total - 1) {
      // The build: after MAX_TRIES stopped tries, leave out the comparison with the previous scan (the heavy part).
      if (claim.tries > MAX_TRIES * 2) throw new ScanError("The server kept stopping while building this report. Please run the scan again.");
      const result = await build(row, st, { noChange: over });
      // With skipped stages the state stays, so "Try again" can run them on the finished report.
      await updateScan(id, { status: "done", stage: total, result, state: st.skipped?.length ? (st as Record<string, unknown>) : {}, host: result.host, ...clear });
      if (row.site_id) await setSiteLastScan(row.site_id, id).catch(() => {});
      await alertAfterScan(row, result).catch(() => {}); // never let an email problem fail a finished scan
      return prog(total, true, result.host, result.modules);
    }
    let next: State;
    if (!over) next = await runStage(row, st, row.stage);
    else if (row.stage === 0) throw new ScanError(`The server kept stopping while reading ${row.host}. Please try again in a few minutes.`);
    else next = skipStage(st, row.stage);
    const stage = row.stage + 1;
    await updateScan(id, { stage, state: next as Record<string, unknown>, host: next.host ?? row.host, ...clear });
    return prog(stage, false, next.host ?? row.host, finishedAreas(next.findings ?? [], stage));
  } catch (e) {
    const msg = e instanceof ScanError ? e.message : "The scan failed unexpectedly. Please try again.";
    await updateScan(id, { status: "failed", error: msg, ...clear });
    throw e instanceof ScanError ? e : new ScanError(msg);
  }
}

/** "Try again" on a finished report: runs one skipped stage on the saved state and rebuilds the report, keeping
    its date and change comparison. Returns the stages still skipped, or "busy" while another try runs. */
export async function recheckStage(id: string, stage: number, runner: string | null = null): Promise<{ skipped: number[] } | "busy"> {
  const row = await getScanRow(id);
  if (!row) throw new ScanError("Report not found.");
  const st = row.state as State;
  if (row.status !== "done" || !row.result || !SKIPPABLE[stage] || !st.skipped?.includes(stage)) throw new ScanError("There is nothing to check again here.");
  const claim = await claimStep(row, runner, holdMs(stage));
  if (claim === "busy") return "busy";
  const clear = claim.locked ? STEP_CLEAR : {};
  let next: State;
  try {
    next = await runStage(row, st, stage);
  } catch (e) {
    await updateScan(id, clear);
    throw e instanceof ScanError ? e : new ScanError("That check failed again. Please try later.");
  }
  next = { ...next, skipped: st.skipped.filter((s) => s !== stage) };
  const result = await build(row, next, { keep: row.result });
  await updateScan(id, { result, state: next.skipped?.length ? (next as Record<string, unknown>) : {}, ...clear });
  return { skipped: next.skipped ?? [] };
}
