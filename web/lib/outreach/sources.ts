import { safeFetch } from "../scan/fetcher";
import { live, rest } from "../scan/store";
import { cacheGet, cacheKey, cachePut, isFresh, NotSetUp, searchPage } from "../serp";
import { mockPage } from "../serp/providers";
import { PAGE_SIZE, type SerpRequest } from "../serp/types";
import { normDomain, type Kind, type Rank } from "./store";

/* Where outreach prospects come from.
   - local: Google results for a few searches in a business type + city. Businesses at positions 8–20 are close to page
     one, so the pitch has a real number in it. Each search page the cache doesn't already hold costs one SerpApi search
     from the free allowance the customers' rank checker shares, so outreach has its own monthly cap
     (OUTREACH_SERP_LIMIT, 100 by default) and never falls back to Brave, whose order isn't Google's.
   - launches: Show HN (Algolia's free HN API) and Product Hunt (GraphQL, PRODUCTHUNT_TOKEN) from the last few days. */

export type Prospect = { domain: string; url: string; name: string | null; kind: Kind | null; source_ref: string | null; ranks: Rank[]; title?: string; snippet?: string };

/** Sites that are never a prospect: directories, marketplaces, social networks, big platforms and code hosts. */
const NEVER = [
  "justdial.com", "sulekha.com", "practo.com", "indiamart.com", "tradeindia.com", "zomato.com", "swiggy.com", "amazon.in", "amazon.com", "flipkart.com",
  "facebook.com", "instagram.com", "linkedin.com", "x.com", "twitter.com", "youtube.com", "wikipedia.org", "quora.com", "reddit.com", "medium.com",
  "yelp.com", "tripadvisor.com", "tripadvisor.in", "clutch.co", "goodfirms.co", "designrush.com", "glassdoor.com", "glassdoor.co.in", "naukri.com", "indeed.com",
  "google.com", "maps.google.com", "apple.com", "apps.apple.com", "play.google.com", "chromewebstore.google.com", "github.com", "gitlab.com", "npmjs.com", "pypi.org",
  "huggingface.co", "substack.com", "producthunt.com", "news.ycombinator.com", "magicbricks.com", "99acres.com", "housing.com", "urbanclap.com", "urbancompany.com", "nobroker.in",
  "upwork.com", "fiverr.com", "bark.com", "threebestrated.in", "top10.com", "yellowpages.in", "asklaila.com", "grotal.com", "lbb.in", "crunchbase.com",
];
export const neverProspect = (domain: string) => NEVER.some((n) => domain === n || domain.endsWith(`.${n}`));

/* ---------- the outreach search cap ---------- */

const month = () => new Date().toISOString().slice(0, 7);
export const serpCap = () => Math.max(0, Number(process.env.OUTREACH_SERP_LIMIT ?? 100) || 0);

export class CapOut extends Error {
  constructor() {
    super(`Outreach has used its ${serpCap()} searches for this month (OUTREACH_SERP_LIMIT). Cached searches still work; new ones come back on the 1st.`);
  }
}

/** Searches outreach has spent this month (counted in serp_usage as provider 'outreach'). */
export async function serpUsed(): Promise<number> {
  if (!live()) return 0;
  const rows = await rest<{ used: number }[]>(`serp_usage?provider=eq.outreach&month=eq.${month()}&select=used`).catch(() => []);
  return rows[0]?.used ?? 0;
}

/** One page of Google results for outreach. Free from the 7-day cache; otherwise counts against the outreach cap first. */
async function outreachPage(r: SerpRequest) {
  const hit = await cacheGet(cacheKey("google", r));
  if (!(hit && isFresh(hit))) {
    const n = await rest<number | null>("rpc/serp_use", { method: "POST", body: JSON.stringify({ p_provider: "outreach", p_month: month(), p_limit: serpCap() }) }).catch(() => null);
    if (n == null) throw new CapOut();
  }
  try {
    return (await searchPage(r, "google")).page;
  } catch (e) {
    // Local development without SerpApi: the rank checker's made-up results, so the flow can be clicked through.
    if (e instanceof NotSetUp && process.env.NODE_ENV !== "production") {
      const page = mockPage(r);
      await cachePut(cacheKey("google", r), page, page.fetchedAt);
      return page;
    }
    throw e;
  }
}

/** Positions 1–20 for one search (2 pages), as [{pos, host, url, title, snippet}]. */
export async function top20(keyword: string, country: string) {
  const lang = "en";
  const out: { pos: number; host: string; url: string; title: string; snippet: string }[] = [];
  for (const page of [0, 1]) {
    const p = await outreachPage({ q: keyword, country, lang, page });
    p.organic.slice(0, PAGE_SIZE).forEach((o, i) => out.push({ pos: page * PAGE_SIZE + i + 1, host: normDomain(o.host || o.url), url: o.url, title: o.title, snippet: o.snippet }));
  }
  return out;
}

