import { NO_FEATURES, PAGE_SIZE, type Engine, type SerpPage, type SerpRequest } from "./types";

/* The search-results providers, each used only within its free monthly allowance (see quota.ts).
   Order: Bright Data, SerpApi (both return Google's results), then Brave (its own index, a backup).
   Keys are Worker secrets; a provider without a key is skipped. The parsers are pure so they can be tested. */

export type ProviderId = "brightdata" | "serpapi" | "brave";

export type Provider = {
  id: ProviderId;
  name: string;
  engine: Engine;
  /** Free searches a month (env override, e.g. SERP_LIMIT_SERPAPI=250). */
  limit: () => number;
  ready: () => boolean;
  fetchPage: (r: SerpRequest) => Promise<SerpPage>;
};

const env = (k: string) => process.env[k]?.trim() || "";
const num = (k: string, d: number) => {
  const n = Number(env(k));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : d;
};

type J = Record<string, unknown>;
const arr = (v: unknown): J[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as J[]) : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v && typeof v === "object");

export function hostOf(u: string): string {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function organicOf(rows: J[], link: string, title: string, snippet: string): SerpPage["organic"] {
  const out: SerpPage["organic"] = [];
  for (const r of rows) {
    const url = str(r[link]);
    if (!/^https?:\/\//i.test(url)) continue;
    out.push({ url, host: hostOf(url), title: str(r[title]).slice(0, 200), snippet: str(r[snippet]).slice(0, 320) });
  }
  return out.slice(0, PAGE_SIZE);
}

const questionsOf = (rows: J[], key: string) => rows.map((r) => str(r[key]).trim()).filter(Boolean).slice(0, 8);

/** SerpApi (engine=google) JSON. */
export function parseSerpApi(j: J): Omit<SerpPage, "fetchedAt"> {
  const local = j.local_results;
  return {
    engine: "google",
    organic: organicOf(arr(j.organic_results), "link", "title", "snippet"),
    features: {
      featuredSnippet: has(j.answer_box) || has(j.featured_snippet),
      questions: questionsOf(arr(j.related_questions), "question"),
      localPack: has(local) || has(j.local_map),
      aiOverview: has(j.ai_overview),
      videos: has(j.inline_videos) || has(j.video_results),
    },
    related: arr(j.related_searches).map((r) => str(r.query).trim()).filter(Boolean).slice(0, 10),
  };
}

/** Bright Data SERP API, parsed JSON (brd_json=1). Field names vary a little between result types, so read both. */
export function parseBrightData(j: J): Omit<SerpPage, "fetchedAt"> {
  return {
    engine: "google",
    organic: organicOf(arr(j.organic), "link", "title", "description"),
    features: {
      featuredSnippet: has(j.featured_snippet) || has(j.snippet) || has(j.answer_box),
      questions: questionsOf(arr(j.people_also_ask), "question"),
      localPack: has(j.snack_pack) || has(j.local) || has(j.local_pack),
      aiOverview: has(j.ai_overview),
      videos: has(j.videos),
    },
    related: arr(j.related).map((r) => str(r.text || r.query).trim()).filter(Boolean).slice(0, 10),
  };
}

/** Brave Search web results. */
export function parseBrave(j: J): Omit<SerpPage, "fetchedAt"> {
  const web = (j.web ?? {}) as J;
  const faq = (j.faq ?? {}) as J;
  const videos = (j.videos ?? {}) as J;
  return {
    engine: "brave",
    organic: organicOf(arr(web.results), "url", "title", "description").map((o) => ({ ...o, title: strip(o.title), snippet: strip(o.snippet) })),
    features: { ...NO_FEATURES, questions: questionsOf(arr(faq.results), "question"), localPack: has(j.locations), videos: has(videos.results) },
    related: [],
  };
}

/** Brave puts <strong> around matched words. */
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export class ProviderError extends Error {
  provider: ProviderId;
  status: number;
  constructor(provider: ProviderId, status: number, msg: string) {
    super(msg);
    this.provider = provider;
    this.status = status;
  }
}

async function getJson(id: ProviderId, url: string, init: RequestInit): Promise<J> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    const text = await r.text();
    if (!r.ok) throw new ProviderError(id, r.status, `${id} ${r.status}: ${text.slice(0, 160)}`);
    const j = JSON.parse(text) as J;
    if (typeof j.error === "string" && j.error) throw new ProviderError(id, 502, `${id}: ${j.error.slice(0, 160)}`);
    return j;
  } finally {
    clearTimeout(t);
  }
}

const googleUrl = (r: SerpRequest) =>
  `https://www.google.com/search?${new URLSearchParams({ q: r.q, gl: r.country, hl: r.lang, start: String(r.page * PAGE_SIZE), num: String(PAGE_SIZE), pws: "0" })}`;

