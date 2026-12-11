import type { Finding, ModuleKey, ScanResult } from "@/lib/scan/types";

/* Beacon's proactive tips in the dashboard: one short line per view, worked out from the report itself (no AI, so
   they are instant and don't use the chat quota), plus the questions Beacon offers to answer next. Pure and
   client-safe. Tests in beacon-tips.test.ts. */

export type BeaconTip = { text: string; asks: string[] };

const RANK = { high: 0, medium: 1, low: 2 } as const;
const MODULES = new Set<string>(["health", "performance", "seo", "geo", "security", "accessibility", "domain", "privacy", "code"]);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Open findings (not marked fixed), most important first. */
export function openFindings(scan: Pick<ScanResult, "findings">, fixed: Iterable<string> = []): Finding[] {
  const done = new Set(fixed);
  return scan.findings.filter((f) => !done.has(f.id)).sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}

const fixAsk = (f: Finding) => `How do I fix “${f.title}”?`;

/** The tip for one dashboard view. `view` is the dashboard's ?view= value ("overview" when none). */
export function beaconTip(scan: ScanResult, view: string, fixed: Iterable<string> = []): BeaconTip {
  const open = openFindings(scan, fixed);
  const top = open[0];
  const high = open.filter((f) => f.severity === "high").length;

  if (MODULES.has(view)) {
    const key = view as ModuleKey;
    const mod = scan.modules.find((m) => m.key === key);
    const mine = open.filter((f) => f.module === key);
    const name = mod?.name ?? key;
    if (mod?.unmeasured) return { text: `${name} wasn't measured in this scan. A rescan usually fills it in.`, asks: [`What does the ${name} area check?`] };
    if (!mine.length) return { text: `${name} scores ${mod?.score ?? "well"} with nothing left to fix. Nice work.`, asks: [`How can I keep my ${name} score high?`] };
    return {
      text: `${name} scores ${mod?.score ?? "?"} with ${plural(mine.length, "open issue")}. Start with “${mine[0].title}”.`,
      asks: [fixAsk(mine[0]), `How can I raise my ${name} score?`],
    };
  }

  switch (view) {
    case "speed": {
      const m = scan.vitals?.mobile;
      if (m?.score == null) return { text: "Speed wasn't measured on this scan. Rescan to get Core Web Vitals.", asks: ["How can I make my pages load faster?"] };
      const lcp = m.lcp != null ? ` and the main content appears after ${secs(m.lcp)}` : "";
      return m.score >= 90
        ? { text: `Phones score ${m.score} for speed${lcp}. That's fast.`, asks: ["How do I keep my site fast as it grows?"] }
        : { text: `Phones score ${m.score} for speed${lcp}. Google wants under 2.5s.`, asks: ["Why is my site slow on phones, and how do I speed it up?", "Which speed fix helps most?"] };
    }
    case "images": {
      const heavy = (scan.images?.probed ?? []).filter((i) => (i.bytes ?? 0) > 200_000).length;
      if (!scan.images) return { text: "Images weren't checked on this scan.", asks: ["How should I optimise images for the web?"] };
      return heavy
        ? { text: `${plural(heavy, "image")} weigh over 200 KB. Shrinking them is one of the quickest speed wins.`, asks: ["How do I compress my images without losing quality?", "Should I use WebP or AVIF?"] }
        : { text: `${plural(scan.images.count, "image")} checked and none are heavy. Good.`, asks: ["Should I use WebP or AVIF?"] };
    }
    case "pages": {
      const c = scan.crawl;
      if (!c) return { text: "Pages weren't crawled on this scan.", asks: ["How do search engines find my pages?"] };
      return c.broken
        ? { text: `${plural(c.pages, "page")} crawled and ${plural(c.broken, "broken link")} found. Broken links waste visitors and crawl time.`, asks: ["How do I find and fix broken links?"] }
        : { text: `${plural(c.pages, "page")} crawled with no broken pages.`, asks: ["Which pages should I improve first?"] };
    }
    case "wcag": {
      const a = open.filter((f) => f.module === "accessibility");
      return a.length
        ? { text: `${plural(a.length, "accessibility issue")} to fix for WCAG A and AA. Start with “${a[0].title}”.`, asks: [fixAsk(a[0]), "What does WCAG AA mean for my site?"] }
        : { text: "Our checks found no WCAG failures. Some criteria still need a person to check.", asks: ["Which WCAG checks need a person?"] };
    }
    case "tech":
      return { text: "Domain, DNS and email records live here. SPF and DMARC stop people faking your email.", asks: ["Do I need SPF, DKIM and DMARC?"] };
    case "changes":
      return scan.change
        ? { text: "Here's what changed since your last scan. Fixed issues drop off the list.", asks: ["What changed since my last scan?"] }
        : { text: "This is your first scan of the site. Rescan after fixing things to see the change.", asks: ["How often should I rescan?"] };
    case "assistant":
      return { text: "Ask me anything about this report.", asks: [] };
    case "monitor":
      return { text: "Save this site and I'll rescan it every week and email you if anything drops.", asks: ["What does monitoring watch for?"] };
    case "google":
      return { text: "Connect Search Console and Analytics and I'll show which fixes affect real clicks and visitors.", asks: ["Why connect Google Search Console?"] };
    case "rankings":
      return { text: "Type any search to see where you rank and the title Google really shows.", asks: ["How do I rank higher for a keyword?"] };
    case "ai":
      return { text: "See whether ChatGPT mentions you when people ask about your field.", asks: ["How do I get my site cited by ChatGPT and AI search?"] };
    case "compare":
      return { text: "Add up to three competitors to see where they beat you, area by area.", asks: ["How do I compare with competitors?"] };
    case "share":
      return { text: "Send this report with your logo and colours, by link or email.", asks: [] };
    case "tools":
      return { text: `Every tool is pre-filled for ${scan.host}. The ones that fix this report's issues come first.`, asks: ["Which tool should I start with?"] };
  }

  if (view !== "overview" && view !== "all") return { text: `This tool is pre-filled for ${scan.host}. Run it and ask me about the result.`, asks: [] };

  // Overview: the greeting.
  if (!top) return { text: `Score ${scan.overall} and nothing left to fix. Rescan after changes to keep it that way.`, asks: ["How can I improve my score further?"] };
  return {
    text: `Score ${scan.overall}. ${high ? `${plural(high, "important issue")}. ` : ""}Start with “${top.title}”.`,
    asks: [fixAsk(top), "What should I fix first on my site?", "What else is urgent?"].slice(0, 3),
  };
}
