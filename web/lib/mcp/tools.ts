import { SITE_URL } from "@/app/site-config";
import { isAdmin, type AuthUser } from "../auth";
import { rootDomain } from "../domain";
import { claimDomain, ownerOf } from "../owners";
import { ScanError, TOTAL_STAGES, advanceScan, checkUrl } from "../scan";
import { sitesOverview } from "../scan/agency";
import { EFFORT_LABEL, effortOf } from "../scan/effort";
import { GUIDES } from "../scan/guides";
import { GUIDE_EXTRA } from "../scan/guides-extra";
import { GUIDE_SEARCH } from "../scan/guides-search";
import { findingKey } from "../scan/score";
import { createScan, getScanRow, latestScanForHost, live, rateLimit, recentScanId, saveSite, type ScanRow } from "../scan/store";
import { MODULE_NAMES, type Finding, type ModuleKey, type ScanResult, type Severity } from "../scan/types";
import { adsBrief, type AdsAi, type AdsData } from "../google/ads-insights";
import type { AllAi } from "../google/all-ai";
import { ga4Brief, type Ga4Ai, type Ga4Data, type Ga4Insight } from "../google/ga4-insights";
import { trackingBrief, type GtmData } from "../google/gtm-insights";
import { cruxBrief, type CruxData } from "../google/crux-insights";
import { impactBrief, type ImpactData } from "../google/impact-insights";
import { brandFor } from "../google/gsc";
import { gscBrief, type GscData } from "../google/gsc-insights";
import type { GscAi } from "../google/gsc-ai";

/* The tools the Pagelyt MCP server offers (app/api/mcp). Every tool acts as the account behind the API key and only
   ever sees that account's own reports and sites. Starting a scan follows the same rules as POST /api/scan for a
   signed-in person: 10 an hour, one owner per website (admins excepted), a finished scan of the same URL from the
   last 10 minutes reused unless `fresh` is set. A scan advances one stage per get_scan_status call, because a
   Worker request can only fit one stage (the dashboard drives stages the same way). */

export class ToolError extends Error {}

type Args = Record<string, unknown>;
type Json = Record<string, unknown>;
export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  annotations: { readOnlyHint: boolean; openWorldHint: boolean; idempotentHint?: boolean; destructiveHint?: boolean };
  run: (user: AuthUser, args: Args) => Promise<Json>;
};

const AREAS = Object.keys(MODULE_NAMES) as ModuleKey[];
const SEVERITIES: Severity[] = ["high", "medium", "low"];
const SCANS_PER_HOUR = 10;
const CACHE_SECONDS = 600;
const EVIDENCE_CHARS = 400;

const dashboardUrl = (id: string) => `${SITE_URL}/dashboard/${id}`;
const guideUrl = (id: string) => `${SITE_URL}/fix/${id}`;

/** A whole fix guide for an AI app: the steps (guides.ts), the search layer (short answer, warning texts, the fix per
    platform; guides-search.ts) and the extras (time, mistakes, FAQ; guides-extra.ts). Optional parts are left out
    when a guide has none. */
function guideOut(id: string) {
  const g = GUIDES[id];
  const s = GUIDE_SEARCH[id];
  const x = GUIDE_EXTRA[id];
  return {
    title: g.title,
    ...(s ? { search_title: s.searchTitle, short_answer: s.whatIs, seen_as: s.seenAs } : {}),
    area: g.module,
    summary: g.summary,
    why: g.why,
    steps: g.steps,
    ...(s?.platforms ? { platform_fixes: s.platforms.map((p) => ({ platform: p.name, ...(p.where ? { where: p.where } : {}), ...(p.code ? { code: p.code } : {}), ...(p.note ? { note: p.note } : {}) })) } : {}),
    ...(g.dev ? { developer_snippet: g.dev } : {}),
    verify: g.verify,
    ...(x ? { time_needed: x.time, common_mistakes: x.mistakes, faq: x.faq.map(([question, answer]) => ({ question, answer })) } : {}),
    ...(g.tool ? { tool: { label: g.tool.label, url: `${SITE_URL}${g.tool.href}` } } : {}),
    guide_url: guideUrl(id),
  };
}

