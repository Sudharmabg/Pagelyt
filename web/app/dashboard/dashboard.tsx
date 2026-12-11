"use client";

import { useHeadHeight } from "../side-rail";
import { SkippedNotice } from "./skipped";
import { ActivityBell } from "./activity";
import { FlapNum } from "../flap-num";
import { toast } from "../toast";
import { CopyButton } from "@/components/avara/CopyButtonBlock";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Findings } from "../findings";
import { Ring, tone } from "../ui";
import { findingKey, overallScore, scoreModules } from "@/lib/scan/score";
import { skippedAreas } from "@/lib/scan/labels";
import { CodeAbout, CodeRead, codeCounts } from "./code-panel";
import { MODULE_NAMES, type Finding, type ModuleKey } from "@/lib/scan/types";
import { AreaIcon, type IconKey } from "./icons";
import { WhyItMatters } from "./why-modal";
import { SaveSite } from "./save-site";
import { BrandShare } from "./brand-share";
import { RescanButton } from "./rescan";
import Button from "@/components/avara/Button";
import { LoaderBlock } from "@/components/avara/LoaderBlock";
import { BreadcrumbBlock, type BreadcrumbItem } from "@/components/avara/BreadcrumbBlock";
import { ActionModal, ArtCard, OrbitArt, Tile } from "./action-modal";
import { AGENCY_UPSELL, AgencyModal, useAccount } from "./agency-modal";
import { Assistant } from "./assistant";
import { BeaconIcon } from "../beacon-icon";
import { beaconTip } from "@/lib/beacon-tips";
import { markBeaconSeen, readStored, useBeaconSeen } from "../beacon-seen";
import { McpCard } from "./mcp-card";
import { GoogleData, type GoogleTab } from "./google-data";
import type { AiTab } from "./ai-insights";
import { AiOverviewCard } from "./analytics-data";
import { pushScanContext, scoreBand, track } from "@/lib/analytics";
import { useGoogle } from "./use-google";
import { byTraffic, trafficMap } from "@/lib/google/gsc-insights";
import { visitsMap } from "@/lib/google/ga4-insights";
import { spendMap, type AdSpend } from "@/lib/google/ads-insights";
import { realImpactMap } from "@/lib/google/crux-insights";
import { impactMap } from "@/lib/google/impact-insights";
import { Visibility } from "../account/visibility/[siteId]/visibility";
import { CompareButton } from "./compare-button";
import { downloadPdf, fullReportPrintUrl, preparePdf } from "@/lib/download-pdf";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { firstName, useSignedInUser } from "@/lib/use-signed-in";
import { AuthLink } from "../auth-link";
import { CommandPalette, ShortcutHelp, useShortcuts, type Cmd } from "./extras";
import { ComparePanel, DomainPanel, ExportTiles, FindingsExplorer, CrawlPanel, CrawlWhyPanel, ChangePanel, HowScores, ImagesPanel, QuickWins, TechPanel, VitalsPanel, useHistory, type Snap } from "./panels";
import type { StoredScan } from "@/lib/scan/store";
import { toolContext } from "@/lib/scan/tools-context";
import { searchesToCheck } from "@/lib/serp/suggest";
import { isRankTab, Rankings, RANK_TABS, WhereYouRank, type RankTab } from "./rankings";
import { DashTool, DashToolGrid, fixableCount, toolsByNeed } from "../tools/dash-tools";
import { TOOL_LIST, TOOLS_BY_SLUG, type ToolInfo, type ToolSlug } from "../tools/catalog";
import { TONE, ToolIcon } from "../tools/icons";
import { SignInLink } from "@/app/sign-in-modal";
import { BannerFx } from "./banner-fx";
import { WcagCardBody, WcagPanel, WcagStarArt, WcagStrip } from "./wcag-panel";
import { wcagSummary } from "@/lib/scan/wcag";

/* One plain-English line per area, shown at the top of its breakdown. */
const BLURB: Record<ModuleKey, string> = {
  health: "Whether your site is online, loads reliably and is set up correctly for visitors.",
  performance: "How quickly your pages respond and load, which affects visitors and search rankings.",
  seo: "How easy it is for search engines to find, read and show your pages.",
  geo: "How ready your site is for AI assistants and AI search to read and quote.",
  security: "Basic protections that keep your visitors and your site safe.",
  accessibility: "How usable your site is for people with disabilities, including screen reader users.",
  domain: "Whether your domain, nameservers and email records are set up so that you stay reachable and hard to impersonate.",
  privacy: "Whether visitors can find your policies and whether tracking is handled in line with privacy laws.",
  code: "Basic checks of the JavaScript your site sends to every browser: old libraries, leaked keys and risky code.",
};

/* "Why it matters", shown under each page's description. Two short sentences, no figures we can't back up. */
const WHY: Record<ModuleKey | Extra, string> = {
  health: "If the site is down, redirects badly or shows errors, every visitor and every search crawler that arrives in that moment is lost. These are the problems to fix first, because nothing else counts while they last.",
  performance: "Slow pages lose visitors before they see anything, especially on phones and patchy connections. Google also uses page speed as a ranking signal, so speed affects how many people arrive in the first place.",
  seo: "Most people find a business through a search engine, and a page that can't be crawled or has no clear title won't be shown to them. Small fixes here often bring more visitors at no extra cost.",
  geo: "More people now ask ChatGPT, Perplexity and Google's AI answers instead of clicking through search results. Sites that are easy for these tools to read and quote get recommended; the rest are left out of the answer.",
  security: "Missing protections make it easier to hijack visitors, steal logins or inject content into your pages. Browsers also warn visitors away from sites that look unsafe, which costs trust and sales.",
  accessibility: "Many people browse with a screen reader, keyboard or zoom, and an inaccessible site turns them away. In many countries it is also a legal requirement, and the same fixes usually make the site easier for everyone.",
  domain: "A lapsed domain takes the whole site and its email offline, and anyone can buy it after. Missing email records let scammers send mail that looks like it came from you, and make your real mail more likely to land in spam.",
  privacy: "Privacy laws such as GDPR require clear policies and consent before tracking, and fines and complaints follow when they are missing. Visitors also trust sites more when they can see how their data is used.",
  code: "Every visitor downloads your JavaScript, so anyone can read it. An old library with a known flaw or a secret key left in a file is easy to find and is often the first thing attackers look for. These are basic checks of what the browser receives, not a full code audit.",
  speed: "These are the numbers Google uses to judge page experience, measured the way a visitor's phone or laptop actually loads the page. They show where the time goes, so you can fix the step that slows people down most.",
  pages: "Problems rarely stop at the homepage: a broken or untitled page deeper in the site loses visitors just the same. Checking many pages at once finds the issues that repeat across the site, so one fix can solve them all.",
  images: "Images are usually the heaviest part of a page, and oversized ones are the most common reason pages load slowly on phones. Shrinking a few large files is often the quickest speed win available.",
  tech: "Your domain and email records keep you reachable and stop others sending mail in your name, and an expired domain can take everything offline at once. Knowing the technology behind a site also shows what can be updated or switched on.",
  changes: "Tracking scores over time shows whether fixes are working and catches new problems early. An unexpected change to the homepage can also be the first sign that a site has been hacked.",
  wcag: "WCAG is the accessibility standard that laws such as the European Accessibility Act and the ADA point to, and clients increasingly ask for it in contracts. Knowing which criteria fail, and which still need a person to check, turns \"is the site accessible?\" into a list of concrete fixes.",
  assistant: "Reports list what is wrong; knowing what to do next is the hard part. Asking in plain words gets you steps for your own site, drawn from the same guides our checks are built on.",
  google: "A report says what is wrong; your Google data says how your traffic is really doing. See where visitors come from, what is growing or dropping, and AI steps to grow it. Fixing the issues on the pages Google already sends people to pays off first, and the searches just off page one are the cheapest traffic to win.",
  monitor: "Websites break without warning: a plugin update, an expired certificate or a host outage. Regular rescans and uptime checks tell you within minutes instead of when a customer complains.",
  rankings: "Most clicks go to the first few results, and page two gets almost none. Knowing where you rank for the searches your customers type, what Google shows for your pages and whether they are on Google at all tells you which pages to improve and which searches you can realistically win.",
  ai: "People increasingly ask AI assistants which business to choose, and those answers don't show a list of ten links. If you aren't mentioned, you aren't considered, so it is worth knowing where you stand.",
  compare: "Your score means more next to the sites you compete with. Seeing where competitors are ahead shows which fixes will make the biggest difference to winning visitors from them.",
  share: "A clear, branded report makes it easy to show a client what needs fixing and why. Sending it on a schedule also keeps them up to date without extra work.",
  tools: "Files such as robots.txt, llms.txt and structured data tell search engines and AI tools how to read your site, but they are easy to get wrong by hand. These generators start from what we found on this site, so the output fits it.",
};

const VERDICT = (n: number) => (n >= 80 ? "In great shape" : n >= 65 ? "In good shape" : "Room to grow");

/* Counts 0 -> target after `delay` ms. Skipped (returns target) when disabled or the user prefers reduced motion. */
function useCountUp(target: number, delay: number, duration: number, enabled: boolean) {
  const [v, setV] = useState(enabled ? 0 : target);
  useEffect(() => {
    if (!enabled) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() + delay;
    let raf = 0;
    const tick = (now: number) => {
      const p = reduce ? 1 : Math.min(1, Math.max(0, (now - t0) / duration));
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, delay, duration, enabled]);
  return enabled ? v : target;
}

function CountRing({ score, size, stroke, delay = 0, enabled, flap }: { score: number; size: number; stroke: number; delay?: number; enabled: boolean; flap?: boolean }) {
  const n = useCountUp(score, delay, 1000, enabled);
  // Once the opening count has landed, later changes (marking issues fixed) flip like a split-flap board.
  const [landed, setLanded] = useState(false);
  if (flap && !landed && n === score) setLanded(true);
  return <Ring v={score} size={size} stroke={stroke} text={flap && landed ? <FlapNum n={score} /> : String(n)} />;
}

/* Who is looking: the signed-in owner of this report, anyone else with the link (view only), or "local"
   when accounts are not switched on (local development), where everything stays editable as before.
   Ownership is decided by the database: row-level security only returns a report to its own owner. */
type Access = "checking" | "owner" | "viewer" | "local";
function useAccess(scanId: string): Access {
  const [access, setAccess] = useState<Access>(() => (supabaseBrowser() ? "checking" : "local"));
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    let live = true;
    const check = async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session) return live && setAccess("viewer");
      const { data: row } = await sb.from("scans").select("id").eq("id", scanId).maybeSingle();
      if (live) setAccess(row ? "owner" : "viewer");
    };
    void check();
    const { data: sub } = sb.auth.onAuthStateChange(() => void check());
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, [scanId]);
  return access;
}

/* With accounts: the owner's "marked as fixed" is saved with the report (so it follows them to any device and
   viewers see it read-only). A failed save puts the tick back and says so. */
function useServerFixed(scanId: string, saved: string[] | null | undefined) {
  const [fixed, setFixed] = useState(() => new Set<string>(saved ?? []));
  const [saveError, setSaveError] = useState("");
  const toggle = useCallback(
    async (key: string) => {
      const before = fixed;
      const next = new Set(before);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      setFixed(next);
      setSaveError("");
      const token = (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token;
      try {
        const r = await fetch(`/api/scan/${encodeURIComponent(scanId)}/fixed`, {
          method: "PUT",
          headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ fixed: [...next] }),
        });
        if (!r.ok) throw new Error();
      } catch {
        setFixed(before);
        setSaveError("Couldn't save that change. Please try again.");
      }
    },
    [fixed, scanId]
  );
  return { fixed, toggle, saveError };
}