export const PROVIDERS: Provider[] = [
  {
    id: "brightdata",
    name: "Bright Data",
    engine: "google",
    limit: () => num("SERP_LIMIT_BRIGHTDATA", 5000),
    ready: () => !!(env("BRIGHTDATA_API_KEY") && env("BRIGHTDATA_SERP_ZONE")),
    async fetchPage(r) {
      const j = await getJson("brightdata", "https://api.brightdata.com/request", {
        method: "POST",
        headers: { authorization: `Bearer ${env("BRIGHTDATA_API_KEY")}`, "content-type": "application/json" },
        body: JSON.stringify({ zone: env("BRIGHTDATA_SERP_ZONE"), url: `${googleUrl(r)}&brd_json=1`, format: "raw" }),
      });
      return { ...parseBrightData(j), fetchedAt: new Date().toISOString() };
    },
  },
  {
    id: "serpapi",
    name: "SerpApi",
    engine: "google",
    limit: () => num("SERP_LIMIT_SERPAPI", 250),
    ready: () => !!env("SERPAPI_KEY"),
    async fetchPage(r) {
      const qs = new URLSearchParams({ engine: "google", q: r.q, gl: r.country, hl: r.lang, start: String(r.page * PAGE_SIZE), num: String(PAGE_SIZE), api_key: env("SERPAPI_KEY") });
      const j = await getJson("serpapi", `https://serpapi.com/search.json?${qs}`, { headers: { accept: "application/json" } });
      return { ...parseSerpApi(j), fetchedAt: new Date().toISOString() };
    },
  },
  {
    id: "brave",
    name: "Brave Search",
    engine: "brave",
    limit: () => num("SERP_LIMIT_BRAVE", 1000),
    ready: () => !!env("BRAVE_SEARCH_KEY"),
    async fetchPage(r) {
      const qs = new URLSearchParams({ q: r.q, country: r.country.toUpperCase(), search_lang: r.lang.split("-")[0], count: String(PAGE_SIZE), offset: String(r.page) });
      const j = await getJson("brave", `https://api.search.brave.com/res/v1/web/search?${qs}`, { headers: { accept: "application/json", "x-subscription-token": env("BRAVE_SEARCH_KEY") } });
      return { ...parseBrave(j), fetchedAt: new Date().toISOString() };
    },
  },
];

/** Local development with no keys: made-up results so the tool can be tried. Never used when Supabase is on.
    A `site:` search returns that page first (hosts starting "missing" leave it out, to try the not-found view). */
export function mockPage(r: SerpRequest): SerpPage {
  const site = /^site:(\S+)$/.exec(r.q.trim());
  if (site) {
    // A `site:` search: the page itself first (Google tends to add the site's name to the title), then a few others.
    const [host, ...rest] = site[1].split("/");
    const path = rest.length ? `/${rest.join("/")}` : "/";
    const paths = [path, "/about", "/services", "/contact", "/blog"].filter((p, i, a) => a.indexOf(p) === i);
    return {
      engine: "google",
      organic: (host.startsWith("missing") ? paths.slice(1) : paths).map((p) => ({ url: `https://${host}${p}`, host, title: p === path ? `Sample page title – ${host}` : `${p.slice(1)} | ${host}`, snippet: "Sample snippet text Google picked from the page, for testing without a search provider…" })),
      features: NO_FEATURES,
      related: [],
      fetchedAt: new Date().toISOString(),
    };
  }
  const words = r.q.toLowerCase().split(/\s+/).filter(Boolean);
  const slug = words.join("-").slice(0, 40) || "search";
  const hosts = ["bigdirectory.example", "wikipedia.org", "rival-one.example", "rival-two.example", "news-site.example", "rival-three.example", "forum.example", "guide-hub.example", "rival-four.example", "listings.example"];
  return {
    engine: "google",
    organic: hosts.map((h, i) => {
      const host = r.page === 0 ? h : `p${r.page + 1}-${h}`;
      return { url: `https://${host}/${slug}`, host, title: `${r.q} – result ${r.page * PAGE_SIZE + i + 1}`, snippet: `Sample result about ${r.q} for testing the rank checker without a search provider.` };
    }),
    features: r.page === 0 ? { featuredSnippet: true, questions: [`What is ${r.q}?`, `How much does ${r.q} cost?`], localPack: words.length > 2, aiOverview: true, videos: false } : NO_FEATURES,
    related: r.page === 0 ? [`${r.q} near me`, `best ${r.q}`, `${r.q} price`] : [],
    fetchedAt: new Date().toISOString(),
  };
}