const str = (v: unknown, max = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

/** A website as people type it ("https://www.Example.com/about", "example.com") → the host scans are stored under. */
export function hostOf(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.hostname.toLowerCase().replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

const SITE_ARGS = {
  site: { type: "string", description: "The website, as a domain or URL (for example example.com). Uses its newest finished report." },
  report_id: { type: "string", description: "A specific report id (from list_sites, start_scan or a dashboard link). Takes priority over site." },
};

/** The finished report the caller asked for, if it is theirs. */
async function reportFor(user: AuthUser, args: Args): Promise<ScanRow & { result: ScanResult }> {
  const rid = str(args.report_id, 40);
  let row: ScanRow | null = null;
  if (rid) {
    row = await getScanRow(rid);
    if (!row || row.user_id !== user.id) throw new ToolError(`No report with id ${rid} in your account.`);
  } else {
    const site = str(args.site);
    if (!site) throw new ToolError("Give a site (for example example.com) or a report_id. list_sites shows your sites.");
    const host = hostOf(site);
    if (!host) throw new ToolError(`"${site}" is not a website address.`);
    const id = await latestScanForHost(user.id, host);
    row = id ? await getScanRow(id) : null;
    if (!row) throw new ToolError(`There is no finished report for ${host} in your account yet. Run start_scan with its URL first.`);
  }
  if (row.status === "running") throw new ToolError(`Report ${row.id} is still running. Call get_scan_status with this report_id to finish it.`);
  if (row.status === "failed" || !row.result) throw new ToolError(`Report ${row.id} failed: ${row.error ?? "no result"}. Start a new scan.`);
  return row as ScanRow & { result: ScanResult };
}

const countBy = (fs: Finding[]) => Object.fromEntries(SEVERITIES.map((s) => [s, fs.filter((f) => f.severity === s).length]));

function summary(row: ScanRow & { result: ScanResult }): Json {
  const r = row.result;
  const fixed = new Set(row.fixed ?? []);
  const open = r.findings.filter((f) => !fixed.has(findingKey(f)));
  return {
    report_id: row.id,
    url: r.url,
    host: r.host,
    scanned_at: r.scannedAt,
    overall_score: r.overall,
    areas: r.modules.map((m) => ({ area: m.key, name: m.name, score: m.unmeasured ? null : m.score, ...(m.unmeasured ? { note: "Not measured in this scan (a check could not finish)." } : {}) })),
    open_issues: { total: open.length, ...countBy(open) },
    marked_fixed: r.findings.length - open.length,
    dashboard_url: dashboardUrl(row.id),
  };
}

function findingOut(f: Finding, fixed: Set<string>): Json {
  const ev = f.evidence ? (f.evidence.length > EVIDENCE_CHARS ? `${f.evidence.slice(0, EVIDENCE_CHARS)}…` : f.evidence) : undefined;
  return {
    finding_id: f.id,
    area: f.module,
    severity: f.severity,
    title: f.title,
    why: f.why,
    fix: f.fix,
    ...(ev ? { evidence: ev } : {}),
    ...(f.pages?.rows.length ? { affected_pages: f.pages.rows.length } : {}),
    effort: EFFORT_LABEL[effortOf(f)],
    marked_fixed: fixed.has(findingKey(f)),
    has_fix_guide: !!GUIDES[f.id],
  };
}

const insightOut = (i: Ga4Insight) => ({ title: i.title, priority: i.priority, detail: i.detail, ...(i.now ? { now: i.now } : {}), ...(i.gain ? { estimated_gain: i.gain } : {}), steps: i.steps?.length ? i.steps : [i.action].filter(Boolean), pages: i.pages.slice(0, 6) });

export const TOOLS: Tool[] = [
  {
    name: "list_sites",
    title: "List my websites",
    description: "Lists the websites saved in your Pagelyt account, each with its latest overall score (0-100), change since the scan before, weakest area, open issue counts and the id of its newest report.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run(user) {
      const sites = await sitesOverview(user.id);
      return {
        sites: sites.map((s) => ({
          site: s.host,
          url: s.url,
          overall_score: s.score,
          change: s.change,
          weakest_area: s.weakest ? { area: s.weakest.key, name: MODULE_NAMES[s.weakest.key], score: s.weakest.score } : null,
          open_issues: s.open,
          open_high_priority: s.high,
          last_scanned_at: s.lastScannedAt,
          report_id: s.lastScanId,
          rescans: s.cadence,
        })),
        ...(sites.length ? {} : { note: "No saved websites yet. Use start_scan with a URL to scan one; it is saved to your account when it finishes." }),
      };
    },
  },
  {
    name: "get_report",
    title: "Get a website report",
    description: "The summary of a website's Pagelyt report: overall score, the score of each area (health, performance, SEO, GEO readiness, security, accessibility, domain & email, privacy, code security), open issue counts by severity, and the five most important open issues.",
    inputSchema: { type: "object", properties: SITE_ARGS, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run(user, args) {
      const row = await reportFor(user, args);
      const fixed = new Set(row.fixed ?? []);
      const top = row.result.findings
        .filter((f) => !fixed.has(findingKey(f)))
        .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
        .slice(0, 5)
        .map((f) => ({ finding_id: f.id, area: f.module, severity: f.severity, title: f.title }));
      return { ...summary(row), top_issues: top };
    },
  },
  {
    name: "get_findings",
    title: "List issues in a report",
    description: "The issues (findings) in a website's report, most severe first, each with why it matters, how to fix it, evidence, effort and whether a step-by-step fix guide exists. Filter by area or severity. Issues the owner marked as fixed are left out unless include_fixed is true.",
    inputSchema: {
      type: "object",
      properties: {
        ...SITE_ARGS,
        area: { type: "string", enum: AREAS, description: "Only this area." },
        severity: { type: "string", enum: SEVERITIES, description: "Only this severity." },
        include_fixed: { type: "boolean", description: "Also list issues marked as fixed. Default false." },
        limit: { type: "integer", minimum: 1, maximum: 200, description: "Most issues to return. Default 50." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run(user, args) {
      const row = await reportFor(user, args);
      const area = AREAS.includes(args.area as ModuleKey) ? (args.area as ModuleKey) : undefined;
      if (args.area !== undefined && !area) throw new ToolError(`Unknown area. Use one of: ${AREAS.join(", ")}.`);
      const sev = SEVERITIES.includes(args.severity as Severity) ? (args.severity as Severity) : undefined;
      if (args.severity !== undefined && !sev) throw new ToolError("Unknown severity. Use high, medium or low.");
      const limit = Math.min(200, Math.max(1, Number.isInteger(args.limit) ? (args.limit as number) : 50));
      const fixed = new Set(row.fixed ?? []);
      const all = row.result.findings
        .filter((f) => (!area || f.module === area) && (!sev || f.severity === sev) && (args.include_fixed === true || !fixed.has(findingKey(f))))
        .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
      return { report_id: row.id, host: row.result.host, total: all.length, returned: Math.min(limit, all.length), findings: all.slice(0, limit).map((f) => findingOut(f, fixed)), dashboard_url: dashboardUrl(row.id) };
    },
  },
  {
    name: "get_fix_steps",
    title: "Get the fix guide for an issue",
    description: "Step-by-step instructions to fix one issue: a short plain-English answer, the warning texts other scanners show for it, why it matters, the steps, the exact fix per platform (Nginx, Apache, Cloudflare, WordPress, Shopify, Vercel, Netlify, mail providers and more) where it differs, how to check the fix worked, how long it takes, common mistakes and questions people ask. Pass the finding_id from get_findings. Add site or report_id to also get what this report found for that issue.",
    inputSchema: { type: "object", properties: { finding_id: { type: "string", description: "The finding_id from get_findings or get_report." }, ...SITE_ARGS }, required: ["finding_id"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run(user, args) {
      const id = str(args.finding_id, 100);
      if (!id) throw new ToolError("finding_id is required.");
      const g = Object.hasOwn(GUIDES, id) ? GUIDES[id] : undefined;
      let found: Finding[] = [];
      let reportId: string | undefined;
      if (args.site !== undefined || args.report_id !== undefined) {
        const row = await reportFor(user, args);
        reportId = row.id;
        found = row.result.findings.filter((f) => f.id === id);
      }
      if (!g && !found.length) throw new ToolError(`There is no fix guide for "${id}"${reportId ? " and it is not in that report" : ""}. Check the finding_id from get_findings.`);
      return {
        finding_id: id,
        ...(g
          ? guideOut(id)
          : { note: "No written guide for this issue yet; use the fix from the report below." }),
        ...(reportId ? { report_id: reportId, in_this_report: found.map((f) => findingOut(f, new Set())) } : {}),
      };
    },
  },
  {
    name: "get_google_insights",
    title: "Get Google traffic insights",
    description: "For a website connected to Google in Pagelyt: the latest Search Console, Analytics and Google Ads numbers (28 days vs the 28 before), traffic at stake per open issue, the saved AI insights on how to grow, (with Tag Manager connected) the homepage tracking setup and container audit, and real-user speed from the Chrome UX Report (Core Web Vitals for the site and its top pages, and which speed issues real visitors feel; available even without connecting Google), and fix impact: for each issue the owner marked as fixed, its pages' Google clicks, visits and key events per day before and after the fix against the whole site's change. Uses the data Pagelyt already has; it does not call Google.",
    inputSchema: { type: "object", properties: { site: SITE_ARGS.site }, required: ["site"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run(user, args) {
      const row = await reportFor(user, { site: args.site });
      const res = row.result;
      // Loaded on use: the Google store pulls in the OAuth client, which the other tools never need.
      const { canUseGoogle, getCache, getLink, siteForHost } = await import("../google/store");
      if (!(await canUseGoogle(user.id))) return { connected: false, note: "Google data comes with the Professional and Business plans." };
      const site = live() ? await siteForHost(res.host, user.id) : null;
      const [link, crux, impact] = site ? await Promise.all([getLink(site.id), getCache<CruxData>(site.id, "crux").catch(() => null), getCache<ImpactData>(site.id, "impact").catch(() => null)]) : [null, null, null];
      const done = new Set(row.fixed ?? []);
      const open = res.findings.filter((f) => !done.has(findingKey(f)));
      const speed = {
        ...(crux?.data ? { real_user_speed: { updated_at: crux.fetched_at, summary: cruxBrief(crux.data, open, findingKey) } } : {}),
        ...(impact?.data?.fixes.length ? { fix_impact: { updated_at: impact.fetched_at, summary: impactBrief(impact.data, crux?.data) } } : {}),
      };
      if (!site || !link || !(link.gsc_property || link.ga4_property || link.ads_customer || link.gtm_container)) {
        return { connected: false, note: `Google is not connected for ${res.host}. Open the report and choose Google data to connect Search Console, Analytics or Google Ads.`, ...speed, dashboard_url: `${dashboardUrl(row.id)}?view=google` };
      }
      const [gsc, ga4, ads, gscAi, ga4Ai, adsAi, allAi, gtm] = await Promise.all([
        link.gsc_property ? getCache<GscData>(site.id, "gsc") : null,
        link.ga4_property ? getCache<Ga4Data>(site.id, "ga4") : null,
        link.ads_customer ? getCache<AdsData>(site.id, "ads") : null,
        link.gsc_property ? getCache<GscAi>(site.id, "gsc_ai") : null,
        link.ga4_property ? getCache<Ga4Ai>(site.id, "ga4_ai") : null,
        link.ads_customer ? getCache<AdsAi>(site.id, "ads_ai") : null,
        getCache<AllAi>(site.id, "all_ai"),
        link.gtm_container ? getCache<GtmData>(site.id, "gtm").catch(() => null) : null,
      ]);
      const product = (on: boolean, data: unknown, at: string | undefined, brief: () => string, ai: { insights: Ga4Insight[] } | null | undefined) =>
        !on ? undefined : data ? { updated_at: at, summary: brief(), ai_insights: (ai?.insights ?? []).map(insightOut) } : { note: "Connected, but no data saved yet. Open Google data in the dashboard to load it." };
      return {
        site: res.host,
        report_id: row.id,
        search_console: product(!!link.gsc_property, gsc?.data, gsc?.fetched_at, () => gscBrief(gsc!.data!, open, res.url, findingKey, brandFor(link, site.host)), gscAi?.data),
        analytics: product(!!link.ga4_property, ga4?.data, ga4?.fetched_at, () => ga4Brief(ga4!.data!, open, findingKey), ga4Ai?.data),
        google_ads: product(!!link.ads_customer, ads?.data, ads?.fetched_at, () => adsBrief(ads!.data!, open, res.url, findingKey, gsc?.data, adsAi?.data), adsAi?.data),
        ...(link.gtm_container ? { tag_manager: gtm?.data ? { updated_at: gtm.fetched_at, summary: trackingBrief(res.tracking, gtm.data, { ga4: ga4?.data, ads: ads?.data }) } : { note: "Connected, but no data saved yet. Open Google data in the dashboard to load it." } } : {}),
        ...speed,
        ...(allAi?.data?.insights.length ? { combined_ai_insights: allAi.data.insights.map(insightOut) } : {}),
        dashboard_url: `${dashboardUrl(row.id)}?view=google`,
      };
    },
  },
  {
    name: "start_scan",
    title: "Start a website scan",
    description: `Starts a new Pagelyt scan of a website you own (or one not yet registered to anyone, which then becomes yours). Returns a report_id straight away; the scan runs in ${TOTAL_STAGES} stages, so call get_scan_status with that report_id repeatedly until done is true (each call runs the next stage, usually a few seconds). Limit: ${SCANS_PER_HOUR} scans an hour.`,
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "The page to scan, usually the homepage (for example https://example.com)." }, fresh: { type: "boolean", description: "Always run a new scan, even if this URL was scanned in the last 10 minutes. Default false." } },
      required: ["url"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, idempotentHint: false },
    async run(user, args) {
      const raw = str(args.url, 2048);
      if (!raw) throw new ToolError("url is required.");
      let url: URL;
      try {
        url = checkUrl(raw);
      } catch (e) {
        throw new ToolError(e instanceof ScanError ? e.message : "That is not a valid website address.");
      }
      const host = url.hostname.replace(/^www\./, "");
      const domain = rootDomain(host);
      const fresh = args.fresh === true;
      // A scan reused from the last 10 minutes costs nothing, so it doesn't count towards the hourly limit.
      const cached = fresh ? null : await recentScanId(url.href, CACHE_SECONDS, user.id);
      if (cached) return { report_id: cached, host, status: "done", reused: true, note: "Reused a scan of this URL from the last 10 minutes. Pass fresh: true for a new one.", dashboard_url: dashboardUrl(cached) };
      if (!(await rateLimit(`scan:u:${user.id}`, SCANS_PER_HOUR, 3600))) throw new ToolError(`Scan limit reached (${SCANS_PER_HOUR} an hour). Please try again later.`);

      if (live() && !(await isAdmin(user))) {
        const owner = await ownerOf(domain);
        if (owner && owner.user_id !== user.id) throw new ToolError(`${domain} is registered to another Pagelyt account. If it is yours, prove ownership at ${SITE_URL}/claim.`);
        if (!owner && !(await claimDomain(domain, user.id, user.verified))) throw new ToolError(`${domain} was just registered to another account.`);
      }
      const id = await createScan({ url: url.href, host, userId: user.id });
      return { report_id: id, host, status: "running", stage: 0, total_stages: TOTAL_STAGES, next: "Call get_scan_status with this report_id until done is true.", dashboard_url: dashboardUrl(id) };
    },
  },
  {
    name: "get_scan_status",
    title: "Check or continue a scan",
    description: "Runs the next stage of a scan started with start_scan and says how far it is. Call it again until done is true; then it returns the scores, and the website is saved to your account. Calling it on a finished report just returns the scores.",
    inputSchema: { type: "object", properties: { report_id: { type: "string", description: "The report_id from start_scan." } }, required: ["report_id"], additionalProperties: false },
    annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false, idempotentHint: true },
    async run(user, args) {
      const id = str(args.report_id, 40);
      if (!id) throw new ToolError("report_id is required.");
      const row = await getScanRow(id);
      if (!row || row.user_id !== user.id) throw new ToolError(`No report with id ${id} in your account.`);
      if (row.status === "failed") throw new ToolError(`The scan failed: ${row.error ?? "unknown error"}. Start a new one.`);
      if (row.status === "running") {
        let p;
        try {
          p = await advanceScan(id);
        } catch (e) {
          throw new ToolError(e instanceof ScanError ? e.message : "The scan failed unexpectedly. Please start a new one.");
        }
        if (!p.done) return { report_id: id, host: p.host, status: "running", done: false, stage: p.stage, total_stages: p.total, now: p.label, areas_finished: p.areas.map((a) => ({ area: a.key, score: a.score })), next: "Call get_scan_status again." };
      }
      const fin = await getScanRow(id);
      if (!fin?.result) throw new ToolError("The scan finished but its report could not be read. Please try again.");
      // Signed-in scans are saved to the account when they finish (the dashboard does the same through /api/account/claim).
      if (!fin.site_id && live()) await saveSite(user.id, { id: fin.id, host: fin.host, url: fin.url }, {}).catch(() => null);
      return { status: "done", done: true, ...summary(fin as ScanRow & { result: ScanResult }), next: "Use get_findings for the issues and get_fix_steps for how to fix them." };
    },
  },
];

export const toolByName = (name: string) => TOOLS.find((t) => t.name === name);