/* Without accounts (local development), "marked as fixed" is remembered in this browser, per report. */
function useLocalFixed(scanId: string) {
  const storeKey = `pagelyt-fixed-${scanId}`;
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener("storage", cb);
    window.addEventListener("pagelyt-fixed", cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener("pagelyt-fixed", cb);
    };
  }, []);
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(storeKey) ?? "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]"
  );
  const fixed = useMemo(() => {
    try {
      return new Set<string>(JSON.parse(raw));
    } catch {
      return new Set<string>();
    }
  }, [raw]);
  const toggle = useCallback(
    (key: string) => {
      const next = new Set(fixed);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        window.localStorage.setItem(storeKey, JSON.stringify([...next]));
      } catch {
        /* storage blocked: change only lasts until reload */
      }
      window.dispatchEvent(new Event("pagelyt-fixed"));
    },
    [fixed, storeKey]
  );
  return { fixed, toggle };
}

/* The dashboard's sections beyond the areas: the star features, the tools, and details from the scan (opened from
   their Overview cards, not the sidebar).
   Each tool is a view of its own (?view=<tool slug>); "tools" is the grid of all of them. */
type Extra = "speed" | "pages" | "images" | "tech" | "changes" | "assistant" | "wcag" | "monitor" | "google" | "rankings" | "ai" | "compare" | "share" | "tools";
type View = "overview" | "all" | ModuleKey | Extra | ToolSlug;
const isTool = (v: string): v is ToolSlug => TOOLS_BY_SLUG.has(v as ToolSlug);
type Section = { id: Extra; label: string; icon: IconKey; text: string };

const INSIGHTS: Section[] = [
  { id: "speed", label: "Speed & vitals", icon: "performance", text: "Core Web Vitals from a real Chrome load on mobile and desktop, and what slows the page down." },
  { id: "pages", label: "Pages crawled", icon: "pages", text: "Every page we visited, with the problems found across the site rather than just the homepage." },
  { id: "images", label: "Images", icon: "images", text: "How many images the page loads, how heavy they are and which ones to shrink first." },
  { id: "tech", label: "Domain & tech", icon: "tech", text: "Domain expiry, DNS and email records, link health and the technology the site runs on." },
  { id: "changes", label: "Changes & history", icon: "history", text: "How this scan compares with earlier ones, and whether the homepage changed since last time." },
];

/* Pagelyt's star features: highlighted in the sidebar and as the strip under the score on Overview. */
const STAR: Section[] = [
  { id: "assistant", label: "Beacon", icon: "chat", text: "Beacon, your website helper: ask anything about improving this site. Answers come from this report, our fix guides and our blog." },
  { id: "wcag", label: "WCAG checklist", icon: "accessibility", text: "Every WCAG 2.2 Level A and AA success criterion for this site: which fail, which our checks found no issues with, and which need a person to check." },
  { id: "monitor", label: "Save & monitor", icon: "monitor", text: "Keep this report in your account, rescan on a schedule and get uptime checks and email alerts." },
  { id: "google", label: "Google data", icon: "google", text: "Connect Search Console, Analytics and Google Ads for an overall view of your traffic: what's growing or dropping and why, AI steps to grow it, and the real clicks, visitors and ad spend behind each issue." },
  { id: "rankings", label: "Google rankings", icon: "search", text: "Where this site ranks for any search, the keywords around it, the title and snippet Google really shows, and whether a page is on Google at all. Live Google results, free." },
  { id: "ai", label: "AI visibility", icon: "ai", text: "See whether ChatGPT mentions and cites this site when people ask about its field." },
  { id: "compare", label: "Compare competitors", icon: "compare", text: "Scan up to three competitors and line them up against this report, area by area." },
  { id: "share", label: "Brand & share", icon: "share", text: "Send your client a report with your logo and colours, by link or straight to their inbox." },
];
/* Each star feature's banner colour, button and the icons circling it. */
const STAR_ART: Partial<Record<string, { color: string; cta: string; tag: string; ring: IconKey[] }>> = {
  assistant: { color: "#7b3fe0", cta: "Ask a question", tag: "AI chat", ring: ["chat", "list", "search", "check"] },
  wcag: { color: "#4b44c9", cta: "Open the checklist", tag: "Free", ring: ["keyboard", "device", "check", "search"] },
  monitor: { color: "#0e8f7e", cta: "Save and set alerts", tag: "Alerts", ring: ["mail", "history", "check", "performance"] },
  google: { color: "#2a78d6", cta: "Connect Google", tag: "Live data", ring: ["search", "table", "seo", "performance"] },
  rankings: { color: "#c0560f", cta: "Check a search", tag: "Live Google", ring: ["seo", "list", "check", "table"] },
  ai: { color: "#b8358e", cta: "Check AI answers", tag: "ChatGPT", ring: ["chat", "geo", "link", "search"] },
  compare: { color: "#d4572a", cta: "Add competitors", tag: "Up to 3", ring: ["table", "performance", "seo", "security"] },
  share: { color: "#14946a", cta: "Brand your report", tag: "Your logo", ring: ["mail", "link", "pdf", "device"] },
};
/* Banner colour for each score area and each detail page, and the icons circling a detail page's banner. */
const AREA_COLOR: Record<ModuleKey, string> = {
  health: "#13704b",
  performance: "#c2410c",
  seo: "#1f56b0",
  geo: "#6a30bd",
  security: "#9a5b00",
  accessibility: "#0f6a78",
  domain: "#45507a",
  privacy: "#a3245a",
  code: "#3f3cbb",
};
const INSIGHT_ART: Partial<Record<Extra, { color: string; ring: IconKey[] }>> = {
  speed: { color: "#d4572a", ring: ["device", "images", "code", "check"] },
  pages: { color: "#13704b", ring: ["link", "search", "list", "check"] },
  images: { color: "#0f7f8f", ring: ["performance", "download", "device", "check"] },
  tech: { color: "#45507a", ring: ["mail", "security", "code", "link"] },
  changes: { color: "#2a5fc4", ring: ["compare", "overview", "check", "performance"] },
};
const ALL_TOOLS: Section = { id: "tools", label: "All tools", icon: "tools", text: `All ${TOOL_LIST.length} free checkers and generators, pre-filled for this site. The ones that fix this scan's findings come first.` };

/** Tools listed in the sidebar; the rest are under "More tools". */
const MAIN_TOOLS = 5;
/** Always in the sidebar too, after the main five (the newest checkers). */
const PINNED_TOOLS: string[] = ["spf-checker", "dmarc-checker", "llms-txt-validator", "security-headers-checker", "open-graph-checker", "broken-link-checker"];

const SECTIONS = new Map<string, Section>([...INSIGHTS, ...STAR, ALL_TOOLS].map((s) => [s.id, s]));
const PAID_ONLY = new Set<Extra>(["google", "ai", "compare", "share"]);
const OWNER_ONLY = new Set<Extra>(["assistant", "monitor", "google", "ai", "compare", "share"]);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* "Do more" rows written for this report: a headline from its own numbers, a short line, a verb for the button,
   and how relevant it is right now (most relevant first). */
type Pitch = { hook: string; text: string; cta: string; weight: number };
function pitchFor(id: Extra, r: { open: Finding[]; high: number; overall: number; modules: { key: ModuleKey; score: number }[]; saved: boolean; prev: boolean; gscClicks: number | null; wcagFail: number; wcagManual: number; code: { flawed: number; secrets: boolean; libs: number; files: number } }): Pitch {
  const score = (k: ModuleKey) => r.modules.find((m) => m.key === k)?.score ?? 100;
  switch (id) {
    case "assistant":
      return { hook: r.high ? `${plural(r.high, "important issue")}, explained` : "Questions about this report?", text: "Ask what to fix first and how.", cta: "Ask Beacon", weight: r.high ? 3.5 : 2 };
    case "wcag":
      return r.wcagFail
        ? { hook: `${plural(r.wcagFail, "WCAG criterion", "WCAG criteria")} failing`, text: "See what blocks Level AA, rule by rule.", cta: "Open the checklist", weight: 3 }
        : { hook: "No automated WCAG failures", text: `${r.wcagManual} criteria still need a person to check.`, cta: "Open the checklist", weight: 2 };
    case "monitor":
      if (r.saved) return { hook: "This site is saved", text: "Pick a rescan schedule and alerts.", cta: "Set alerts", weight: 1 };
      if (r.high) return { hook: `${plural(r.high, "important issue")} to fix`, text: "Rescan weekly to confirm each fix lands.", cta: "Save & monitor", weight: 4 };
      return { hook: r.prev ? "Stop rescanning by hand" : "Know the moment something breaks", text: "Scheduled rescans, uptime checks, email alerts.", cta: "Save & monitor", weight: 3 };
    case "google":
      if (r.gscClicks != null) return { hook: `${r.gscClicks.toLocaleString("en-GB")} Google clicks in 28 days`, text: "Your traffic trends, and AI steps to grow them.", cta: "Open Google data", weight: 3 };
      return { hook: "How is your traffic doing?", text: "Overall traffic insights and steps to grow it.", cta: "Connect Google", weight: r.open.length ? 2.5 : 1 };
    case "rankings":
      return r.gscClicks != null
        ? { hook: "Where do your top searches rank?", text: "Check them on live Google in one click.", cta: "Check rankings", weight: 2.6 }
        : { hook: "Where do you rank on Google?", text: "Type any search and see your position.", cta: "Check a search", weight: 2.4 };
    case "ai": {
      const g = score("geo");
      return { hook: `AI readiness is ${g}/100`, text: g < 80 ? "Find out if ChatGPT mentions you." : "See whether ChatGPT cites you.", cta: "Check AI answers", weight: g < 80 ? (80 - g) / 10 + 1 : 1.5 };
    }
    case "compare":
      return { hook: `You score ${r.overall}. How do rivals do?`, text: "Line up three competitors, area by area.", cta: "Compare now", weight: 2 };
    case "share":
      return { hook: r.open.length ? `${plural(r.open.length, "open finding")} to hand over` : "A clean report to show off", text: "Your logo, by link or straight to their inbox.", cta: "Send report", weight: 1 };
    default:
      return { hook: "", text: "", cta: "Open", weight: 0 };
  }
}

