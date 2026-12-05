/* Client-safe: the stages of a scan, used by the progress screen and the server alike. */
import type { ModuleKey } from "./types";
export const STAGE_LABELS = [
  "Reading your page, robots.txt and sitemap",
  "Checking domain, email records and exposed files",
  "Testing links",
  "Crawling your pages (1 of 2)",
  "Crawling your pages (2 of 2)",
  "Measuring speed",
  "Checking your code",
  "Building your report",
] as const;
export const TOTAL_STAGES = STAGE_LABELS.length;

/* After how many finished stages each area's score is final (no later stage adds findings to it). Stage 1 (page)
   settles privacy; 2 (domain, exposed files) domain and security; 5 (second crawl batch) SEO and GEO;
   6 (speed and Lighthouse) performance, accessibility and health ("no analytics" needs the rendered page); 7 (script files) code. Keep in step with advanceScan in ./index.ts. */
export const AREA_DONE_AT = { privacy: 1, domain: 2, security: 2, health: 6, seo: 5, geo: 5, performance: 6, accessibility: 6, code: 7 } as const;

/* Stages a scan may skip when Cloudflare keeps stopping them (see advanceScan), what the report then lacks, and
   whether "Try again" can re-run them on the finished report. Stage 3 (first crawl batch) is skipped silently (a few
   pages fewer); stages 0 and 7 are never skipped. */
/* `unmeasured`: areas whose score comes only from that stage, so without it they get no score (left out of the
   overall). `partial`: areas still scored from other checks, but missing that stage's. */
export const SKIPPABLE: Record<number, { name: string; lacks: string; unmeasured?: ModuleKey[]; partial?: ModuleKey[] }> = {
  1: { name: "Domain, email records and exposed files", lacks: "Domain is not scored, and Security leaves out exposed-file and security.txt checks.", unmeasured: ["domain"], partial: ["security"] },
  2: { name: "Link and image checks", lacks: "Broken links and image sizes on the homepage were not tested." },
  4: { name: "Crawled pages review", lacks: "SEO and AI search issues found on your other pages are missing.", partial: ["seo", "geo"] },
  5: { name: "Speed and accessibility test", lacks: "Performance is not scored (no speed test), and Accessibility uses only the HTML checks.", unmeasured: ["performance"], partial: ["accessibility"] },
  6: { name: "Code security", lacks: "Code security is not scored: your script files were not checked for risky libraries or leaked keys.", unmeasured: ["code"] },
};

/** Areas a scan with these skipped stages could not score, and areas it scored from only some of their checks. */
export function skippedAreas(skipped: number[] | undefined): { unmeasured: ModuleKey[]; partial: ModuleKey[] } {
  const list = (skipped ?? []).map((s) => SKIPPABLE[s]).filter(Boolean);
  return { unmeasured: [...new Set(list.flatMap((x) => x.unmeasured ?? []))], partial: [...new Set(list.flatMap((x) => x.partial ?? []))] };
}
