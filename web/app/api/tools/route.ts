import { clientIp, userFromRequest } from "@/lib/auth";
import { reply } from "@/lib/gotrue";
import { NoBrowser } from "@/lib/pdf";
import { guard, LIMITS } from "@/lib/ratelimit";
import { isPaid } from "@/lib/scan/agency";
import { normaliseUrl, safeFetch } from "@/lib/scan/fetcher";
import { live } from "@/lib/scan/store";
import { checkAiBots } from "@/lib/tools/ai-bots";
import { checkSchemaPage } from "@/lib/tools/bulk-schema";
import { checkEmailAuth, mailDomain } from "@/lib/tools/email-auth";
import { crawlLinkPages } from "@/lib/tools/broken-crawl";
import { checkUrls } from "@/lib/tools/links";
import { checkSocial } from "@/lib/tools/og-page";
import { cleanDomain, domainAge } from "@/lib/tools/domain-age";
import { checkHreflang } from "@/lib/tools/hreflang";
import { BROKEN_LINKS, BULK_SCHEMA, LLMS_LINKS, SITEMAP, SITEMAP_RENDER } from "@/lib/tools/limits";
import { compareRendered } from "@/lib/tools/rendered-live";
import { crawlPages, existingSitemap, renderPages } from "@/lib/tools/sitemap";
import { getCache, siteForHost } from "@/lib/google/store";
import type { GscData } from "@/lib/google/gsc-insights";
import { NotSetUp, QuotaOut } from "@/lib/serp";
import { guessCountry, isCountry } from "@/lib/serp/country";
import { gapPoints, pageSignals } from "@/lib/serp/gap";
import { checkRank, gscFor } from "@/lib/serp/rank";
import { gscRelated, keywordReport } from "@/lib/serp/keywords";
import { blogIdeas, ideasOn } from "@/lib/serp/blog-ideas";
import { lookupPage, samePage } from "@/lib/serp/lookup";

/* The free tools that need our server to fetch another site. Signed-in visitors only (open in local development
   without Supabase), rate-limited per account and per IP. Body: { tool, url?, urls?, domains?, host? }.
   The bulk tools are driven by the browser in batches (see lib/tools/limits.ts); "plan" tells it its limits. */

