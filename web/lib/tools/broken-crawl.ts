import * as cheerio from "cheerio";
import { safeFetch } from "../scan/fetcher";
import { bareHost, type FoundLink, type LinkPage } from "./broken-links";

/* Broken link checker, server side: fetch one batch of the site's pages (redirects followed) and list every link
   and image on each. The browser queues the site's own pages for crawling and checks the rest (route "link-check"). */

const SKIP = /^(mailto:|tel:|javascript:|#|data:|sms:|whatsapp:|blob:)/i;
const PER_PAGE = 400;

export function pageLinks(html: string, url: string): FoundLink[] {
  const $ = cheerio.load(html.slice(0, 1_500_000));
  let base = url;
  try {
    const b = $("base[href]").attr("href");
    if (b) base = new URL(b, url).href;
  } catch {
    /* keep the page address */
  }
  const seen = new Set<string>();
  const out: FoundLink[] = [];
  const add = (raw: string | undefined, text: string, kind: FoundLink["kind"]) => {
    const href = (raw ?? "").trim();
    if (!href || SKIP.test(href) || out.length >= PER_PAGE) return;
    try {
      const u = new URL(href, base);
      if (!/^https?:$/.test(u.protocol)) return;
      u.hash = "";
      if (seen.has(u.href)) return;
      seen.add(u.href);
      out.push({ href: u.href, text: text.replace(/\s+/g, " ").trim().slice(0, 120), kind });
    } catch {
      /* malformed address */
    }
  };
  $("a[href]").each((_, el) => {
    const a = $(el);
    add(a.attr("href"), a.text() || a.attr("aria-label") || a.find("img").attr("alt") || "", "link");
  });
  $("img[src]").each((_, el) => {
    add($(el).attr("src"), $(el).attr("alt") || "(image)", "image");
  });
  return out;
}

/** One batch. Pages on another site after a redirect are reported but not read. */
export async function crawlLinkPages(urls: string[], host: string): Promise<{ pages: LinkPage[] }> {
  const site = bareHost(host);
  const pages: LinkPage[] = [];
  const blocked = new Set<string>();
  const one = async (url: string) => {
    try {
      const r = await safeFetch(new URL(url));
      const final = r.chain.length > 1 ? r.url : undefined;
      const html = /html/i.test(String(r.headers["content-type"] ?? "html"));
      const own = bareHost(new URL(r.url).hostname) === site;
      pages.push({ url, status: r.status, final, html, links: r.status < 400 && html && own ? pageLinks(r.body, r.url) : [] });
    } catch (e) {
      // An address we refuse to fetch (private network) is left out rather than called broken.
      if (/Blocked/.test(e instanceof Error ? e.message : "")) blocked.add(url);
      else pages.push({ url, status: 0, html: false, links: [] });
    }
  };
  // A slow page shouldn't hold up the batch: after 12 s, pages still loading count as no answer.
  await Promise.race([Promise.all(urls.map(one)), new Promise((r) => setTimeout(r, 12_000))]);
  const answered = new Set(pages.map((p) => p.url));
  for (const url of urls) if (!answered.has(url) && !blocked.has(url)) pages.push({ url, status: 0, html: false, links: [] });
  return { pages };
}