/** Folds the results of several searches into prospects: each website at positions 8–20 for at least one search and
    in the top 7 for none of them, with every search it is near page one for. */
export function nearPageOne(results: { keyword: string; rows: Awaited<ReturnType<typeof top20>> }[], blocked: Set<string>): Prospect[] {
  const strong = new Set(results.flatMap((r) => r.rows.filter((x) => x.pos < 8).map((x) => x.host)));
  const by = new Map<string, Prospect>();
  for (const { keyword, rows } of results) {
    const seen = new Set<string>();
    for (const x of rows) {
      if (x.pos < 8 || x.pos > 20 || seen.has(x.host)) continue; // a site's best position per search only
      seen.add(x.host);
      if (!x.host || strong.has(x.host) || blocked.has(x.host) || neverProspect(x.host)) continue;
      const p = by.get(x.host) ?? { domain: x.host, url: `https://${x.host}/`, name: null, kind: null, source_ref: null, ranks: [], title: x.title, snippet: x.snippet };
      p.ranks.push({ keyword, pos: x.pos, url: x.url });
      by.set(x.host, p);
    }
  }
  // Most searches near page one first, then the best position.
  return [...by.values()].sort((a, b) => b.ranks.length - a.ranks.length || Math.min(...a.ranks.map((r) => r.pos)) - Math.min(...b.ranks.map((r) => r.pos)));
}

/* ---------- new launches ---------- */

const json = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15_000);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
};

const hostOf = (u: string) => {
  try {
    return normDomain(new URL(u).hostname);
  } catch {
    return "";
  }
};

/** Show HN posts from the last `days` days that link to a website of their own, most points first. */
export async function showHn(days: number, max: number, blocked: Set<string>): Promise<Prospect[]> {
  const since = Math.floor((Date.now() - days * 86_400_000) / 1000);
  const j = await json<{ hits: { objectID: string; title: string; url: string | null; points: number }[] }>(
    `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=${encodeURIComponent(`created_at_i>${since},points>2`)}&hitsPerPage=200`,
  );
  const seen = new Set<string>();
  return j.hits
    .filter((h) => h.url)
    .sort((a, b) => b.points - a.points)
    .map((h) => ({ h, domain: hostOf(h.url!) }))
    .filter(({ domain }) => domain && !neverProspect(domain) && !blocked.has(domain) && !seen.has(domain) && !!seen.add(domain))
    .slice(0, max)
    .map(({ h, domain }) => ({ domain, url: `https://${domain}/`, name: h.title.replace(/^show hn:\s*/i, "").slice(0, 120), kind: "saas" as Kind, source_ref: `https://news.ycombinator.com/item?id=${h.objectID}`, ranks: [] }));
}

export const productHuntOn = () => !!process.env.PRODUCTHUNT_TOKEN;

/** Product Hunt launches from the last `days` days, most votes first. Its `website` is a producthunt.com redirect, so
    each one is followed to the real site. */
export async function productHunt(days: number, max: number, blocked: Set<string>): Promise<Prospect[]> {
  if (!productHuntOn()) return [];
  const after = new Date(Date.now() - days * 86_400_000).toISOString();
  const query = `query($after: DateTime!) { posts(first: 40, postedAfter: $after, order: VOTES) { edges { node { name tagline url website } } } }`;
  const j = await json<{ data?: { posts?: { edges: { node: { name: string; tagline: string; url: string; website: string } }[] } } }>("https://api.producthunt.com/v2/api/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.PRODUCTHUNT_TOKEN}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query, variables: { after } }),
  });
  const nodes = (j.data?.posts?.edges ?? []).map((e) => e.node);
  const out: Prospect[] = [];
  const seen = new Set<string>();
  // One redirect lookup each, and a Worker request has about 50 subrequests: try at most max + 5.
  for (const n of nodes.slice(0, max + 5)) {
    if (out.length >= max) break;
    let site = n.website;
    try {
      const r = await safeFetch(new URL(n.website), { method: "HEAD" });
      site = r.chain.at(-1)?.url ?? n.website;
    } catch {
      continue;
    }
    const domain = hostOf(site);
    if (!domain || neverProspect(domain) || blocked.has(domain) || seen.has(domain)) continue;
    seen.add(domain);
    out.push({ domain, url: `https://${domain}/`, name: `${n.name} – ${n.tagline}`.slice(0, 120), kind: "saas", source_ref: n.url, ranks: [] });
  }
  return out;
}