const MAX_DOMAINS = 10;
const BATCHED = new Set(["schema-bulk", "sitemap-crawl", "links"]);

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user && live()) return reply({ error: "Please sign in to use this tool.", code: "signed_out" }, 401);

  let body: { tool?: unknown; url?: unknown; urls?: unknown; domains?: unknown; domain?: unknown; host?: unknown; for?: unknown; query?: unknown; country?: unknown; page?: unknown; name?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply({ error: "Bad request." }, 400);
  }
  const tool = String(body.tool ?? "");
  // Without Supabase (local development) everyone counts as paid, like the rest of the paid features there.
  const paid = async () => (user ? await isPaid(user.id).catch(() => false) : true);
  if (tool === "plan") {
    const p = await paid();
    return reply({ paid: p, schema: p ? BULK_SCHEMA.paid : BULK_SCHEMA.free, sitemap: p ? SITEMAP.paid : SITEMAP.free, rendered: p ? SITEMAP_RENDER.paid : SITEMAP_RENDER.free, llmsLinks: p ? LLMS_LINKS.paid : LLMS_LINKS.free, brokenLinks: p ? BROKEN_LINKS.paid : BROKEN_LINKS.free });
  }

  const ip = clientIp(req);
  const who = user?.id ?? "anon";
  const limited = await guard(tool === "rendered" ? LIMITS.render(ip, who) : tool === "sitemap-render" ? LIMITS.renderBatch(ip, who) : tool === "link-crawl" || tool === "link-check" ? LIMITS.linkBatch(ip, who) : tool === "rank" || tool === "keywords" || tool === "page-lookup" ? LIMITS.serp(ip, who) : tool === "blog-ideas" ? LIMITS.ideas(ip, who) : BATCHED.has(tool) ? LIMITS.toolBatch(ip, who) : LIMITS.tool(ip, who));
  if (limited) return limited;

  const url = () => {
    const u = normaliseUrl(String(body.url ?? "").slice(0, 2048));
    if (!u) throw new Error("Enter a full public address such as https://example.com");
    return u;
  };
  const list = (max: number) => (Array.isArray(body.urls) ? body.urls : []).map((x) => String(x).slice(0, 2048)).filter(Boolean).slice(0, max);

  try {
    switch (tool) {
      case "ai-bots":
        return reply({ report: await checkAiBots(url()) });
      case "hreflang":
        return reply({ report: await checkHreflang(url()) });
      case "robots": {
        // Just the file: the tester itself runs in the browser so it can re-test as the visitor edits.
        const u = url();
        const r = await safeFetch(new URL("/robots.txt", u.origin), { accept: "text/plain,*/*;q=0.5" });
        const html = /^\s*<(!doctype|html)/i.test(r.body);
        return reply({ origin: u.origin, status: r.status, text: r.status === 200 && !html ? r.body.slice(0, 500 * 1024) : "", html });
      }
      case "domain-age": {
        const list = (Array.isArray(body.domains) ? body.domains : String(body.domains ?? "").split(/[\s,]+/)).map((d) => String(d)).filter(Boolean);
        const clean = [...new Set(list.map(cleanDomain).filter((d): d is string => !!d))].slice(0, MAX_DOMAINS);
        if (!clean.length) return reply({ error: "Enter at least one domain, such as example.com." }, 400);
        return reply({ results: await Promise.all(clean.map(domainAge)), skipped: Math.max(0, list.length - clean.length) });
      }
      case "sitemap-urls": {
        // The site's current sitemap: the starting queue for the generator, or the URL list for bulk schema.
        const u = url();
        const p = await paid();
        const lim = body.for === "schema" ? BULK_SCHEMA : SITEMAP;
        const max = p ? lim.paid : lim.free;
        const found = await existingSitemap(u.origin, max);
        return reply({ home: u.origin + "/", host: u.hostname, ...found });
      }
      case "schema-bulk": {
        const urls = list(BULK_SCHEMA.batch);
        if (!urls.length) return reply({ error: "Enter at least one page address." }, 400);
        return reply({ pages: await Promise.all(urls.map(checkSchemaPage)) });
      }
      case "sitemap-crawl": {
        // Every page in a batch must be on the site being crawled.
        const host = String(body.host ?? "").toLowerCase().replace(/^www\./, "");
        const urls = list(SITEMAP.batch).filter((x) => normaliseUrl(x)?.hostname.toLowerCase().replace(/^www\./, "") === host);
        if (!host || !urls.length) return reply({ error: "Nothing to crawl." }, 400);
        return reply(await crawlPages(urls, host));
      }
      case "sitemap-render": {
        // Sites built with JavaScript: the same check, with each page loaded in a real browser.
        const host = String(body.host ?? "").toLowerCase().replace(/^www\./, "");
        const urls = list(SITEMAP_RENDER.batch).filter((x) => normaliseUrl(x)?.hostname.toLowerCase().replace(/^www\./, "") === host);
        if (!host || !urls.length) return reply({ error: "Nothing to crawl." }, 400);
        return reply(await renderPages(urls, host));
      }
      case "email-auth": {
        // SPF and DMARC checkers: DNS lookups only (Cloudflare DNS over HTTPS), never the site itself.
        const domain = mailDomain(String(body.domain ?? "").slice(0, 300));
        if (!domain) return reply({ error: "Enter a domain such as example.com, or an email address." }, 400);
        return reply({ report: await checkEmailAuth(domain) });
      }
      case "llms": {
        // llms.txt validator: the file itself (parsed in the browser) and whether llms-full.txt exists.
        const u = url();
        const [r, full] = await Promise.all([
          safeFetch(new URL("/llms.txt", u.origin), { accept: "text/markdown,text/plain,*/*;q=0.5" }),
          safeFetch(new URL("/llms-full.txt", u.origin), { range: "bytes=0-0" }).then((x) => x.status, () => 0),
        ]);
        const type = String(r.headers["content-type"] ?? "");
        const html = /html/i.test(type) || /^\s*<(!doctype|html)/i.test(r.body);
        return reply({ origin: u.origin, url: r.url, status: r.status, type, bytes: r.bytes, html, text: r.status === 200 && !html ? r.body.slice(0, 500 * 1024) : "", full: full === 206 ? 200 : full });
      }
      case "links": {
        const urls = list(LLMS_LINKS.batch);
        if (!urls.length) return reply({ error: "Nothing to check." }, 400);
        return reply({ links: await checkUrls(urls) });
      }
      case "headers": {
        // Security headers checker: the page's response headers (graded in the browser).
        const r = await safeFetch(url());
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(r.headers)) if (v != null) headers[k] = Array.isArray(v) ? v.join(", ") : v;
        return reply({ url: r.url, status: r.status, https: r.url.startsWith("https://"), headers, chain: r.chain });
      }
      case "link-crawl": {
        // Broken link checker: one batch of the site's own pages, with every link and image on each.
        const host = String(body.host ?? "").toLowerCase().replace(/^www\./, "");
        const urls = list(BROKEN_LINKS.pageBatch).filter((x) => normaliseUrl(x)?.hostname.toLowerCase().replace(/^www\./, "") === host);
        if (!host || !urls.length) return reply({ error: "Nothing to crawl." }, 400);
        return reply(await crawlLinkPages(urls, host));
      }
      case "link-check": {
        // Broken link checker: one batch of linked addresses (any site), status only.
        const urls = list(BROKEN_LINKS.linkBatch);
        if (!urls.length) return reply({ error: "Nothing to check." }, 400);
        return reply({ links: await checkUrls(urls) });
      }
      case "og": {
        // Open Graph checker: the page's social tags and the og:image's headers (graded in the browser).
        return reply(await checkSocial(url()));
      }
      case "rank": {
        // Rank checker: where the site shows up for one search (live results, 7-day shared cache, free allowances).
        const u = url();
        const query = searchOf(body.query);
        const host = u.hostname.toLowerCase().replace(/^www\./, "");
        const country = isCountry(body.country) ? String(body.country).toLowerCase() : guessCountry(host);
        const [report, gsc] = await Promise.all([checkRank(query, host, country), user ? gscMatch(user.id, host, query) : null]);
        return reply({ report, gsc });
      }
      case "keywords": {
        // Keyword research: autocomplete, page one (1 search, shared cache), difficulty, and the site's own
        // Search Console searches on the topic when connected.
        const query = searchOf(body.query);
        const raw = String(body.url ?? "").trim();
        const u = raw ? normaliseUrl(raw.slice(0, 2048)) : null;
        const host = u?.hostname.toLowerCase().replace(/^www\./, "") ?? "";
        const country = isCountry(body.country) ? String(body.country).toLowerCase() : guessCountry(host);
        const [report, gsc] = await Promise.all([keywordReport(query, country), user && host ? gscRows(user.id, host, query) : null]);
        return reply({ report, gsc });
      }
      case "blog-ideas": {
        // AI blog ideas for one keyword, from the same (cached) keyword report: one OpenAI call.
        if (!ideasOn()) return reply({ error: "Blog ideas aren't switched on here yet." }, 503);
        const query = searchOf(body.query);
        const u = url();
        const host = u.hostname.toLowerCase().replace(/^www\./, "");
        const country = isCountry(body.country) ? String(body.country).toLowerCase() : guessCountry(host);
        const r = await keywordReport(query, country);
        const name = String(body.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || host;
        try {
          const ideas = await blogIdeas({ seed: query, country, questions: r.questions, top: r.top, related: r.keywords.map((k) => k.text), site: { host, name } });
          return reply({ ...ideas, origin: u.origin, name });
        } catch (e) {
          console.error("blog ideas", e instanceof Error ? e.message : e);
          return reply({ error: "We couldn't write ideas just now. Please try again in a minute." }, 502);
        }
      }
      case "page-lookup": {
        // Title & snippet checker and "Is my page on Google?": a site: search for the page beside its own tags,
        // plus Search Console's index verdict for it when the site is connected and Google has inspected the page.
        const u = url();
        const host = u.hostname.toLowerCase().replace(/^www\./, "");
        const country = isCountry(body.country) ? String(body.country).toLowerCase() : guessCountry(host);
        const [report, gsc] = await Promise.all([lookupPage(u.href, country), user ? gscData(user.id, host) : null]);
        const insp = gsc?.inspections.find((i) => samePage(i.url, u.href)) ?? null;
        return reply({ report, inspection: insp && { verdict: insp.verdict, coverage: insp.coverage, lastCrawl: insp.lastCrawl, googleCanonical: insp.googleCanonical }, gscConnected: !!gsc });
      }
      case "rank-gap": {
        // "Why they rank above you": the owner's page and up to 5 results above it, one fetch each.
        const query = searchOf(body.query);
        const mine = String(body.page ?? body.url ?? "");
        const rivals = list(5);
        if (!rivals.length) return reply({ error: "Nothing to compare with." }, 400);
        const [me, ...them] = await Promise.all([mine, ...rivals].map((x) => pageSignals(x, query)));
        if (!me.ok) return reply({ error: `We couldn't open your page to compare it${me.error && me.error !== "Couldn't be read" ? ` (${me.error.toLowerCase()})` : ""}.` }, 422);
        return reply({ me, rivals: them, points: gapPoints(me, them, query) });
      }
      case "rendered": {
        return reply({ report: await compareRendered(url()) });
      }
      default:
        return reply({ error: "Unknown tool." }, 400);
    }
  } catch (e) {
    if (e instanceof QuotaOut) return reply({ error: `This month's free search checks are used up. New checks are back on ${new Date(e.backOn + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.`, code: "quota" }, 503);
    if (e instanceof NotSetUp) return reply({ error: e.message }, 503);
    if (e instanceof Error && e.name === "BadSearch") return reply({ error: e.message }, 400);
    if (e instanceof Error && /search provider/.test(e.message)) return reply({ error: e.message }, 502);
    if (e instanceof NoBrowser) return reply({ error: "Page rendering isn't switched on here yet. Please try again later." }, 503);
    const msg = e instanceof Error ? e.message : "";
    const friendly = /Enter a full|Blocked/.test(msg) ? msg.replace(/^Blocked.*$/, "That address isn't publicly reachable.") : /timed out|Navigation timeout/i.test(msg) ? "The site took too long to answer." : /Not an HTML/.test(msg) ? "That address isn't an HTML page." : "We couldn't reach that site.";
    return reply({ error: friendly }, 422);
  }
}

/** The search typed into the rank checker: 2–100 characters, one line. */
function searchOf(v: unknown): string {
  const q = String(v ?? "").replace(/\s+/g, " ").trim();
  if (q.length < 2 || q.length > 100) {
    const e = new Error("Enter a search of 2 to 100 characters, such as \"dentist in pune\".");
    e.name = "BadSearch";
    throw e;
  }
  return q;
}

/** The owner's cached Search Console data for a site (never calls Google), or null. */
async function gscData(userId: string, host: string): Promise<GscData | null> {
  try {
    const site = (await siteForHost(host, userId)) ?? (await siteForHost(`www.${host}`, userId));
    if (!site) return null;
    return (await getCache<GscData>(site.id, "gsc"))?.data ?? null;
  } catch {
    return null;
  }
}

/** Search Console's numbers for this search. */
async function gscMatch(userId: string, host: string, query: string) {
  const d = await gscData(userId, host);
  return d ? gscFor(d, query) : null;
}

/** Searches the site already shows up for on this topic. */
async function gscRows(userId: string, host: string, query: string) {
  const d = await gscData(userId, host);
  return d ? gscRelated(d, query) : null;
}
