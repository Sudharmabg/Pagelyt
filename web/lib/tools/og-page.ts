import * as cheerio from "cheerio";
import { safeFetch } from "../scan/fetcher";
import { imageUrl, type ImageCheck, type SocialTags } from "./og";

/* Open Graph checker, server side: fetch the page, read its social tags, then ask for the og:image's headers
   (status, type, size) with a one-byte ranged request. Grading runs in the browser (og.ts). Two subrequests
   plus redirects. */

const SOCIAL = /^(og|twitter|fb|article|profile|book):/i;

export function readSocialTags(html: string, url: string): SocialTags {
  const $ = cheerio.load(html.slice(0, 1_500_000));
  const og: Record<string, string[]> = {};
  const twitter: Record<string, string> = {};
  const byName: string[] = [];
  const tags: SocialTags["tags"] = [];
  $("meta").each((_, el) => {
    const prop = $(el).attr("property")?.trim();
    const name = $(el).attr("name")?.trim();
    const key = (prop && SOCIAL.test(prop) ? prop : name && SOCIAL.test(name) ? name : "").toLowerCase();
    if (!key) return;
    const value = ($(el).attr("content") ?? "").trim();
    tags.push({ key, value });
    if (!value) return;
    if (key.startsWith("og:")) {
      (og[key] ??= []).push(value);
      if (!prop || !SOCIAL.test(prop)) byName.push(key);
    } else if (key.startsWith("twitter:") && !(key in twitter)) twitter[key] = value;
  });
  const text = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim() || null;
  const href = (sel: string) => {
    const h = $(sel).first().attr("href");
    try {
      return h ? new URL(h, url).href : null;
    } catch {
      return null;
    }
  };
  return {
    url,
    title: text($("head title").first().text() || $("title").first().text()),
    description: text($('meta[name="description" i]').attr("content")),
    canonical: href('link[rel="canonical" i]'),
    icon: href('link[rel~="icon" i]') ?? new URL("/favicon.ico", url).href,
    og,
    twitter,
    byName: [...new Set(byName)],
    tags: tags.slice(0, 80),
  };
}

export async function checkSocial(start: URL): Promise<{ tags: SocialTags; image: ImageCheck | null; status: number }> {
  const page = await safeFetch(start);
  const type = String(page.headers["content-type"] ?? "");
  if (type && !/html|xml/i.test(type)) throw new Error("Not an HTML page");
  const tags = readSocialTags(page.body, page.url);
  const src = imageUrl(tags);
  let image: ImageCheck | null = null;
  if (src && /^https?:/.test(src)) {
    try {
      const r = await safeFetch(new URL(src), { range: "bytes=0-0", accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5" });
      const total = String(r.headers["content-range"] ?? "").match(/\/(\d+)\s*$/)?.[1] ?? (r.status === 200 ? String(r.headers["content-length"] ?? "") : "");
      image = { url: r.url, status: r.status === 206 ? 200 : r.status, type: String(r.headers["content-type"] ?? ""), bytes: total ? Number(total) : null };
    } catch {
      image = { url: src, status: 0, type: "", bytes: null };
    }
  }
  return { tags, image, status: page.status };
}
