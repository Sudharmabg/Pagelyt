import { cacheGet, cachePut, isFresh, searchPage } from "./index";
import { countryOf } from "./country";
import { mainWords, matches } from "./gap";
import type { SerpPage } from "./types";

/* Keyword research for one seed search, free:
   - what people type after (and before) it, from Google's autocomplete (no key; about 10 requests, cached 7 days);
   - People also ask and related searches from page one (1 search from the free allowance, shared with the rank
     checker's cache);
   - our own difficulty estimate from who holds page one and what else Google puts there;
   - each keyword's likely intent, and groups (questions, comparisons, buying, local).
   The grouping, intent and difficulty functions are pure (tested in keywords.test.ts). */

export type Intent = "learn" | "compare" | "buy" | "local";
export type Keyword = { text: string; intent: Intent; from: "autocomplete" | "related" | "question" };
export type Difficulty = { score: number; label: "Easy" | "Medium" | "Hard"; reasons: string[] };
export type KeywordReport = {
  seed: string;
  country: string;
  keywords: Keyword[];
  questions: string[];
  difficulty: Difficulty | null;
  /** Page one titles and hosts, for the AI blog ideas and the "who ranks" list. */
  top: { pos: number; title: string; host: string; url: string; snippet: string }[];
  features: SerpPage["features"] | null;
  fetchedAt: string | null;
  stale: boolean;
  /** Why page one is missing (quota used up, not set up), when it is. */
  serpNote: string | null;
  engine: SerpPage["engine"] | null;
};

/* ---------- intent and groups ---------- */
const BUY = /\b(buy|price|prices|pricing|cost|costs|cheap|cheapest|deal|deals|discount|coupon|hire|book|booking|order|quote|for sale|subscription|free trial|fees?|rates?)\b/;
const COMPARE = /\b(best|top|vs|versus|review|reviews|compare|comparison|alternative|alternatives)\b/;
const LOCAL = /\b(near me|nearby|in my area|open now|directions)\b/;
const LEARN = /^(how|what|why|when|where|who|which|is|are|can|does|do|should|will)\b|\b(guide|tutorial|meaning|definition|examples?|ideas|tips|steps|benefits|side effects)\b/;

export function intentOf(text: string): Intent {
  const t = text.toLowerCase();
  if (LOCAL.test(t)) return "local";
  if (BUY.test(t)) return "buy";
  if (COMPARE.test(t)) return "compare";
  if (LEARN.test(t)) return "learn";
  return "learn";
}

export const isQuestion = (t: string) => /^(how|what|why|when|where|who|which|is|are|can|does|do|should|will)\b/i.test(t.trim()) || t.trim().endsWith("?");

/** Lower case, single spaces, no trailing punctuation: for removing duplicates. */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[?.!]+$/, "").trim();

const PREFIX = ["", "how ", "what ", "why ", "best ", "is ", "can "];
const SUFFIX = [" for", " vs", " near", " cost", " without"];

/** Merges the sources into one list: no duplicates, not the seed itself, only ones that keep the seed's topic. */
export function mergeKeywords(seed: string, auto: string[], related: string[], questions: string[]): Keyword[] {
  // The seed itself, and our own autocomplete prompts coming back unchanged ("how teeth whitening").
  const s = norm(seed);
  // "best …" and "… cost" are real searches; "how …" or "… vs" on their own are not.
  const seen = new Set([s, ...["how ", "what ", "why ", "is ", "can "].map((p) => norm(p + s)), ...[" for", " vs", " near", " without"].map((x) => norm(s + x))]);
  const words = mainWords(seed);
  // Keep a suggestion when it shares at least one main word with the seed (autocomplete can drift off topic).
  const onTopic = (t: string) => !words.length || words.some((w) => mainWords(t).includes(w) || t.toLowerCase().includes(w));
  const out: Keyword[] = [];
  const add = (text: string, from: Keyword["from"]) => {
    const k = norm(text);
    if (!k || k.length > 120 || seen.has(k) || !onTopic(k)) return;
    seen.add(k);
    out.push({ text: k, intent: intentOf(k), from });
  };
  related.forEach((t) => add(t, "related"));
  auto.forEach((t) => add(t, "autocomplete"));
  questions.forEach((t) => add(t, "question"));
  return out.slice(0, 80);
}

/* ---------- difficulty ---------- */
/** Sites that win almost any search they compete in. */
const BIG = new Set([
  "wikipedia.org", "amazon.com", "amazon.in", "amazon.co.uk", "youtube.com", "reddit.com", "quora.com", "facebook.com", "instagram.com", "linkedin.com", "pinterest.com", "x.com", "twitter.com",
  "forbes.com", "nytimes.com", "theguardian.com", "bbc.co.uk", "bbc.com", "cnn.com", "healthline.com", "webmd.com", "mayoclinic.org", "clevelandclinic.org", "nhs.uk", "medicalnewstoday.com",
  "yelp.com", "tripadvisor.com", "tripadvisor.in", "justdial.com", "practo.com", "indeed.com", "glassdoor.com", "investopedia.com", "nerdwallet.com", "apple.com", "microsoft.com", "google.com",
  "github.com", "stackoverflow.com", "medium.com", "hubspot.com", "shopify.com", "etsy.com", "ebay.com", "walmart.com", "flipkart.com", "booking.com", "zillow.com", "imdb.com", "britannica.com",
]);
const isBig = (host: string) => {
  const h = host.toLowerCase().replace(/^www\./, "");
  return BIG.has(h) || [...BIG].some((b) => h.endsWith(`.${b}`)) || /\.(gov|edu|ac|nic)(\.[a-z]{2})?$/.test(h) || /\.gov\.[a-z]{2}$/.test(h);
};

