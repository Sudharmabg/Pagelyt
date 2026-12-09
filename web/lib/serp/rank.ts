import { rootDomain } from "../domain";
import { searchPage } from "./index";
import { countryOf } from "./country";
import { PAGE_SIZE, RANK_DEPTH, type Engine, type Organic, type SerpFeatures, type SerpPage } from "./types";

/* Rank checker: where a site shows up for one search. Reads results page by page and stops at the first page the
   site is on, so a page-one site costs one search and a site outside the top 30 costs three. */

export type RankReport = {
  query: string;
  host: string;
  country: string;
  engine: Engine;
  /** Position of the site's best result, or null when it isn't in the pages checked. */
  position: number | null;
  url: string | null;
  title: string | null;
  /** Other results from the same site in the pages checked (a second page competing for the same search). */
  others: Organic[];
  /** How many results were checked (30, or fewer when the site was found early or results ran out). */
  depth: number;
  /** Page one, as searchers see it. */
  top: Organic[];
  features: SerpFeatures;
  related: string[];
  /** When the oldest page used was fetched. */
  fetchedAt: string;
  /** Some pages came from an old save because this month's free searches are used up. */
  stale: boolean;
};

/** Same site: same registrable domain, so www, blog. and shop. subdomains all count. */
export const sameSite = (a: string, b: string) => !!a && !!b && rootDomain(a) === rootDomain(b);

/** Numbers each page's results by their place on the whole list. */
export function numbered(pages: SerpPage[]): Organic[] {
  const out: Organic[] = [];
  pages.forEach((p, i) => p.organic.forEach((o, j) => out.push({ ...o, pos: i * PAGE_SIZE + j + 1 })));
  return out;
}

/** Pure part: the report from the pages read. */
export function rankFrom(query: string, host: string, country: string, pages: SerpPage[], stale: boolean): RankReport {
  const all = numbered(pages);
  const mine = all.filter((o) => sameSite(o.host, host));
  const best = mine[0] ?? null;
  const first = pages[0];
  return {
    query,
    host,
    country,
    engine: first?.engine ?? "google",
    position: best?.pos ?? null,
    url: best?.url ?? null,
    title: best?.title ?? null,
    others: mine.slice(1, 4),
    depth: all.length ? Math.max(...all.map((o) => o.pos)) : 0,
    top: all.filter((o) => o.pos <= PAGE_SIZE),
    features: first?.features ?? { featuredSnippet: false, questions: [], localPack: false, aiOverview: false, videos: false },
    related: first?.related ?? [],
    fetchedAt: pages.map((p) => p.fetchedAt).sort()[0] ?? new Date().toISOString(),
    stale,
  };
}

/** Search Console's own numbers for one search (all pages together), when the site is connected. */
export type GscMatch = { position: number; clicks: number; impressions: number; days: number; page: string | null };

export function gscFor(d: { days?: number; queries: { query: string; page: string; clicks: number; impressions: number; position: number }[] }, query: string): GscMatch | null {
  const key = query.trim().toLowerCase().replace(/\s+/g, " ");
  const rows = d.queries.filter((r) => r.query.trim().toLowerCase().replace(/\s+/g, " ") === key);
  if (!rows.length) return null;
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  // Search Console's position is an average over impressions, so weight each page's by its impressions.
  const position = impressions ? rows.reduce((s, r) => s + r.position * r.impressions, 0) / impressions : rows[0].position;
  const page = [...rows].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)[0].page || null;
  return { position: Math.round(position * 10) / 10, clicks, impressions, days: d.days ?? 28, page };
}

export async function checkRank(query: string, host: string, country: string): Promise<RankReport> {
  const lang = countryOf(country).lang;
  const pages: SerpPage[] = [];
  let stale = false;
  let engine: Engine | undefined;
  for (let page = 0; page * PAGE_SIZE < RANK_DEPTH; page++) {
    let r;
    try {
      r = await searchPage({ q: query, country, lang, page }, engine);
    } catch (e) {
      if (!pages.length) throw e;
      break; // searches ran out part way: report what was checked (depth says how far)
    }
    engine = r.page.engine;
    stale ||= r.stale;
    pages.push(r.page);
    if (r.page.organic.some((o) => sameSite(o.host, host))) break; // found: no need to spend more searches
    if (r.page.organic.length < PAGE_SIZE) break; // no more results
  }
  return rankFrom(query, host, country, pages, stale);
}
