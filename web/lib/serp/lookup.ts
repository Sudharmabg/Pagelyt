import { normaliseUrl, safeFetch } from "../scan/fetcher";
import { lighten, loadFast } from "../scan/html";
import { searchPage } from "./index";
import { countryOf } from "./country";
import type { Organic } from "./types";
import { compareSnippet, samePage, siteQuery, type LookupReport, type PageMeta } from "./lookup-core";

/* One page as Google shows it: a `site:` search for the page's address (1 search, shared 7-day cache), read beside
   the page's own title and meta description. Two tools use it:
   - Google title & snippet checker: has Google rewritten the title, cut it, or written its own description?
   - "Is my page on Google?": is the page in Google's results at all, and which other pages of the site are.
   compareSnippet, samePage and siteQuery are pure (tested in lookup.test.ts). */

export { compareSnippet, samePage, siteQuery } from "./lookup-core";
export type { DescVerdict, LookupReport, PageMeta, SnippetCompare, TitleVerdict } from "./lookup-core";

export async function pageMeta(u: URL): Promise<PageMeta> {
  const empty = { title: "", description: "", h1: "", ogTitle: "", noindex: false, canonical: null };
  try {
    const r = await safeFetch(u);
    if (r.status >= 400) return { url: r.url || u.href, ok: false, status: r.status, ...empty, error: `The page answered ${r.status}` };
    const html = r.body;
    const $ = loadFast(lighten(html.slice(0, 2_000_000)));
    const metaRobots = ($('meta[name="robots" i]').attr("content") ?? "") + " " + ($('meta[name="googlebot" i]').attr("content") ?? "");
    const header = String(r.headers["x-robots-tag"] ?? "");
    return {
      url: r.url || u.href,
      ok: true,
      status: r.status,
      title: $("title").first().text().replace(/\s+/g, " ").trim().slice(0, 300),
      description: ($('meta[name="description" i]').attr("content") ?? "").replace(/\s+/g, " ").trim().slice(0, 500),
      h1: $("h1").first().text().replace(/\s+/g, " ").trim().slice(0, 200),
      ogTitle: ($('meta[property="og:title"]').attr("content") ?? "").trim().slice(0, 200),
      noindex: /noindex/i.test(metaRobots) || /noindex/i.test(header),
      canonical: $('link[rel="canonical" i]').attr("href")?.trim() || null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { url: u.href, ok: false, status: null, ...empty, error: /Blocked/.test(msg) ? "That address isn't publicly reachable" : /timed out/i.test(msg) ? "The page took too long to answer" : "We couldn't reach the page" };
  }
}

export async function lookupPage(raw: string, country: string): Promise<LookupReport> {
  const u = normaliseUrl(raw.slice(0, 2048));
  if (!u) throw new Error("Enter a full public address such as https://example.com/page");
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const [meta, serp] = await Promise.all([pageMeta(u), searchPage({ q: siteQuery(u), country, lang: countryOf(country).lang, page: 0 })]);
  const list: Organic[] = serp.page.organic.map((o, i) => ({ ...o, pos: i + 1 }));
  const result = list.find((o) => samePage(o.url, u.href) || (meta.ok && samePage(o.url, meta.url))) ?? null;
  return {
    url: u.href,
    host,
    country,
    engine: serp.page.engine,
    result,
    others: list.filter((o) => o !== result).slice(0, 10),
    meta,
    compare: result && meta.ok ? compareSnippet(meta, result) : null,
    fetchedAt: serp.page.fetchedAt,
    stale: serp.stale,
  };
}
