import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JsonLd, crumbLd, faqLd } from "../json-ld";
import { SITE_URL } from "../site-config";
import { AI_BOTS } from "@/lib/tools/ai-bots";
import { BULK_SCHEMA, SITEMAP } from "@/lib/tools/limits";
import { CtaBand, PageHero } from "../page-shell";
import { SiteFooter, SiteNav } from "../site-chrome";
import { CATEGORIES, TOOL_LIST } from "./catalog";
import { ToolBrowser } from "./tool-browser";
import { ToolSteps } from "./tool-steps";
import { GoogleStrip } from "./google-strip";

const STEPS: [string, string][] = [
  ["Sign in free", "One account opens every tool. No card, nothing to install."],
  ["Start from your report", "Scanned your site already? Tools fill in your site’s details for you."],
  ["Copy the fix", "Each tool explains what it found and gives you the file or code to paste in."],
];

const n = (x: number) => x.toLocaleString("en-GB");

/** Shown on the page and sent as FAQPage JSON-LD, from one list. Counts come from the data. */
const FAQ: [string, string][] = [
  [
    "Are Pagelyt's SEO and AI tools really free?",
    `Yes. All ${TOOL_LIST.length} tools are free with a Pagelyt account. No credit card, nothing to install. Paid plans only raise the page limits on the two bulk tools: the bulk schema checker checks ${n(BULK_SCHEMA.free)} pages free (${n(BULK_SCHEMA.paid)} on paid plans), and the sitemap generator crawls ${n(SITEMAP.free)} pages free (${n(SITEMAP.paid)} on paid plans).`,
  ],
  [
    "Why do I need an account?",
    "One free account opens every tool. If you've scanned your site, the tools fill in its details from your report, so you can check and fix things in one place.",
  ],
  [
    "Can I check whether ChatGPT and other AI tools can read my site?",
    `Yes. The AI bot access checker tests ${AI_BOTS.length} AI crawlers, including GPTBot, ClaudeBot and PerplexityBot, against your robots.txt and your server. The llms.txt generator then gives AI assistants a plain-language guide to your key pages.`,
  ],
  [
    "Do the tools change anything on my website?",
    "No. Checkers only read your public pages, and generators run in your browser. You get a file or code snippet to add yourself.",
  ],
  [
    "Which tool should I start with?",
    "If you're not sure what's wrong, run a free scan first: it checks your whole site and links the right tool for each problem. Otherwise, start with the AI bot access checker and the robots.txt tester, because a blocked crawler hides everything else.",
  ],
];

export const metadata: Metadata = {
  title: "Free SEO and AI Visibility Tools: robots.txt, llms.txt, hreflang, Schema and More",
  description: "Free website tools: AI bot access checker, robots.txt tester and generator, llms.txt generator, XML sitemap generator, hreflang checker, bulk schema checker, schema markup, search preview, security headers, domain age and Google review links.",
  alternates: { canonical: "/tools" },
};

export default async function ToolsPage({ searchParams }: { searchParams: Promise<{ scan?: string | string[] }> }) {
  const { scan } = await searchParams;
  // Tools for one report open inside that report's dashboard, pre-filled from its site.
  if (typeof scan === "string" && /^[\w-]{1,64}$/.test(scan)) redirect(`/dashboard/${encodeURIComponent(scan)}?view=tools`);

  return (
    <>
      <JsonLd data={crumbLd([["Home", "/"], ["Free tools", "/tools"]])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Free SEO and AI visibility tools",
          url: `${SITE_URL}/tools`,
          description: metadata.description,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: TOOL_LIST.length,
            itemListElement: TOOL_LIST.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${SITE_URL}/tools/${t.slug}` })),
          },
        }}
      />
      <JsonLd data={faqLd(FAQ)} />
      <SiteNav />
      <main>
        <PageHero h1="Free tools for a healthier website." lead="Quick checkers and generators for search engines, AI assistants and security. Free with a Pagelyt account.">
          <ul className="tstats" aria-label="At a glance">
            <li><b>{TOOL_LIST.length}</b><span>free tools</span></li>
            <li><b>{CATEGORIES.length}</b><span>categories</span></li>
            <li><b>0</b><span>installs</span></li>
            <li><b>1</b><span>account for all</span></li>
          </ul>
        </PageHero>
        <section className="sec tdir-sec" aria-label="Free tools">
          <div className="container">
            <ToolBrowser tools={TOOL_LIST.map(({ slug, name, blurb, category, kind, paid }) => ({ slug, name, blurb, category, kind, paid }))} categories={CATEGORIES} />
          </div>
        </section>
        <GoogleStrip />
        <section className="sec ice tsteps-sec" aria-labelledby="tsteps-h">
          <div className="container">
            <div className="tline-wrap tc-ai">
              <h2 className="tline-h" id="tsteps-h">How the free tools work</h2>
              <ToolSteps steps={STEPS} />
            </div>
          </div>
        </section>
        <section className="sec" aria-labelledby="tfaq-h">
          <div className="container">
            <h2 className="title" id="tfaq-h">Questions about the free tools</h2>
            <div className="faq-inline" style={{ marginLeft: 0 }}>
              {FAQ.map(([q, a], i) => (
                <details className="qd" key={q} open={i === 0}>
                  <summary>
                    {q}
                    <span className="pm" aria-hidden="true" />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <CtaBand title="Want to know what to fix first?" text="Run a free scan and get a prioritised list for your whole site." />
      </main>
      <SiteFooter />
    </>
  );
}