/** Our own 0–100 estimate from page one alone: how many results are from big sites, how many pages are built for
    this exact search, and how much of the page Google fills with its own answers. Not Google's number. */
export function difficultyOf(seed: string, page: SerpPage): Difficulty {
  const top = page.organic.slice(0, 10);
  const words = mainWords(seed);
  const big = top.filter((o) => isBig(o.host)).length;
  const targeted = top.filter((o) => matches(o.title, words)).length;
  const f = page.features;
  let score = Math.min(50, big * 7) + Math.min(30, targeted * 3);
  if (f.aiOverview) score += 8;
  if (f.featuredSnippet) score += 6;
  if (f.localPack) score += 3;
  if (top.length < 10) score -= 10;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const reasons: string[] = [];
  reasons.push(big ? `${big} of the top ${top.length} results are big, well-known sites` : `No big, well-known sites on page one`);
  reasons.push(`${targeted} of ${top.length} page-one titles are written for this exact search`);
  if (f.aiOverview) reasons.push("Google shows an AI Overview, which takes clicks from every result");
  if (f.featuredSnippet) reasons.push("A featured snippet answers it at the top of the page");
  if (f.localPack) reasons.push("Map results appear, so a Google Business Profile matters here");
  return { score, label: score < 35 ? "Easy" : score < 65 ? "Medium" : "Hard", reasons };
}

/* ---------- autocomplete ---------- */

/** Google's suggestions for one text ("firefox" client: a plain JSON array). */
export function parseSuggest(j: unknown): string[] {
  return Array.isArray(j) && Array.isArray(j[1]) ? (j[1] as unknown[]).map(String).filter(Boolean).slice(0, 10) : [];
}

async function suggestOne(q: string, country: string, lang: string): Promise<string[]> {
  const key = ["ac", country, lang, q.toLowerCase()].join("|");
  const hit = await cacheGet<string[]>(key);
  if (hit && isFresh(hit)) return hit.data;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`https://suggestqueries.google.com/complete/search?${new URLSearchParams({ client: "firefox", q, hl: lang, gl: country })}`, { signal: ctl.signal, headers: { accept: "application/json" } });
    if (!r.ok) return hit?.data ?? [];
    const list = parseSuggest(JSON.parse(new TextDecoder("utf-8").decode(await r.arrayBuffer())));
    await cachePut(key, list);
    return list;
  } catch {
    return hit?.data ?? [];
  } finally {
    clearTimeout(t);
  }
}

export async function suggestions(seed: string, country: string): Promise<string[]> {
  const lang = countryOf(country).lang;
  const asks = [...PREFIX.map((p) => p + seed), ...SUFFIX.map((s) => seed + s)];
  const lists = await Promise.all(asks.map((q) => suggestOne(q, country, lang)));
  return lists.flat();
}

/* ---------- the report ---------- */
export async function keywordReport(seed: string, country: string): Promise<KeywordReport> {
  const lang = countryOf(country).lang;
  const [auto, serp] = await Promise.all([
    suggestions(seed, country),
    searchPage({ q: seed, country, lang, page: 0 }).then(
      (r) => ({ ok: true as const, ...r }),
      (e: unknown) => ({ ok: false as const, note: e instanceof Error ? e.message : "Page one isn't available right now." })
    ),
  ]);
  const page = serp.ok ? serp.page : null;
  const questions = [...new Set([...(page?.features.questions ?? []), ...auto.filter(isQuestion)].map((q) => q.trim()))].slice(0, 12);
  return {
    seed,
    country,
    keywords: mergeKeywords(seed, auto, page?.related ?? [], page?.features.questions ?? []),
    questions,
    difficulty: page && page.organic.length ? difficultyOf(seed, page) : null,
    top: (page?.organic ?? []).slice(0, 10).map((o, i) => ({ pos: i + 1, title: o.title, host: o.host, url: o.url, snippet: o.snippet })),
    features: page?.features ?? null,
    fetchedAt: page?.fetchedAt ?? null,
    stale: serp.ok ? serp.stale : false,
    serpNote: serp.ok ? null : serp.note,
    engine: page?.engine ?? null,
  };
}

/** Searches the site already shows up for that contain the seed's main words, from its cached Search Console data. */
export function gscRelated(d: { queries: { query: string; clicks: number; impressions: number; position: number }[] }, seed: string) {
  const words = mainWords(seed);
  const m = new Map<string, { query: string; clicks: number; impressions: number; pos: number }>();
  for (const r of d.queries) {
    if (!words.length || !words.some((w) => r.query.toLowerCase().includes(w))) continue;
    const k = norm(r.query);
    const x = m.get(k) ?? { query: k, clicks: 0, impressions: 0, pos: 0 };
    x.pos = (x.pos * x.impressions + r.position * r.impressions) / Math.max(1, x.impressions + r.impressions);
    x.clicks += r.clicks;
    x.impressions += r.impressions;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.impressions - a.impressions).slice(0, 15).map((x) => ({ ...x, pos: Math.round(x.pos * 10) / 10 }));
}
