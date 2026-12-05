export type Severity = "high" | "medium" | "low";

export type Finding = {
  id: string;
  module: ModuleKey;
  severity: Severity;
  title: string;
  why: string;
  fix: string;
  evidence?: string;
  /** Every affected page, for findings that list pages (the evidence above keeps only the first few). Reports saved
      before this existed don't have it. `cols` names the columns after "Page"; each row's `cells` match them. */
  pages?: PageTable;
};

export type PageTable = { cols: string[]; rows: { url: string; cells: string[] }[] };

/** The evidence written out in full: every page when the finding has its table (for copying and CSV export). */
export function evidenceText(f: Finding): string {
  if (!f.pages?.rows.length) return f.evidence ?? "";
  return f.pages.rows.map((r) => [r.url, ...r.cells].filter(Boolean).join(" — ")).join("\n");
}

export type ModuleKey = "health" | "performance" | "seo" | "geo" | "security" | "accessibility" | "domain" | "privacy" | "code";

export const MODULE_NAMES: Record<ModuleKey, string> = {
  health: "Website health",
  performance: "Performance",
  seo: "SEO",
  geo: "GEO readiness",
  security: "Security",
  accessibility: "Accessibility",
  domain: "Domain & email",
  privacy: "Privacy & compliance",
  code: "Code security",
};

export type ScanResult = {
  url: string;
  host: string;
  scannedAt: string;
  overall: number;
  /** `unmeasured`: a skipped stage left this area unchecked; its score means nothing and is left out of `overall`. */
  modules: { key: ModuleKey; name: string; score: number; unmeasured?: boolean }[];
  findings: Finding[];
  /** Optional: older stored reports do not have these. */
  tech?: TechItem[];
  vitals?: Vitals | null;
  domain?: DomainInfo | null;
  links?: { checked: number; broken: number } | null;
  crawl?: CrawlSummary | null;
  images?: ImageAudit | null;
  /** Homepage fingerprint, and how it differs from the previous scan of the same site. */
  snapshot?: Snapshot | null;
  change?: ChangeInfo | null;
  /** WCAG criteria (ids such as "1.4.3") our checks tested; `rendered`: Lighthouse's axe run took part. Older reports: missing. */
  wcag?: { version: string; tested: string[]; rendered: boolean };
  /** Code security: what the scan read (script files, inline scripts) and the libraries it recognised. Older reports: missing. */
  code?: CodeSummary | null;
  /** Tracking setup (Tag Manager, GA4, Ads, Consent Mode) seen on the homepage. Older reports: missing. */
  tracking?: TrackingSummary | null;
  /** Stages skipped because Cloudflare kept stopping them (keys of SKIPPABLE in ./labels); "Try again" re-runs one. */
  skipped?: number[];
};

/** `gtm`: Tag Manager containers on the page; `read`: its public gtm.js was read, giving the GA4 and Ads IDs its tags
    send to and whether it sets a Consent Mode default. `ga4`/`ads`: IDs the page code itself sends to (gtag.js).
    `ua`: old Universal Analytics IDs (or "analytics.js"). `consent`: where a Consent Mode default was seen ("tool": a
    consent tool that sets it from its own script; null: nowhere). `other`: other analytics tools. */
export type TrackingSummary = {
  gtm: { id: string; read: boolean; ga4: string[]; ads: string[]; consent: boolean }[];
  ga4: string[];
  ads: string[];
  ua: string[];
  gtag: boolean;
  consent: "page" | "container" | "tool" | null;
  dataLayer: boolean;
  other: string[];
  /** GA4 / Ads IDs whose gtag.js loaded while Tag Manager was on the page: could be the container or the page code. */
  gtagSeen?: string[];
};

/** `rendered`: the file list came from the real browser (Lighthouse); `scripts`: script files the page loaded; `files`: the ones we read. */
export type CodeSummary = {
  rendered: boolean;
  scripts: number;
  inline: boolean;
  files: { url: string; kb: number; own: boolean }[];
  libraries: { name: string; version: string; vulnerable: boolean; eol: boolean }[];
};

/** `sig`: 16 × 32 brightness grid of the rendered page; `text`: MinHash of the visible text. */
export type Snapshot = { title: string; sig: number[] | null; text: number[]; shot: boolean };
/** Percentages, 0–100; null when either side could not be measured. */
export type ChangeInfo = { prevId: string; prevAt: string; visual: number | null; text: number | null; title: { from: string; to: string } | null };

/** `probed`: what the server actually delivered for a sample of the page's images. */
/** `count`: distinct images found across the homepage and crawled pages (`pages` of them). `probed`: the ones
    whose format and size were checked; `page` is the address of a page that shows it (missing in older reports). */
export type ImageAudit = { count: number; pages?: number; probed: { url: string; type: string; bytes: number | null; page?: string }[] };
/** From Lighthouse (mobile run), bytes. */
export type PageWeight = { total: number | null; images: number | null; imageSavings: number | null; requests: number | null };

export type CrawlPage = {
  url: string; status: number; title: string; description: string; h1: number; canonical: boolean; noindex: boolean; words: number;
  /** Optional (newer scans): canonical target, hreflang alternates, structured-data problems. */
  canonicalUrl?: string; alts?: { lang: string; href: string }[]; ld?: string[];
};
/** Why the crawl stopped where it did (newer scans only).
    `found`: distinct pages known before crawling (sitemap + homepage links, homepage excluded); `homeLinks`: internal
    links on the homepage; `linked`: pages the crawled pages link to that were never visited (capped near 600); `missed`: queued pages
    that didn't answer in time; `sitemap`: what /sitemap.xml held; `limit`: the page cap per scan. */
export type CrawlStop = { found: number; homeLinks: number; linked: number; missed: number; sitemap: "none" | "index" | "list"; limit: number };
export type CrawlSummary = { pages: number; sitemapUrls: number; broken: number; list: CrawlPage[]; stop?: CrawlStop };

export type TechItem = { name: string; category: string };

export type VitalsRun = {
  score: number | null;
  fcp: number | null; // ms
  lcp: number | null; // ms
  cls: number | null;
  tbt: number | null; // ms
  speedIndex: number | null; // ms
};

/** Lab data (Lighthouse, simulated) and field data (real Chrome users, when Google has enough). */
export type Vitals = {
  mobile: VitalsRun | null;
  desktop: VitalsRun | null;
  field: { lcp: number | null; inp: number | null; cls: number | null } | null;
  /** Optional: older stored reports do not have it. */
  weight?: PageWeight | null;
  /** Lighthouse accessibility score (rendered page, mobile), 0–100. */
  a11y?: number | null;
};

export type DomainInfo = {
  mx: string[];
  ns: string[];
  spf: string | null;
  dmarc: string | null;
  expires: string | null; // ISO date
  /** Optional: older stored reports do not have these. null = could not tell. */
  dnssec?: boolean | null;
  caa?: string[];
  dkim?: string[]; // selectors that answered
};