/* The key numbers of each insight section, for its Overview card and the stat row in its header. */
type Stat = { value: string; label: string; tone?: "good" | "ok" | "bad" };
const mb = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.round(n / 1000)} KB`);
const scoreTone = (n: number): Stat["tone"] => (n >= 80 ? "good" : n >= 50 ? "ok" : "bad");
function sectionStats(id: Extra, scan: StoredScan, prev: Snap | null, scans: number): Stat[] {
  const out: Stat[] = [];
  if (id === "speed") {
    const v = scan.vitals;
    if (v?.mobile?.score != null) out.push({ value: String(v.mobile.score), label: "phone speed score", tone: scoreTone(v.mobile.score) });
    if (v?.mobile?.lcp != null) out.push({ value: `${(v.mobile.lcp / 1000).toFixed(1)} s`, label: "until the main content shows on a phone", tone: v.mobile.lcp <= 2500 ? "good" : v.mobile.lcp <= 4000 ? "ok" : "bad" });
    if (v?.desktop?.score != null) out.push({ value: String(v.desktop.score), label: "desktop speed score", tone: scoreTone(v.desktop.score) });
  } else if (id === "pages") {
    const c = scan.crawl;
    if (c) {
      out.push({ value: String(c.pages), label: c.pages === 1 ? "page crawled" : "pages crawled" });
      out.push({ value: String(c.broken), label: c.broken === 1 ? "broken page" : "broken pages", tone: c.broken ? "bad" : "good" });
      if (c.sitemapUrls) out.push({ value: String(c.sitemapUrls), label: "addresses in the sitemap" });
    }
  } else if (id === "images") {
    const im = scan.images;
    if (im) {
      const big = im.probed.filter((p) => (p.bytes ?? 0) > 300_000).length;
      out.push({ value: String(im.count), label: im.pages && im.pages > 1 ? `images across ${im.pages} pages` : "images found" });
      out.push({ value: String(big), label: big === 1 ? "image over 300 KB" : "images over 300 KB", tone: big ? "bad" : "good" });
    }
    if (scan.vitals?.weight?.images != null) out.push({ value: mb(scan.vitals.weight.images), label: "of images on the homepage", tone: scan.vitals.weight.images > 1_500_000 ? "bad" : scan.vitals.weight.images > 700_000 ? "ok" : "good" });
  } else if (id === "tech") {
    const exp = scan.domain?.expires ? Math.round((Date.parse(scan.domain.expires) - Date.parse(scan.scannedAt)) / 86_400_000) : null;
    if (exp != null && Number.isFinite(exp)) out.push({ value: String(exp), label: exp === 1 ? "day until the domain expires" : "days until the domain expires", tone: exp < 30 ? "bad" : exp < 90 ? "ok" : "good" });
    if (scan.links) out.push({ value: String(scan.links.broken), label: `broken of ${scan.links.checked} links checked`, tone: scan.links.broken ? "bad" : "good" });
    if (scan.tech?.length) out.push({ value: String(scan.tech.length), label: "technologies spotted" });
  } else if (id === "changes") {
    if (prev) {
      const d = scan.overall - prev.overall;
      out.push({ value: d > 0 ? `+${d}` : String(d), label: "points since the last scan", tone: d > 0 ? "good" : d < 0 ? "bad" : undefined });
    } else out.push({ value: "1st", label: "scan of this site" });
    if (scan.change?.visual != null) out.push({ value: `${scan.change.visual}%`, label: "of the homepage looks different", tone: scan.change.visual > 40 ? "ok" : undefined });
    if (scans > 1) out.push({ value: String(scans), label: "scans on record" });
  }
  return out;
}

export function Dashboard({ scan, history, savedFixed, shots, canEmail }: { scan: StoredScan; history?: Snap[]; savedFixed?: string[] | null; shots?: { now: string | null; prev: string | null }; canEmail?: boolean }) {
  useHeadHeight();
  const params = useSearchParams();
  const [intro, setIntro] = useState(true); // staged reveal on first open only
  const access = useAccess(scan.id);
  const canEdit = access === "owner" || access === "local";
  const local = useLocalFixed(scan.id);
  const server = useServerFixed(scan.id, savedFixed);
  const { fixed, toggle } = access === "local" ? local : server;
  const saveError = access === "local" ? "" : server.saveError;
  const { prev, trend, synced, points, snaps } = useHistory(scan, history);
  const [acct, setAcct] = useAccount(access === "owner");
  // The signed-in owner sees their own name up top; anyone else with the link only ever sees the website.
  const me = useSignedInUser();
  const ownerName = access === "owner" && me ? me.name : null;
  const [pinned, setPinned] = useState(false);
  const [party, setParty] = useState(false);
  const router = useRouter();
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [chat, setChat] = useState(false); // the small Beacon chat widget, bottom right
  const siteId = useSiteId(scan.host, access === "owner");
  const google = useGoogle(siteId, access === "owner");
  // Marking issues fixed (or reopening them) records them on the server; reload the fix impact once the save is in.
  const reloadImpact = google.reloadImpact;
  const firstFixed = useRef(true);
  useEffect(() => {
    if (firstFixed.current) {
      firstFixed.current = false;
      return;
    }
    if (access !== "owner" || !google.status?.allowed) return;
    const t = setTimeout(() => void reloadImpact(), 2500);
    return () => clearTimeout(t);
  }, [fixed, access, google.status?.allowed, reloadImpact]);
  // Google integrations chip in the score banner: Search Console, Analytics and (where enabled) Google Ads.
  const gs = google.status;
  const googleTotal = gs?.adsOn === false ? 2 : 3;
  const googleLinked = [gs?.property, gs?.ga4Property, gs?.adsOn !== false && gs?.adsCustomer].filter(Boolean).length;
  const [gTab, setGTab] = useState<GoogleTab>(() => (params.get("gtab") === "analytics" ? "ga4" : params.get("gtab") === "ads" ? "ads" : params.get("gtab") === "search" ? "gsc" : params.get("gtab") === "speed" ? "speed" : "overview"));
  const [gAi, setGAi] = useState<AiTab | "any" | null>(null);

  // Show the compact score bar once the hero has scrolled out of view.
  const watchHero = useCallback((el: HTMLElement | null) => {
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPinned(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setIntro(false), 5000);
    return () => window.clearTimeout(t);
  }, []);

  // Share, Export and More open as modals; the browser's share sheet is offered where it exists (phones).
  const [modal, setModal] = useState<null | "share" | "export" | "more" | "actions">(null);
  const [canShare, setCanShare] = useState(false);
  const [reportUrl, setReportUrl] = useState(""); // read when the modal opens (there is no window on the server)
  const openShare = () => {
    setCanShare("share" in navigator);
    setReportUrl(`${window.location.origin}${window.location.pathname}`);
    setModal("share");
  };

  const keyed = useMemo(() => scan.findings.map((f) => ({ f, k: findingKey(f) })), [scan.findings]);
  const fixedCount = keyed.filter((x) => fixed.has(x.k)).length;
  const remaining = useMemo(() => keyed.filter((x) => !fixed.has(x.k)).map((x) => x.f), [keyed, fixed]);

  // Areas a skipped check left unscored (no score, left out of the overall) or only partly checked.
  const gaps = useMemo(() => skippedAreas(scan.skipped), [scan.skipped]);
  // Scores if every finding marked as fixed were really fixed.
  const modules = useMemo(() => scoreModules(remaining, gaps.unmeasured), [remaining, gaps]);
  const potential = overallScore(modules);
  const gain = potential - scan.overall;
  const pct = scan.findings.length ? Math.round((fixedCount / scan.findings.length) * 100) : 100;

  const high = remaining.filter((f) => f.severity === "high").length;

  // dataLayer: the score and issue counts of the report on screen, once per scan.
  useEffect(() => {
    const mods = scoreModules(scan.findings);
    pushScanContext({
      host: scan.host,
      overall: scan.overall,
      band: scoreBand(scan.overall),
      open_issues: scan.findings.length,
      high_issues: scan.findings.filter((f) => f.severity === "high").length,
      modules: Object.fromEntries(mods.map((m) => [m.key, m.score])),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan.id]);

  // Overall points each open finding is worth, and the headline win if the important ones are fixed.
  const gains = useMemo(() => {
    const base = overallScore(scoreModules(remaining, gaps.unmeasured));
    const m = new Map<string, number>();
    for (const f of remaining) m.set(findingKey(f), overallScore(scoreModules(remaining.filter((x) => x !== f), gaps.unmeasured)) - base);
    return m;
  }, [remaining, gaps]);
  const highGain = useMemo(() => overallScore(scoreModules(remaining.filter((f) => f.severity !== "high"), gaps.unmeasured)) - potential, [remaining, potential, gaps]);
  // Real Google traffic per open finding, once Search Console is connected for this site.
  const gsc = google.gsc;
  const traffic = useMemo(() => (gsc ? trafficMap(remaining, gsc, scan.url, findingKey) : undefined), [gsc, remaining, scan.url]);
  // Google Analytics visits per open finding, once Analytics is connected.
  const ga4 = google.ga4;
  const visits = useMemo(() => (ga4 ? visitsMap(remaining, ga4, findingKey) : undefined), [ga4, remaining]);
  // Google Ads spend landing on each open finding's pages, once Google Ads is connected.
  const ads = google.ads;
  const spend = useMemo(() => (ads ? new Map([...spendMap(remaining, ads, scan.url, findingKey)].map(([k, v]): [string, AdSpend] => [k, { ...v, currency: ads.currency }])) : undefined), [ads, remaining, scan.url]);
  // Real-user speed (Chrome UX Report) on each open speed finding, once the Speed tab has numbers.
  const crux = google.crux;
  const real = useMemo(() => (crux ? realImpactMap(remaining, crux, findingKey) : undefined), [crux, remaining]);
  // What happened since each fix (Google data fix impact), for the badge on fixed findings.
  const impactData = google.impact;
  const after = useMemo(() => (impactData ? impactMap(impactData, crux) : undefined), [impactData, crux]);
  const topFixes = useMemo(() => (traffic ? byTraffic(remaining, traffic, findingKey) : remaining).slice(0, 5), [remaining, traffic]);
  const topArea = useMemo(() => [...modules].sort((a, b) => a.score - b.score)[0], [modules]);
  // WCAG 2.2 A/AA status from the open findings (ticking a fix off updates it).
  const wcag = useMemo(() => wcagSummary(remaining, scan.wcag?.tested), [remaining, scan.wcag]);
  const wcagFail = wcag.levels.A.fail + wcag.levels.AA.fail;
  const wcagManual = wcag.levels.A.manual + wcag.levels.AA.manual;
  // Code security counts from the open findings (ticking a fix off updates them).
  const code = useMemo(() => codeCounts(remaining, scan.code), [remaining, scan.code]);
  const codeBad = code.flawed > 0 || code.secrets;

  // The sections this visitor can open, in sidebar order (also the order the ← / → keys step through). Tools past the
  // main five, the scan details and the areas are not in the sidebar: they open from "More tools", the Overview
  // cards and search, so they come last.
  const owner = canEdit; // the owner, or local development
  const star = useMemo(() => STAR.filter((g) => owner || !OWNER_ONLY.has(g.id)), [owner]);
  const tools = useMemo(() => toolsByNeed(remaining), [remaining]);
  // ★ Google rankings: the site's own details for the four tools, searches worth checking, and a search to run on arrival.
  const rankCtx = useMemo(() => toolContext(scan.id, scan), [scan]);
  const rankIdeas = useMemo(() => searchesToCheck(rankCtx, gsc?.queries), [rankCtx, gsc]);
  const [rankStart, setRankStart] = useState<{ query: string; n: number } | null>(null);
  // The sidebar lists the five tools with the most to fix for this scan, plus the pinned ones; "More tools" opens all.
  const mainTools = useMemo(() => {
    const rest = tools.filter((x) => !isRankTab(x.t.slug));
    return rest.filter((x, i) => i < MAIN_TOOLS || PINNED_TOOLS.includes(x.t.slug));
  }, [tools]);
  const order: View[] = useMemo(
    () => ["overview", "all", ...star.map((s) => s.id), ...mainTools.map((x) => x.t.slug), "tools", ...tools.filter((x) => !mainTools.includes(x) && !isRankTab(x.t.slug)).map((x) => x.t.slug), ...INSIGHTS.map((s) => s.id), ...modules.map((m) => m.key)],
    [modules, star, tools, mainTools]
  );

  // The open section lives in the address (?view=seo), so Back, refresh and shared links all land on it.
  // Older links opened a tool with ?view=tools&tool=<slug>.
  const legacyTool = params.get("view") === "tools" ? params.get("tool") : null;
  // The old ★ Code check page (?view=codecheck) is now part of the Code security area.
  const rawView = params.get("view") === "codecheck" ? "code" : params.get("view");
  const askedRaw = legacyTool && isTool(legacyTool) ? legacyTool : (rawView ?? "overview");
  // The four live-Google tools open inside ★ Google rankings, on their own tab.
  const asked = isRankTab(askedRaw) ? "rankings" : askedRaw;
  const rankTab: RankTab = isRankTab(askedRaw) ? askedRaw : isRankTab(params.get("rtab")) ? (params.get("rtab") as RankTab) : RANK_TABS[0];
  const view: View = order.includes(asked as View) ? (asked as View) : "overview";
  // On phones the chat widget is a sheet over the page: hold the page still behind it so only the chat scrolls.
  const chatSheet = chat && access === "owner" && view !== "assistant";
  useEffect(() => {
    if (!chatSheet || !window.matchMedia("(max-width: 640px)").matches) return;
    const root = document.documentElement;
    root.classList.add("asst-lock");
    return () => root.classList.remove("asst-lock");
  }, [chatSheet]);
  /* Beacon's proactive tip for this view (lib/beacon-tips.ts): the Ask button pulses and a preview chip shows it until
     the owner opens the chat or dismisses the chip. Seen views are remembered per report, so a new scan brings tips back. */
  const tip = useMemo(() => (access === "owner" ? beaconTip({ ...scan, findings: remaining }, view) : null), [access, scan, remaining, view]);
  const tipKey = view === "all" ? "overview" : String(view);
  const seenKey = `beacon-seen:${scan.id}`;
  const seenRaw = useBeaconSeen(() => readStored(seenKey) ?? "[]", null); // null until the browser has read it
  const seenTips = useMemo(() => {
    try {
      const v: unknown = seenRaw == null ? null : JSON.parse(seenRaw);
      return Array.isArray(v) ? (v as string[]) : seenRaw == null ? null : [];
    } catch {
      return [];
    }
  }, [seenRaw]);
  const markTipSeen = () => {
    if (seenTips && !seenTips.includes(tipKey)) markBeaconSeen(seenKey, JSON.stringify([...seenTips, tipKey]));
  };
  const tipFresh = !!tip && view !== "assistant" && !chat && !!seenTips && !seenTips.includes(tipKey);
  const openBeacon = (from: "fab" | "chip") => {
    if (!chat) track("beacon_open", { where: "dashboard", from, view: tipKey, had_tip: tipFresh });
    markTipSeen();
    setChat((c) => !c);
  };
  const setView = useCallback((v: View) => {
    const q = new URLSearchParams(window.location.search);
    q.delete("tool");
    if (isRankTab(v)) {
      q.set("rtab", v);
      v = "rankings";
    } else if (v !== "rankings") q.delete("rtab");
    if (v === "overview") q.delete("view");
    else q.set("view", v);
    const s = q.toString();
    window.history.pushState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
    window.scrollTo({ top: 0 });
  }, []);
  // From ★ Google data: open the finding's area and scroll to that exact finding, briefly highlighted.
  const openFinding = useCallback((f: Finding) => {
    setView(f.module);
    const key = findingKey(f);
    let tries = 0;
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`);
      if (!el) return void (++tries < 20 && window.setTimeout(find, 80));
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("fnd-flash");
      window.setTimeout(() => el.classList.remove("fnd-flash"), 2200);
    };
    window.setTimeout(find, 60);
  }, [setView]);
  const at = order.indexOf(view);
  const groupOf = (v: View) =>
    v === "overview" ? "Start" : v === "all" ? "Findings" : v in MODULE_NAMES ? "Areas" : INSIGHTS.some((s) => s.id === v) ? "From this scan" : STAR.some((s) => s.id === v) ? "Star features" : "Tools";

  // Undo from a toast runs later, so it must use the newest toggle (which knows the newest fixed set).
  const undoRef = useRef(toggle);
  useEffect(() => {
    undoRef.current = toggle;
  }, [toggle]);
  const onToggle = (key: string) => {
    if (!canEdit) return; // viewers cannot change a report
    const f = scan.findings.find((x) => findingKey(x) === key);
    if (f?.severity === "high" && !fixed.has(key) && high === 1) {
      setParty(true);
      window.setTimeout(() => setParty(false), 3600);
    }
    const marking = !fixed.has(key);
    toggle(key);
    if (f) toast(marking ? `Marked as fixed: ${f.title}` : `Reopened: ${f.title}`, marking ? { action: { label: "Undo", onClick: () => undoRef.current(key) } } : { tone: "info" });
  };

  useShortcuts({ openPalette: () => setPalette(true), openHelp: () => setHelp(true), views: order, setView: (v) => setView(v as View), toggleKey: onToggle, step: (d) => { const v = order[at + d]; if (v) setView(v); } });

  const cmds: Cmd[] = [
    { id: "v-overview", label: "Overview", group: "Go to", icon: "health", run: () => setView("overview") },
    { id: "v-all", label: "All findings", group: "Go to", icon: "seo", run: () => setView("all") },
    ...modules.map((m): Cmd => ({ id: "v-" + m.key, label: m.name, hint: m.unmeasured ? "—" : String(m.score), group: "Go to", icon: m.key, run: () => setView(m.key) })),
    ...[...star, ...INSIGHTS].map((s): Cmd => ({ id: "v-" + s.id, label: s.label, group: "Go to", run: () => setView(s.id) })),
    ...tools.map(({ t, n }): Cmd => ({ id: "v-" + t.slug, label: t.name, hint: n ? `${n} missing` : undefined, group: "Tools", run: () => setView(t.slug) })),
    { id: "a-print", label: "Print or save as PDF", group: "Actions", run: () => window.print() },
    { id: "a-help", label: "Keyboard shortcuts", group: "Actions", run: () => setHelp(true) },
    { id: "a-new", label: "Scan another site", group: "Actions", run: () => router.push("/") },
    ...remaining.slice(0, 40).map((f): Cmd => ({ id: "f-" + findingKey(f), label: f.title, hint: MODULE_NAMES[f.module], group: "Findings", icon: f.module, run: () => setView(f.module) })),
    ...wcag.rows.filter((r) => r.status === "fail").map((r): Cmd => ({ id: "w-" + r.id, label: `WCAG ${r.id} ${r.name}`, hint: `Level ${r.level} · failing`, group: "Findings", icon: "accessibility", run: () => setView("wcag") })),
    ...(scan.code?.libraries ?? []).map((l): Cmd => ({ id: "l-" + l.name, label: `${l.name} ${l.version}`, hint: l.vulnerable ? "Known flaws" : l.eol ? "No longer supported" : "Library found", group: "Findings", icon: "code", run: () => setView("code") })),
  ];
  const when = new Date(scan.scannedAt).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });
  const countOf = (k: ModuleKey) => remaining.filter((f) => f.module === k).length;
  const isArea = view in MODULE_NAMES;
  const inModule = isArea ? scan.findings.filter((f) => f.module === view) : [];
  const mod = isArea ? modules.find((m) => m.key === view)! : null;
  const section = SECTIONS.get(view) ?? null;
  const tool = isTool(view) ? TOOLS_BY_SLUG.get(view)! : null;
  // Breadcrumb above the main area: site › group › current view. A crumb's "href" is a view id, opened in place.
  const viewLabel =
    view === "overview" ? "Overview" : view === "all" ? "All findings" : view in MODULE_NAMES ? MODULE_NAMES[view as ModuleKey]
      : tool ? tool.name : INSIGHTS.find((s) => s.id === view)?.label ?? STAR.find((s) => s.id === view)?.label ?? "Report";
  const crumbGroup = groupOf(view);
  const crumbs: BreadcrumbItem[] = [
    { label: scan.host, href: view === "overview" ? undefined : "overview" },
    ...(crumbGroup === "Start" || crumbGroup === "Findings" ? [] : [{ label: crumbGroup }]),
    ...(view === "overview" ? [] : [{ label: viewLabel }]),
  ];
  const CrumbLink = ({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) => (
    <button type="button" className={className} onClick={() => setView(href as View)}>{children}</button>
  );
  const toolCtx = tool ? toolContext(scan.id, scan) : null;
  const needsPlan = (id: Extra) => PAID_ONLY.has(id) && access === "owner" && !!acct && !acct.paid;
  // The star features with a reason from this report each, in their fixed sidebar order.
  const pitches = star.map((g) => ({ g, p: pitchFor(g.id, { open: remaining, high, overall: potential, modules, saved: !!siteId, prev: !!prev, gscClicks: gsc ? gsc.totals.clicks : null, wcagFail, wcagManual, code }) }));
  const toolMissing = fixableCount(remaining);
  const topTool = tools[0]?.n ? tools[0].t : null;

  const [pdfBusy, setPdfBusy] = useState(false);
  // Paid owners: start the PDF as soon as the Export menu opens, so it is usually ready by the click.
  const paidOwner = access === "owner" && !!acct?.paid;
  useEffect(() => {
    if (modal !== "export" || !paidOwner) return;
    void supabaseBrowser()?.auth.getSession().then(({ data }) => preparePdf({ scanId: scan.id }, data.session?.access_token));
  }, [modal, paidOwner, scan.id]);
  // Paid owners get the server-rendered branded PDF; everyone else (and any failure) uses print-to-PDF.
  // Both include every issue: the print fallback opens the full report layout, not the section on screen.
  const pdf = async () => {
    if (access !== "owner" || !acct?.paid) {
      // The owner's own print can carry their Analytics and Ads sections (a short-lived pass from the server).
      const url = fullReportPrintUrl(scan.id, access === "owner" ? await google.printPass(scan.id) : undefined);
      if (!window.open(url, "_blank")) window.location.assign(url);
      return;
    }
    setPdfBusy(true);
    const t = (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token;
    await downloadPdf({ scanId: scan.id }, t, fullReportPrintUrl(scan.id));
    setPdfBusy(false);
  };

  const shareOut = (kind: "mail" | "wa") => {
    const msg = encodeURIComponent(`Website report for ${scan.host}: ${scan.overall}/100`);
    const href = encodeURIComponent(`${window.location.origin}${window.location.pathname}`);
    if (kind === "mail") window.location.href = `mailto:?subject=${msg}&body=${href}`;
    else window.open(`https://wa.me/?text=${msg}%20${href}`, "_blank", "noopener,noreferrer");
  };
  const go = (v: View) => () => {
    setModal(null);
    setView(v);
  };
  const nativeShare = () => void navigator.share?.({ title: `Website report for ${scan.host}`, text: `${scan.host} scores ${scan.overall}/100`, url: reportUrl }).catch(() => {});

  const navBtn = (v: View, icon: IconKey | React.ReactNode, label: string, badge?: React.ReactNode, cls?: string) => (
    <button key={v} type="button" className={cls} aria-current={view === v} onClick={() => setView(v)}>
      <span className="nv">{typeof icon === "string" ? <AreaIcon k={icon as IconKey} /> : icon}{label}</span>
      {badge}
    </button>
  );

  /* A sidebar group: a small heading over its items, always open. On phones the groups flatten into the bottom bar
     (see .nav-grp in globals.css). The `current` flag is kept so callers read the same. */
  const navGroup = (id: NavGroup, title: React.ReactNode, items: React.ReactNode, _current: boolean, cls = "") => (
    <div key={id} className={`nav-grp nav-grp-${id} ${cls}`.trim()}>
      <p className="nav-gh" id={`nav-${id}-h`}><span>{title}</span></p>
      <div className="nav-items" role="group" aria-labelledby={`nav-${id}-h`}>{items}</div>
    </div>
  );
  const statsOf = (id: Extra) => sectionStats(id, scan, prev, points.length);
  /* A detail page's banner (Speed & vitals, Pages crawled, Images, Domain & tech, Changes): animated, in the page's
     own colour, with this scan's key numbers as chips and an orbit of related icons. */
  const hero = (s: Section) => {
    const art = INSIGHT_ART[s.id] ?? { color: "#6a30bd", ring: ["check", "list", "search", "performance"] as IconKey[] };
    const stats = statsOf(s.id);
    return (
      <section className={`dash-hero sec-hero bn bn-tool bn-star bn-ins`} aria-label={s.label} style={{ ["--tc" as string]: art.color }}>
        <BannerFx />
        <span className="sec-ico bn-tool-ic"><AreaIcon k={s.icon} size={30} /></span>
        <div className="dash-hero-txt">
          <p className="dash-eyebrow">{groupOf(s.id)}{needsPlan(s.id) && <span className="plan-badge">Paid plans</span>}</p>
          <h1>{s.label}</h1>
          <p>{s.text}</p>
          {stats.length > 0 && (
            <ul className="bn-chips bn-stats" aria-label="Key numbers">
              {stats.map((st) => (
                <li key={st.label} className={st.tone === "bad" ? "bn-chip-hot" : st.tone === "good" ? "bn-chip-ok" : undefined}>
                  <b>{st.value}</b> {st.label}
                </li>
              ))}
            </ul>
          )}
          <div className="bn-star-row">
            <button type="button" className="bn-cta" onClick={() => goBody(false)}>See the details <span aria-hidden="true">↓</span></button>
            <WhyItMatters title={`Why ${s.label} matters`} text={WHY[s.id]} icon={s.icon} color={art.color} facts={stats} action={{ label: "See the details", onClick: () => goBody(false) }} />
          </div>
        </div>
        <span className="bn-star-art" aria-hidden="true" style={{ ["--n" as string]: art.ring.length }}>
          <span className="bn-star-core"><AreaIcon k={s.icon} size={34} /></span>
          {art.ring.map((k, i) => <span key={k} className="bn-orbit-dot" style={{ ["--k" as string]: i }}><span><AreaIcon k={k} size={16} /></span></span>)}
        </span>
      </section>
    );
  };
  /* A star feature's banner: its own colour, drifting light, live chips about this site, an orbit of related
     icons and one button that takes you to the feature below. */
  const starChips = (id: Extra): { text: React.ReactNode; tone?: "hot" | "ok" }[] => {
    const open = remaining.length;
    switch (id) {
      case "assistant": return [{ text: <><b>{open}</b> open finding{open === 1 ? "" : "s"} to ask about</>, tone: open ? "hot" : "ok" }, { text: "Knows this report" }, { text: "Fix guides and blog built in" }];
      case "wcag": return [{ text: <><b>{wcagFail || "✓"}</b> {wcagFail ? (wcagFail === 1 ? "criterion failing" : "criteria failing") : "No failures found"}</>, tone: wcagFail ? "hot" : "ok" }, { text: <><b>{wcagManual}</b> to check by hand</> }, { text: <><b>{wcag.levels.A.pass + wcag.levels.AA.pass}</b> with no issues found</>, tone: "ok" }];
      case "monitor": return [siteId ? { text: <><b>✓</b> Saved to your account</>, tone: "ok" } : { text: "Not saved yet", tone: "hot" }, { text: "Scheduled rescans" }, { text: "Uptime checks and email alerts" }];
      case "google": return [{ text: "Search Console" }, { text: "Analytics" }, { text: "Google Ads" }];
      case "rankings": return [{ text: "Top 30 positions" }, { text: "Keywords and blog ideas" }, { text: "Title, snippet and index checks" }];
      case "ai": return [{ text: "Checks ChatGPT answers" }, { text: "Mentions and citations" }, siteId ? { text: <><b>✓</b> Ready for {scan.host}</>, tone: "ok" } : { text: "Save the site first", tone: "hot" }];
      case "compare": return [{ text: <>You score <b>{scan.overall}</b></>, tone: scan.overall >= 80 ? "ok" : "hot" }, { text: "Up to 3 competitors" }, { text: "Area by area" }];
      case "share": return [{ text: "Your logo and colours" }, { text: "Share by link" }, { text: canEmail ? "Or email it to your client" : "PDF and print ready" }];
      default: return [];
    }
  };
  /** Scrolls to the content under the banner; star features also focus their first control. */
  const goBody = (focus = true) => {
    const el = document.getElementById("star-body");
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if (focus) el.querySelector<HTMLElement>("input, textarea, select, button")?.focus({ preventScroll: true });
  };
  const starBanner = (s: Section) => {
    const art = STAR_ART[s.id]!;
    return (
      <section className={`dash-hero sec-hero bn bn-tool bn-star bn-star-${s.id}`} aria-label={s.label} style={{ ["--tc" as string]: art.color }}>
        <BannerFx />
        <span className="sec-ico bn-tool-ic"><AreaIcon k={s.icon} size={30} /></span>
        <div className="dash-hero-txt">
          <p className="dash-eyebrow"><span className="bn-spark" aria-hidden="true">✦</span> Star feature{needsPlan(s.id) && <span className="plan-badge">Paid plans</span>}</p>
          <h1>{s.label}</h1>
          <p>{s.text}</p>
          <ul className="bn-chips" aria-label="At a glance">
            {starChips(s.id).map((c, i) => <li key={i} className={c.tone ? `bn-chip-${c.tone}` : undefined}>{c.text}</li>)}
          </ul>
          <div className="bn-star-row">
            <button type="button" className="bn-cta" onClick={() => goBody()}>{art.cta} <span aria-hidden="true">↓</span></button>
            <WhyItMatters title={`Why ${s.label} matters`} text={WHY[s.id]} icon={s.icon} color={art.color} action={{ label: art.cta, onClick: () => goBody() }} />
          </div>
        </div>
        <span className="bn-star-art" aria-hidden="true" style={{ ["--n" as string]: art.ring.length }}>
          <span className="bn-star-core"><AreaIcon k={s.icon} size={34} /></span>
          {art.ring.map((k, i) => <span key={k} className="bn-orbit-dot" style={{ ["--k" as string]: i }}><span><AreaIcon k={k} size={16} /></span></span>)}
        </span>
      </section>
    );
  };
  const empty = (text: string) => <p className="panel sec-empty">{text}</p>;
  const signInNote = (
    <p className="panel sec-empty">
      Only the report&rsquo;s owner can use this. <SignInLink className="fnd-link" next={`/dashboard/${scan.id}`} stay>Sign in as the owner</SignInLink>
    </p>
  );

  let body: React.ReactNode;
  if (view === "all") {
    body = (
      <>
        <section className="dash-hero" aria-label="All findings">
          <div className="dash-hero-txt">
            <p className="dash-eyebrow">Everything we found</p>
            <h1>All findings</h1>
            <p>Search, filter by priority and tick things off as you fix them.</p>
          </div>
        </section>
        <FindingsExplorer findings={scan.findings} fixed={fixed} onToggleFixed={canEdit ? onToggle : undefined} gains={gains} traffic={traffic} visits={visits} spend={spend} real={real} after={after} />
      </>
    );
  } else if (view === "overview") {
    body = (
      <>
        <section className="dash-hero bn bn-score" aria-label="Overall score" ref={watchHero}>
          <BannerFx />
          <div className="bn-ring">
            <CountRing score={potential} size={132} stroke={13} enabled={intro} flap />
          </div>
          <div className="dash-hero-txt">
            <p className="dash-eyebrow"><span className="bn-spark" aria-hidden="true">✦</span>Website Intelligence Score</p>
            <h1>{VERDICT(potential)}</h1>
            <p aria-live="polite">
              {scan.findings.length === 0
                ? "No issues found. Nice work."
                : remaining.length === 0
                  ? "Every finding is marked as fixed. Rescan to confirm."
                  : `${remaining.length} open finding${remaining.length === 1 ? "" : "s"}${high ? `, ${high} high priority` : ""}. Start at the top: the list is ordered by importance.`}
            </p>
            {remaining.length > 0 && (
              <p className="dash-story">
                {high > 0 ? (
                  <>Fix the {high} important item{high === 1 ? "" : "s"} first: <b>+{highGain} points</b>. </>
                ) : (
                  <>No urgent problems. </>
                )}
                Weakest area: <button type="button" className="fnd-link" onClick={() => setView(topArea.key)}>{topArea.name}</button> ({topArea.score}).
              </p>
            )}
            {scan.findings.length > 0 && (
              <div className="dash-progress">
                <div className="dp-bar" role="progressbar" aria-label="Findings marked as fixed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <span>
                  {fixedCount} of {scan.findings.length} fixed
                  {gain > 0 && <b className="dp-gain"> · +{gain} points</b>}
                </span>
              </div>
            )}
            <ul className="bn-chips" aria-label="This scan">
              <li><b>{modules.length - gaps.unmeasured.length}</b> areas scored</li>
              <li><b>{scan.crawl?.pages ?? 1}</b> {(scan.crawl?.pages ?? 1) === 1 ? "page" : "pages"} crawled</li>
              <li><b>{TOOL_LIST.length}</b> tools ready</li>
              <li className={`bn-chip-btn ${wcagFail ? "bn-chip-hot" : "bn-chip-ok"}`}>
                <button type="button" onClick={() => setView("wcag")}>{wcagFail ? <><b>{wcagFail}</b> WCAG 2.2 AA failing</> : <><b>✓</b> No WCAG failures</>} <span aria-hidden="true">→</span></button>
              </li>
              {code.known && (
                <li className={`bn-chip-btn ${codeBad ? "bn-chip-hot" : "bn-chip-ok"}`}>
                  <button type="button" onClick={() => setView("code")}>{code.secrets ? <><b>!</b> Secret key in your code</> : code.flawed ? <><b>{code.flawed}</b> old {code.flawed === 1 ? "library" : "libraries"} with flaws</> : <><b>✓</b> No known code flaws</>} <span aria-hidden="true">→</span></button>
                </li>
              )}
              {access === "owner" && (
                <li className="bn-chip-g">
                  <button type="button" onClick={() => { setGTab("overview"); setView("google"); }}>
                    <b>{googleTotal}</b> Google integrations{googleLinked > 0 && <span> · {googleLinked} connected</span>}
                  </button>
                </li>
              )}
            </ul>
          </div>
        </section>

        {scan.skipped?.length ? <SkippedNotice id={scan.id} skipped={scan.skipped} /> : null}

        <ul className="dash-cards dash-cards-13 dc2" aria-label="Scores by area and details from this scan">
          {modules.map((m, i) => {
            const t = m.unmeasured ? "none" : tone(m.score);
            const open = countOf(m.key);
            const partial = gaps.partial.includes(m.key);
            return (
              <li key={m.key} style={{ ["--i" as string]: i }}>
                <button type="button" className={`dc-${t} dca-${m.key}`} onClick={() => setView(m.key)}>
                  <span className="dc-head">
                    <span className="dc-ico" aria-hidden="true"><AreaIcon k={m.key} size={18} /></span>
                    <span className="dc-title">
                      <span className="dc-name">{m.name}</span>
                      <span className="dc-tone">{m.unmeasured ? "Not measured" : t === "good" ? "Good" : t === "warn" ? "Needs work" : "Fix first"}{partial && <span className="dc-part"> · partly checked</span>}</span>
                    </span>
                    {m.unmeasured ? <span className="dc-nm" role="img" aria-label="Not measured in this scan">—</span> : <CountRing score={m.score} size={52} stroke={6} delay={700 + i * 150} enabled={intro} />}
                  </span>
                  <Heat list={remaining.filter((f) => f.module === m.key)} />
                  <span className="dc-foot">
                    <span className="dc-n">{open === 0 ? "No open issues" : `${open} open issue${open === 1 ? "" : "s"}`}{m.key === "accessibility" && wcagFail > 0 && <b className="dc-wcag"> · {wcagFail} WCAG failing</b>}{m.key === "code" && code.known && <> · {code.files} files read</>}</span>
                    <span className="dc-go" aria-hidden="true">→</span>
                  </span>
                </button>
              </li>
            );
          })}
          {INSIGHTS.map((s, i) => {
            const [main, sub] = statsOf(s.id);
            const t = main?.tone === "good" ? "good" : main?.tone === "ok" ? "warn" : main?.tone === "bad" ? "bad" : "none";
            return (
              <li key={s.id} className="dc-ins-li" style={{ ["--i" as string]: modules.length + i }}>
                <button type="button" className={`dc-ins dc-${t} dca-${s.id}`} onClick={() => setView(s.id)}>
                  <span className="dc-head">
                    <span className="dc-ico" aria-hidden="true"><AreaIcon k={s.icon} size={18} /></span>
                    <span className="dc-title"><span className="dc-name">{s.label}</span></span>
                  </span>
                  <span className="dc-big">
                    {main ? <b>{main.value}</b> : <b className="dc-dash" aria-hidden="true">—</b>}
                    <span className="dc-n">{main ? main.label : "Not measured in this scan"}</span>
                  </span>
                  <span className="dc-foot">
                    {sub ? <span className={`dc-sub${sub.tone ? ` st-${sub.tone}` : ""}`}>{sub.value} {sub.label}</span> : <span />}
                    <span className="dc-go" aria-hidden="true">→</span>
                  </span>
                </button>
              </li>
            );
          })}
          <li className="dc-ins-li" style={{ ["--i" as string]: modules.length + INSIGHTS.length }}>
            <button type="button" className={`dc-ins dc-${wcagFail ? "bad" : "good"} dca-wcag`} onClick={() => setView("wcag")}>
              <span className="dc-head">
                <span className="dc-ico" aria-hidden="true"><AreaIcon k="accessibility" size={18} /></span>
                <span className="dc-title"><span className="dc-name">WCAG 2.2</span></span>
              </span>
              <WcagCardBody s={wcag} />
              <span className="dc-foot">
                <span className="dc-sub">{wcagManual} by hand</span>
                <span className="dc-go" aria-hidden="true">→</span>
              </span>
            </button>
          </li>
        </ul>

        {remaining.length > 0 && (
          <Findings findings={topFixes} title={traffic ? "Top fixes · by Google traffic" : "Top fixes"} fixed={fixed} onToggleFixed={canEdit ? onToggle : undefined} gains={gains} traffic={traffic} visits={visits} spend={spend} real={real} after={after} />
        )}
        {google.ai?.insights.length ? <AiOverviewCard ai={google.ai} onOpen={() => { setGAi("ga4"); setView("google"); }} /> : null}
        <QuickWins findings={remaining} gains={gains} onOpen={(f) => setView(f.module)} />
        {remaining.length > 5 && (
          <p className="dash-more">
            Showing the 5 most important of {remaining.length} open findings. Choose an area on the left, or{" "}
            <button type="button" className="fnd-link" onClick={() => setView("all")}>
              see all findings
            </button>
            .
          </p>
        )}

        <WhereYouRank host={scan.host} ideas={rankIdeas} gsc={!!gsc} onCheck={(q) => { setRankStart({ query: q, n: Date.now() }); setView("google-rank-checker"); }} onOpen={setView} />

        {pitches.length > 0 && (
          <section className="star-strip" aria-labelledby="star-h">
            <div className="bn bn-more">
              <BannerFx />
              <div className="bn-more-txt">
                <p className="bn-kicker"><span aria-hidden="true">★</span> Star features</p>
                <h2 id="star-h">Do more with this report</h2>
                <p>Keep watch over {scan.host}, see what ChatGPT says about it, line it up against rivals and send it to clients.</p>
              </div>
              <span className="bn-orbit" aria-hidden="true">
                <span className="bn-orbit-core">★</span>
                {pitches.map(({ g }, i) => (
                  <span key={g.id} className="bn-orbit-dot" style={{ ["--k" as string]: i, ["--n" as string]: pitches.length }}>
                    <span><AreaIcon k={g.icon} size={16} /></span>
                  </span>
                ))}
              </span>
            </div>
            <ul className="sx-grid">
              {pitches.map(({ g, p }, i) => {
                const art = STAR_ART[g.id];
                return (
                  <li key={g.id} className={g.id === "wcag" ? "sx-li-wcag" : undefined} style={{ ["--i" as string]: i }}>
                    <button type="button" className={`sx${g.id === "wcag" ? " sx-wcag" : ""}`} style={art ? { ["--xc" as string]: art.color } : undefined} onClick={() => setView(g.id)}>
                      <span className="sx-art" aria-hidden="true">
                        <OrbitArt icon={g.icon} ring={art?.ring ?? ["check", "search", "list", "link"]} />
                      </span>
                      <span className="sx-body">
                        <span className="sx-top">
                          <span className="sx-name">{g.label}</span>
                          <span className="sx-tags">
                            <span className={`sx-tag${needsPlan(g.id) ? " sx-paid" : ""}`}>{needsPlan(g.id) ? "Paid plans" : art?.tag ?? "Star"}</span>
                          </span>
                        </span>
                        {g.id === "wcag" ? <WcagStarArt s={wcag} /> : <b className="sx-hook">{p.hook}</b>}
                        <span className="sx-text">{p.text}</span>
                        <span className="sx-cta">{p.cta}<span className="sx-arrow" aria-hidden="true">→</span></span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {owner && me && <McpCard host={scan.host} index={pitches.length} />}
            </ul>
          </section>
        )}

        <ToolsBanner host={scan.host} missing={toolMissing} top={topTool} onOpen={setView} />
        <HowScores />
      </>
    );
  } else if (mod) {
    const area = mod.key;
    body = (
      <>
        {(() => {
          const open = countOf(area);
          const high = remaining.filter((f) => f.module === area && f.severity === "high").length;
          const done = inModule.length - open;
          const color = AREA_COLOR[area];
          // Code security always has a page body (what we read and the checks), even with nothing to fix.
          const cta = inModule.length ? "See the fixes" : area === "code" ? "See what we checked" : null;
          const facts = [
            mod.unmeasured
              ? { value: "—", label: "not measured this scan", tone: "ok" as const }
              : { value: String(mod.score), label: "score out of 100", tone: (mod.score >= 80 ? "good" : mod.score >= 50 ? "ok" : "bad") as "good" | "ok" | "bad" },
            { value: String(open), label: open === 1 ? "open issue" : "open issues", tone: (open ? "bad" : "good") as "good" | "bad" },
            ...(high ? [{ value: String(high), label: "high priority", tone: "bad" as const }] : []),
          ];
          return (
            <section className={`dash-hero sec-hero bn bn-tool bn-star bn-area`} aria-label={`${mod.name} score`} style={{ ["--tc" as string]: color }}>
              <BannerFx />
              <span className="bn-ring">{mod.unmeasured ? <span className="bn-nm" role="img" aria-label="Not measured in this scan">—</span> : <CountRing score={mod.score} size={104} stroke={11} enabled={intro} />}</span>
              <div className="dash-hero-txt">
                <p className="dash-eyebrow"><AreaIcon k={area} size={14} /> {MODULE_NAMES[area]}</p>
                <h1>{mod.unmeasured ? "Not measured this time" : mod.score >= 80 ? "Looking good" : mod.score >= 50 ? "Needs work" : "Needs attention"}</h1>
                <p>{BLURB[area]}</p>
                <ul className="bn-chips" aria-label="At a glance">
                  {mod.unmeasured && inModule.length === 0 ? (
                    <li>A check did not finish. Use Try again on the Overview.</li>
                  ) : inModule.length === 0 ? (
                    <li className="bn-chip-ok"><b>✓</b> No issues found</li>
                  ) : (
                    <>
                      <li className={open ? "bn-chip-hot" : "bn-chip-ok"}><b>{open}</b> {open === 1 ? "issue" : "issues"} to look at</li>
                      {high > 0 && <li className="bn-chip-hot"><b>{high}</b> high priority</li>}
                      {done > 0 && <li className="bn-chip-ok"><b>{done}</b> marked fixed</li>}
                      <li><b>{inModule.length}</b> found in total</li>
                    </>
                  )}
                  {area === "accessibility" && (
                    <li className={`bn-chip-btn ${wcagFail ? "bn-chip-hot" : "bn-chip-ok"}`}>
                      <button type="button" onClick={() => setView("wcag")}><b>{wcagFail || "✓"}</b> {wcagFail ? `WCAG 2.2 criteri${wcagFail === 1 ? "on" : "a"} failing` : "No WCAG failures found"} <span aria-hidden="true">→</span></button>
                    </li>
                  )}
                </ul>
                <div className="bn-star-row">
                  {cta && <button type="button" className="bn-cta" onClick={() => goBody(false)}>{cta} <span aria-hidden="true">↓</span></button>}
                  <WhyItMatters title={`Why ${MODULE_NAMES[area]} matters`} text={WHY[area]} icon={area} color={color} facts={facts} action={cta ? { label: cta, onClick: () => goBody(false) } : undefined} />
                </div>
              </div>
            </section>
          );
        })()}
        {area === "accessibility" && <WcagStrip s={wcag} onOpen={() => setView("wcag")} />}
        {area === "code" ? (
          <div id="star-body" className="star-body">
            <CodeAbout code={scan.code} findings={remaining} />
            <CodeRead code={scan.code} />
            {inModule.length > 0 ? (
              <Findings findings={inModule} title="What to fix" fixed={fixed} onToggleFixed={canEdit ? onToggle : undefined} gains={gains} traffic={traffic} visits={visits} spend={spend} real={real} after={after} grouped />
            ) : scan.code ? (
              <p className="panel-note">Nothing in the files we read gives too much away: no libraries with known flaws in our list, no leaked keys and no public source maps.</p>
            ) : null}
          </div>
        ) : inModule.length > 0 && <div id="star-body" className="star-body"><Findings findings={inModule} fixed={fixed} onToggleFixed={canEdit ? onToggle : undefined} gains={gains} traffic={traffic} visits={visits} spend={spend} real={real} after={after} grouped /></div>}
      </>
    );
  } else if (tool && toolCtx) {
    body = (
      <>
        <section className={`dash-hero sec-hero bn bn-tool ${TONE[tool.category]}`} aria-label={tool.name}>
          <BannerFx />
          <span className="sec-ico bn-tool-ic"><ToolIcon slug={tool.slug} size={30} /></span>
          <div className="dash-hero-txt">
            <p className="dash-eyebrow">Tools · {tool.category}{tool.paid && <span className="plan-badge">Paid plans</span>}</p>
            <h1>{tool.name}</h1>
            <p>{tool.lead}</p>
            <ul className="bn-chips" aria-label="About this tool">
              {(() => {
                const n = tools.find((x) => x.t.slug === tool.slug)?.n ?? 0;
                return <li className={n ? "bn-chip-hot" : "bn-chip-ok"}><b>{n || "✓"}</b> {n ? `missing item${n === 1 ? "" : "s"} to fix` : "nothing missing"}</li>;
              })()}
              <li>{tool.kind === "checker" ? "Checks the live site" : "Runs in your browser"}</li>
              <li>Pre-filled for {scan.host}</li>
            </ul>
          </div>
        </section>
        <DashTool slug={tool.slug} ctx={toolCtx} findings={remaining} />
      </>
    );
  } else if (section) {
    const s = section;
    let content: React.ReactNode = null;
    if (s.id === "speed") content = scan.vitals ? <VitalsPanel vitals={scan.vitals} /> : empty("Speed wasn't measured in this scan. Rescan to try again.");
    else if (s.id === "pages")
      // The crawl table needs at least two pages; a one-page crawl found no other pages to visit.
      content = (
        <>
          <CrawlWhyPanel crawl={scan.crawl} noSitemap={scan.findings.some((f) => f.id === "no-sitemap")} onTool={setView} />
          {(scan.crawl?.list.length ?? 0) >= 2 && <CrawlPanel crawl={scan.crawl} />}
        </>
      );
    else if (s.id === "images") content = scan.images ? <ImagesPanel images={scan.images} weight={scan.vitals?.weight} /> : empty("No images were checked in this scan.");
    else if (s.id === "tech")
      content = !scan.domain && !scan.tech ? empty("Domain and technology details weren't available for this scan. Rescan to try again.") : (
        <div className="panel-grid">
          <DomainPanel domain={scan.domain} links={scan.links} at={scan.scannedAt} />
          <TechPanel tech={scan.tech} />
        </div>
      );
    else if (s.id === "changes")
      content = (
        <>
          <ComparePanel scan={scan} prev={prev} trend={trend} synced={synced} points={points} snaps={snaps} />
          {scan.change ? <ChangePanel scan={scan} shots={shots} /> : empty("This is the first scan we have of this site, so there is nothing to compare the homepage with yet. Rescan later to see what changed.")}
        </>
      );
    else if (s.id === "tools") content = <DashToolGrid findings={remaining} onOpen={setView} />;
    else if (s.id === "wcag") content = <WcagPanel findings={remaining} wcag={scan.wcag} onFinding={openFinding} />;
    else if (s.id === "rankings") content = <Rankings ctx={rankCtx} tab={rankTab} onTab={(t) => setView(t)} start={rankTab === "google-rank-checker" ? rankStart : null} suggest={rankIdeas} />;
    else if (!owner) content = signInNote;
    else if (s.id === "assistant") content = access === "owner" ? <Assistant key={scan.id} scan={scan} paid={!!acct?.paid} tip={beaconTip({ ...scan, findings: remaining }, "overview")} /> : empty("The assistant needs accounts, which aren't switched on here.");
    else if (s.id === "google")
      content = access === "owner" ? (
        <GoogleData g={google} scan={scan} siteId={siteId} findings={remaining} onSave={() => setView("monitor")} onOpenFinding={openFinding} tab={gTab} onTab={setGTab} ai={gAi} onAi={setGAi} />
      ) : empty("Google data needs accounts, which aren't switched on here.");
    else if (s.id === "monitor") content = access === "local" ? empty("Saving sites needs accounts, which aren't switched on here.") : <SaveSite scanId={scan.id} host={scan.host} />;
    else if (s.id === "ai")
      // The whole AI visibility tool, right here (the same tool as /account/visibility/<site>).
      content = siteId ? (
        <>
          {needsPlan("ai") && <p className="panel-note">AI visibility checks come with the Professional and Business plans. <Link className="fnd-link" href={AGENCY_UPSELL}>Talk to us about a plan</Link></p>}
          <Visibility siteId={siteId} embedded />
        </>
      ) : (
        <div className="panel sec-cta">
          <p>AI visibility runs on saved sites. Save {scan.host} first, then come back here.</p>
          <button type="button" className="dash-btn primary" onClick={() => setView("monitor")}>Save this site</button>
          {needsPlan("ai") && <p className="panel-note">AI visibility checks come with the Professional and Business plans. <Link className="fnd-link" href={AGENCY_UPSELL}>Talk to us about a plan</Link></p>}
        </div>
      );
    else if (s.id === "compare")
      content = (
        access === "owner" ? <CompareButton scanId={scan.id} host={scan.host} paid={!!acct?.paid} overall={scan.overall} modules={modules} /> : empty("Comparisons need accounts, which aren't switched on here.")
      );
    else if (s.id === "share") content = <BrandShare scanId={scan.id} host={scan.host} score={scan.overall} canEmail={!!canEmail} owner={access === "owner"} />;
    body = (
      <>
        {s.id === "tools" ? <ToolsBanner host={scan.host} missing={toolMissing} top={topTool} onOpen={setView} heading="h1" /> : STAR_ART[s.id] ? starBanner(s) : hero(s)}
        {s.id === "tools" ? content : (
          <div id="star-body" className="star-body" data-star={s.id} style={STAR_ART[s.id] ? ({ "--tc": STAR_ART[s.id]!.color } as React.CSSProperties) : undefined}>{content}</div>
        )}
      </>
    );
  }

  return (
    <div className={`dash${intro ? " intro" : ""}`}>
      <CommandPalette open={palette} onClose={() => setPalette(false)} cmds={cmds} />
      <ShortcutHelp open={help} onClose={() => setHelp(false)} />
      <ActionModal
        open={modal === "share"}
        onClose={() => setModal(null)}
        variant="rich"
        icon="share"
        title="Share this report"
        sub={`Anyone with the link sees the ${scan.host} report${canEdit ? " (view only: they can't tick findings or rescan)" : ""}.`}
        top={
          <div className="am-link am-link-rich">
            <span className="am-link-ico" aria-hidden="true"><AreaIcon k="link" size={16} /></span>
            <input readOnly value={reportUrl} aria-label="Report link" onFocus={(e) => e.currentTarget.select()} />
            <CopyButton value={reportUrl} label="Copy link" onCopy={(_, ok) => ok && toast("Report link copied")} />
          </div>
        }
      >
        {canShare && (
          <ArtCard
            kind="device"
            icon="device"
            tag="Any app"
            title="Share from this device"
            text="Messages, Slack, AirDrop or any app on your phone or computer."
            cta="Open share sheet"
            onClick={nativeShare}
            art={
              <span className="xs-phone">
                <i className="xs-notch" />
                <i className="xs-sheet"><i /><i /><i /><i /></i>
              </span>
            }
          />
        )}
        <ArtCard
          kind="mail"
          icon="mail"
          tag="Email"
          title="Email"
          text="Opens your email app with the link and score filled in."
          cta="Write email"
          onClick={() => shareOut("mail")}
          art={
            <span className="xs-env">
              <i className="xs-letter"><b>{potential}</b><i className="xp-ln" /><i className="xp-ln xp-s" /></i>
              <i className="xs-flap" />
              <i className="xs-front" />
            </span>
          }
        />
        <ArtCard
          kind="wa"
          icon="chat"
          tag="Chat"
          title="WhatsApp"
          text="Send the link and score in a WhatsApp chat."
          cta="Open WhatsApp"
          onClick={() => shareOut("wa")}
          art={
            <span className="xs-chat">
              <i className="xs-bub xs-in">Can you check our site?</i>
              <i className="xs-bub xs-out">{scan.host} · {potential}/100 ✓✓</i>
            </span>
          }
        />
        {owner && (
          <ArtCard
            kind="brand"
            icon="share"
            tag="For clients"
            badge={needsPlan("share") ? "Paid plans" : undefined}
            title="Branded report for a client"
            text="Your logo and colours, by link or straight to their inbox."
            cta="Brand your report"
            onClick={go("share")}
            art={
              <span className="xs-brand">
                <i className="xs-logo" />
                <i className="xp-ln" />
                <i className="xp-ln xp-s" />
                <i className="xs-swatch"><i /><i /><i /></i>
              </span>
            }
          />
        )}
      </ActionModal>
      <ActionModal
        open={modal === "export"}
        onClose={() => setModal(null)}
        variant="rich"
        icon="download"
        title="Export this report"
        sub="Take the findings with you, or hand them to whoever does the fixing."
        top={
          <div className="ex-strip">
            <span className="ex-chip"><b>{scan.host}</b></span>
            <span className="ex-chip"><b>{potential}</b>/100 score</span>
            <span className="ex-chip"><b>{scan.findings.length}</b> issues</span>
            <span className="ex-chip"><b>{remaining.length}</b> open</span>
          </div>
        }
      >
        <ExportTiles
          scan={scan}
          findings={scan.findings}
          fixed={fixed}
          pdfBusy={pdfBusy}
          pdfLabel={pdfBusy ? "Preparing PDF…" : access === "owner" && acct?.paid ? "Download PDF" : "Save as PDF"}
          pdfText={access === "owner" && acct?.paid ? "A branded PDF of the whole report, made on our servers." : "The full report with every issue. Your browser's print window opens; choose Save as PDF."}
          onPdf={() => {
            setModal(null);
            void pdf();
          }}
        />
      </ActionModal>
      <ActionModal open={modal === "more"} onClose={() => setModal(null)} variant="rich3" icon="dots" title="More you can do" sub="Tools that build on this report, and shortcuts for moving around it.">
        {pitches.map(({ g, p }) => {
          const art = STAR_ART[g.id];
          return (
            <ArtCard
              key={g.id}
              kind="orbit"
              icon={g.icon}
              tag={art?.tag ?? "Star"}
              badge={needsPlan(g.id) ? "Paid plans" : undefined}
              title={g.label}
              text={p.hook}
              cta={art?.cta ?? "Open"}
              color={art?.color}
              onClick={go(g.id)}
              art={<OrbitArt icon={g.icon} ring={art?.ring ?? ["check", "search", "list", "link"]} />}
            />
          );
        })}
        <ArtCard
          kind="search"
          icon="search"
          tag="Ctrl K"
          title="Search the report"
          text="Jump to any area, finding or action."
          cta="Search"
          onClick={() => { setModal(null); setPalette(true); }}
          art={
            <span className="xm-search">
              <AreaIcon k="search" size={12} />
              <i className="xm-q">security<span className="xp-caret" /></i>
              <kbd>Ctrl K</kbd>
            </span>
          }
        />
        <ArtCard
          kind="keys"
          icon="keyboard"
          tag="Shortcuts"
          title="Keyboard shortcuts"
          text="Move through findings and tick them off without the mouse."
          cta="See shortcuts"
          onClick={() => { setModal(null); setHelp(true); }}
          art={
            <span className="xm-keys">
              <kbd>J</kbd><kbd>K</kbd><kbd>X</kbd><kbd>?</kbd>
            </span>
          }
        />
      </ActionModal>
      <ActionModal open={modal === "actions"} onClose={() => setModal(null)} icon="dots" title="Report actions" sub={scan.host} className="amodal-acts">
        <Tile icon="search" title="Search the report" text="Jump to any area, finding or action." onClick={() => { setModal(null); setPalette(true); }} />
        <Tile icon="share" title="Share" text="Send a view-only link or a branded report." onClick={() => { setModal(null); openShare(); }} />
        <Tile icon="download" title={pdfBusy ? "Preparing PDF…" : "Export"} text="PDF, CSV and other copies of this report." onClick={() => setModal("export")} busy={pdfBusy} />
        <Tile icon="dots" title="More you can do" text="Tools that build on this report, and shortcuts." onClick={() => setModal("more")} />
        <Tile icon="overview" title="Scan another site" text="Start a fresh scan from the home page." href="/" tone="accent" />
      </ActionModal>
      {pdfBusy && (
        <div className="pdf-busy" role="status">
          <LoaderBlock variant="bar" size="lg" py={0} text="Preparing your PDF…" />
        </div>
      )}
      <PrintCover scan={scan} overall={potential} modules={modules} preparedFor={ownerName} />
      {party && <Confetti />}
      {access === "owner" && acct && acct.accountType === null && <AgencyModal onAnswered={setAcct} />}
      <div className={`dash-pin${pinned && view === "overview" ? " on" : ""}`} aria-hidden={!pinned}>
        <b className={`t-${tone(potential)}`}>{potential}</b>
        <span>{scan.host} · {VERDICT(potential)}</span>
        <span className="dash-pin-n">{remaining.length} open · {fixedCount} fixed</span>
      </div>
      <header className="dash-top">
        <Link href="/" className="dash-logo" aria-label="Pagelyt home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Pagelyt" width={140} height={30} />
        </Link>
        <div className="dash-site">
          {ownerName ? (
            <>
              <strong className="dash-hi">Hi, {firstName(ownerName)}</strong>
              <span>{scan.host} · Scanned {when} UTC</span>
            </>
          ) : (
            <>
              <strong>{scan.host}</strong>
              <span>Scanned {when} UTC</span>
            </>
          )}
        </div>
        <div className="dash-act">
          <Button size="sm" className="dash-wide dash-ob kbd-ob" onClick={() => setPalette(true)} aria-label="Search and jump (Ctrl K)">
            Search <kbd>Ctrl K</kbd>
          </Button>
          <ActivityBell scan={scan} snaps={snaps} />
          {/* On phones only this pair shows in the second row; everything else moves into the Actions sheet. */}
          <div className="dash-act-main">
            {access === "owner" && <RescanButton url={scan.url} id={scan.id} running={params.get("scan")} />}
            <Button size="sm" className="dash-ob dash-actions-btn" onClick={() => setModal("actions")} aria-haspopup="dialog" iconLeft={<AreaIcon k="dots" size={16} />}>
              Actions
            </Button>
          </div>
          <Button size="sm" className="dash-wide dash-ob" onClick={openShare} iconLeft={<AreaIcon k="share" size={16} />}>Share</Button>
          <Button size="sm" className="dash-wide dash-ob" onClick={() => setModal("export")} loading={pdfBusy} iconLeft={<AreaIcon k="download" size={16} />}>{pdfBusy ? "Preparing PDF…" : "Export"}</Button>
          <Button size="sm" className="dash-wide dash-ob" onClick={() => setModal("more")} iconLeft={<AreaIcon k="dots" size={16} />}>More</Button>
          <Button variant="slide-icon" tone="solid" size="sm" href="/" className="dash-wide dash-cta">
            Scan another site
          </Button>
        </div>
        <AuthLink compact />
      </header>

      {access === "viewer" && (
        <p className="dash-viewonly" role="status">
          <b>View only.</b> You&rsquo;re looking at a shared report. The owner can sign in to tick findings off, rescan and save the site.{" "}
          <SignInLink next={`/dashboard/${scan.id}`} stay>Sign in as the owner</SignInLink>
        </p>
      )}
      {saveError && <p className="dash-viewonly bad" role="alert">{saveError}</p>}

      <div className="dash-body">
        <nav className="dash-nav" aria-label="Report sections">
          {star.length > 0 && navGroup("star", <><span aria-hidden="true">★</span> Star features</>, star.flatMap((s) => [
            navBtn(s.id, s.icon, s.label, needsPlan(s.id) ? <span className="plan-dot" data-tip="Part of the paid plans">Paid</span> : undefined),
            ...(s.id === "wcag" && modules.some((m) => m.key === "code") ? [navBtn("code", "code", "Code security")] : []),
          ]), star.some((s) => s.id === view) || view === "code", "nav-star")}
          {navBtn("overview", "overview", "Overview", <b>{remaining.length}</b>)}
          {navBtn("all", "list", "All findings", <b>{scan.findings.length}</b>)}
          {navGroup("scan", "From this scan", INSIGHTS.map((s) => navBtn(s.id, s.icon, s.label)), INSIGHTS.some((s) => s.id === view))}
          {navGroup(
            "tools",
            "Tools",
            <>
              {mainTools.map(({ t, n }) => navBtn(t.slug, <ToolIcon slug={t.slug} size={16} />, t.name, n ? <b className="nav-miss" data-tip={`${n} item${n === 1 ? "" : "s"} from this scan this tool can fix`}>{n}</b> : undefined, "nav-tool"))}
              {/* The tool on screen stays visible in the sidebar even when it isn't one of the main five. */}
              {tool && !mainTools.some((x) => x.t.slug === tool.slug) && navBtn(tool.slug, <ToolIcon slug={tool.slug} size={16} />, tool.name, undefined, "nav-tool")}
              {navBtn("tools", "tools", "More tools", <b>{TOOL_LIST.length}</b>, "nav-more")}
            </>,
            view === "tools" || !!tool
          )}
        </nav>

        <main className="dash-main">
          <BreadcrumbBlock items={crumbs} linkComponent={CrumbLink} className="dash-crumbs justify-start" />
          {body}
        </main>
      </div>
      {/* The small chat widget: the report stays visible and scrollable behind it on wide screens; on phones it
          opens as a sheet. It shares its conversation with the full Beacon view (Expand opens that view). */}
      {access === "owner" && view !== "assistant" && chat && (
        <div
          className="asst-pop"
          role="dialog"
          aria-label="Beacon"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setChat(false);
              document.querySelector<HTMLButtonElement>(".asst-fab")?.focus();
            }
          }}
        >
          <Assistant
            key={scan.id}
            scan={scan}
            paid={!!acct?.paid}
            mini
            tip={tip}
            onClose={() => setChat(false)}
            onExpand={() => {
              setChat(false);
              setView("assistant");
            }}
          />
        </div>
      )}
      {access === "owner" && view !== "assistant" && tipFresh && tip && (
        <div className="beacon-chip" key={tipKey}>
          <button type="button" className="beacon-chip-t" onClick={() => openBeacon("chip")}>
            <b>Beacon</b>
            <span>{tip.text}</span>
          </button>
          <button type="button" className="beacon-chip-x" aria-label="Dismiss Beacon's tip" onClick={() => { track("beacon_tip_dismiss", { where: "dashboard", view: tipKey }); markTipSeen(); }}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
      {access === "owner" && view !== "assistant" && (
        <button type="button" className={`asst-fab${chat ? " open" : ""}${tipFresh ? " beacon-pulse" : ""}`} onClick={() => openBeacon("fab")} aria-expanded={chat} aria-label={chat ? "Close Beacon" : tipFresh && tip ? `Ask Beacon. Tip: ${tip.text}` : "Ask Beacon about this report"}>
          {chat ? <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg> : <BeaconIcon size={20} />}
          <span>{chat ? "Close" : "Ask Beacon"}</span>
        </button>
      )}
    </div>
  );
}

/* The saved site (if any) behind this report, for links that need it (AI visibility). Owner only, via RLS. */
function useSiteId(host: string, enabled: boolean) {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!enabled || !sb) return;
    let live = true;
    void sb
      .from("sites")
      .select("id")
      .eq("host", host)
      .limit(1)
      .then(({ data }) => {
        if (live) setId((data as { id: string }[] | null)?.[0]?.id ?? null);
      });
    return () => {
      live = false;
    };
  }, [host, enabled]);
  return id;
}

/* The sidebar groups. */
type NavGroup = "scan" | "star" | "tools";


/* The free tools, as a banner: on the Overview and as the heading of the All tools page. Tool icons circle the
   count of missing items they can fix; the button opens the tool with the most to fix. */
function ToolsBanner({ host, missing, top, onOpen, heading = "h2" }: { host: string; missing: number; top: ToolInfo | null; onOpen: (v: ToolSlug | "tools") => void; heading?: "h1" | "h2" }) {
  const H = heading;
  const ring = TOOL_LIST.slice(0, 8);
  return (
    <section className="bn bn-tools" aria-labelledby="bn-tools-h">
      <BannerFx />
      <span className="bn-tools-art" aria-hidden="true">
        <span className="bn-tools-core"><b>{missing || TOOL_LIST.length}</b><small>{missing ? "to fix" : "tools"}</small></span>
        {ring.map((t, i) => (
          <span key={t.slug} className="bn-orbit-dot" style={{ ["--k" as string]: i, ["--n" as string]: ring.length }}>
            <span><ToolIcon slug={t.slug} size={15} /></span>
          </span>
        ))}
      </span>
      <div className="bn-tools-txt">
        <p className="bn-kicker">{TOOL_LIST.length} free tools · pre-filled for {host}</p>
        <H id="bn-tools-h">{missing ? `${missing} missing item${missing === 1 ? " has" : "s have"} a free fix` : "Checkers and generators, ready to use"}</H>
        <p>{top ? `Start with the ${top.name}: it fixes the most from this scan.` : "Make llms.txt, robots.txt, schema, security headers and sitemaps without starting from a blank page."}</p>
      </div>
      <span className="bn-ctas">
        {top && (
          <button type="button" className="bn-cta" onClick={() => onOpen(top.slug)}>
            Open {top.name} <span aria-hidden="true">→</span>
          </button>
        )}
        {heading === "h2" && (
          <button type="button" className="bn-cta ghost" onClick={() => onOpen("tools")}>
            See all {TOOL_LIST.length} tools
          </button>
        )}
      </span>
    </section>
  );
}

/* Tiny stacked bar: how many important / worth-fixing / minor items are still open in an area. */
function Heat({ list }: { list: { severity: "high" | "medium" | "low" }[] }) {
  const n = (s: string) => list.filter((f) => f.severity === s).length;
  if (!list.length) return <span className="heat none" aria-hidden="true" />;
  return (
    <span className="heat" aria-hidden="true" data-tip={`${n("high")} important · ${n("medium")} worth fixing · ${n("low")} minor`}>
      <i className="h-high" style={{ flex: n("high") }} />
      <i className="h-medium" style={{ flex: n("medium") }} />
      <i className="h-low" style={{ flex: n("low") }} />
    </span>
  );
}

function Confetti() {
  return (
    <div className="confetti" role="status">
      <p>All important issues fixed. Nice work!</p>
      {Array.from({ length: 24 }, (_, i) => (
        <i key={i} style={{ ["--x" as string]: `${(i * 37) % 100}%`, ["--d" as string]: `${(i % 6) * 90}ms`, ["--h" as string]: String((i * 47) % 360) }} />
      ))}
    </div>
  );
}

/* Only visible when printing: a branded first page. */
function PrintCover({ scan, overall, modules, preparedFor }: { scan: StoredScan; overall: number; modules: { key: string; name: string; score: number; unmeasured?: boolean }[]; preparedFor: string | null }) {
  const when = new Date(scan.scannedAt).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });
  return (
    <section className="print-cover" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={180} height={38} />
      <p className="pc-kicker">Website Intelligence Report</p>
      <h1>{scan.host}</h1>
      {preparedFor && <p className="pc-for">Prepared for {preparedFor}</p>}
      <p className="pc-date">Scanned {when}</p>
      <div className="pc-score"><b>{overall}</b><span>/ 100</span></div>
      <ul>
        {modules.map((m) => (
          <li key={m.key}><span>{m.name}</span><b>{m.unmeasured ? "—" : m.score}</b></li>
        ))}
      </ul>
      <p className="pc-foot">{scan.findings.length} findings · Automated checks, not a compliance certificate · pagelyt.dev</p>
    </section>
  );
}
