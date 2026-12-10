import { FEATURES } from "../features-data";
import { POSTS } from "../blog-data";
import { GUIDES, GUIDE_ORDER } from "@/lib/scan/guides";
import { GUIDE_SEARCH } from "@/lib/scan/guides-search";
import { TOOL_LIST } from "../tools/catalog";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../site-config";

// /llms.txt (llmstxt.org): a short Markdown guide to the site for AI assistants. Built from the same data as the sitemap.
export const dynamic = "force-static";

const link = (title: string, path: string, note?: string) => `- [${title}](${SITE_URL}${path})${note ? `: ${note}` : ""}`;

export function GET() {
  const text = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "The audit is free from one URL. Signed-in users get saved reports, monitoring, competitor comparison and an AI assistant that answers questions about their own findings.",
    "",
    `MCP server: ${SITE_URL}/api/mcp (Streamable HTTP). AI apps such as Claude, ChatGPT, Claude Code, Cursor and VS Code can read a signed-in account's reports, findings, fix guides and Google insights, and start scans. Claude.ai and ChatGPT connect as a custom connector with OAuth (just paste the URL); other apps can use a personal API key made on the account page (AI apps tab).`,
    "",
    "## Main pages",
    link("Home", "/", "run a free audit"),
    link("Features", "/features"),
    link("How it works", "/how-it-works"),
    link("Free tools", "/tools"),
    link("Fix guides", "/fix"),
    link("Blog", "/blog"),
    link("FAQ", "/faq"),
    link("About", "/about"),
    link("Contact", "/contact"),
    link("Pagelyt bot", "/bot", "the crawler that runs audits, and how to allow or block it"),
    "",
    "## Features",
    ...FEATURES.map((f) => link(f.name, `/features/${f.slug}`, f.title)),
    "",
    "## Free tools",
    ...TOOL_LIST.map((t) => link(t.name, `/tools/${t.slug}`, t.blurb)),
    "",
    "## Guides",
    ...POSTS.map((p) => link(p.title, `/blog/${p.slug}`)),
    "",
    // Fix guides by area, titled the way people ask (the search title), with the one-line summary. Each page opens
    // with a short quotable answer, the warning texts scanners show, the fix per platform and an FAQ.
    "## Fix guides",
    ...GUIDE_ORDER.map((id) => link(GUIDE_SEARCH[id]?.searchTitle ?? GUIDES[id].title, `/fix/${id}`, GUIDES[id].summary)),
    "",
    "## Optional",
    link("Privacy", "/privacy"),
    link("Terms", "/terms"),
    "",
  ].join("\n");
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
