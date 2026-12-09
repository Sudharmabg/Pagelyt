import { normaliseUrl, safeFetch } from "../scan/fetcher";
import { lighten, loadFast } from "../scan/html";
import { ldNodes } from "../scan/seo-deep";

/* "Why they rank above you": a light read of the owner's page and the top results for one search (one fetch each,
   no browser), and plain-English points where the owner's page differs from most of them.
   signalsOf and gapPoints are pure (tested in gap.test.ts). */

export type Signals = {
  url: string;
  host: string;
  ok: boolean;
  error?: string;
  title: string;
  /** Every main word of the search appears in the title / the H1. */
  titleMatch: boolean;
  h1Match: boolean;
  h1: string;
  description: boolean;
  words: number;
  /** H2 and H3 headings. */
  headings: number;
  schema: string[];
  https: boolean;
  /** Images without alt text, and all images. */
  noAlt: number;
  images: number;
  /** Size of the HTML in KB. */
  kb: number;
};

export type GapPoint = { tone: "bad" | "warn" | "ok"; text: string };

const STOP = new Set(["a", "an", "the", "and", "or", "of", "for", "in", "on", "to", "at", "by", "with", "near", "me", "my", "is", "are", "best", "top", "vs", "how", "what", "who", "where", "why", "do", "does", "can", "i", "you", "your"]);

/** The words of a search that matter for matching (no stop words, light plural folding). */
export function mainWords(query: string): string[] {
  return [...new Set(query.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map(fold))];
}
const fold = (w: string) => (w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

export function matches(text: string, words: string[]): boolean {
  if (!words.length) return false;
  const have = new Set(mainWords(text));
  const flat = text.toLowerCase();
  return words.every((w) => have.has(w) || flat.includes(w));
}

const FAILED = (url: string, error: string): Signals => ({ url, host: hostOf(url), ok: false, error, title: "", titleMatch: false, h1Match: false, h1: "", description: false, words: 0, headings: 0, schema: [], https: url.startsWith("https://"), noAlt: 0, images: 0, kb: 0 });

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
}

export function signalsOf(html: string, url: string, query: string): Signals {
  const kb = Math.round(html.length / 1024);
  const $ = loadFast(lighten(html.slice(0, 2_000_000)));
  const words = mainWords(query);
  const title = $("title").first().text().replace(/\s+/g, " ").trim();
  const h1 = $("h1").first().text().replace(/\s+/g, " ").trim();
  const schema = [...new Set(ldNodes($).flatMap((n) => (Array.isArray(n["@type"]) ? n["@type"] : [n["@type"]]).map(String)))].slice(0, 12);
  $("script, style, noscript, svg, template").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  const imgs = $("img");
  return {
    url,
    host: hostOf(url),
    ok: true,
    title: title.slice(0, 160),
    titleMatch: matches(title, words),
    h1: h1.slice(0, 160),
    h1Match: matches(h1, words),
    description: !!$('meta[name="description" i]').attr("content")?.trim(),
    words: text ? text.split(" ").length : 0,
    headings: $("h2, h3").length,
    schema,
    https: url.startsWith("https://"),
    noAlt: imgs.filter((_, el) => !($(el).attr("alt") ?? "").trim() && $(el).attr("role") !== "presentation" && $(el).attr("alt") !== "").length,
    images: imgs.length,
    kb,
  };
}

export async function pageSignals(raw: string, query: string): Promise<Signals> {
  const u = normaliseUrl(raw.slice(0, 2048));
  if (!u) return FAILED(raw.slice(0, 200), "Not a public address.");
  try {
    const r = await safeFetch(u);
    if (r.status >= 400) return FAILED(r.url || u.href, `Answered ${r.status}`);
    if (!/html/i.test(String(r.headers["content-type"] ?? "html"))) return FAILED(u.href, "Not an HTML page");
    return signalsOf(r.body, r.url || u.href, query);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return FAILED(u.href, /timed out/i.test(msg) ? "Took too long to answer" : /Blocked/.test(msg) ? "Not publicly reachable" : "Couldn't be read");
  }
}

/** Schema types worth having for a search, and how to say them. */
const RICH: [RegExp, string][] = [
  [/^FAQPage$/, "FAQ markup"],
  [/^HowTo$/, "HowTo markup"],
  [/^(Product|Offer)$/, "Product markup"],
  [/^(AggregateRating|Review)$/, "review stars markup"],
  [/^(LocalBusiness|Dentist|Restaurant|Store|MedicalBusiness|ProfessionalService|HomeAndConstructionBusiness|LegalService|AutomotiveBusiness|HealthAndBeautyBusiness|FoodEstablishment|LodgingBusiness)$/, "local business markup"],
  [/^(Article|BlogPosting|NewsArticle)$/, "article markup"],
  [/^BreadcrumbList$/, "breadcrumb markup"],
];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};
const fmt = (n: number) => n.toLocaleString("en-US");

/** Where the owner's page differs from most of the top results, biggest gaps first, then what it already does well. */
export function gapPoints(me: Signals, rivals: Signals[], query: string): GapPoint[] {
  const them = rivals.filter((r) => r.ok);
  if (!me.ok || !them.length) return [];
  const n = them.length;
  const most = (k: number) => k >= Math.max(1, Math.ceil(n / 2));
  const out: GapPoint[] = [];
  const good: GapPoint[] = [];
  const q = `"${query.trim()}"`;

  const tCount = them.filter((r) => r.titleMatch).length;
  if (!me.titleMatch && most(tCount)) out.push({ tone: "bad", text: `${tCount} of ${n} top results use the words of ${q} in their title; yours doesn't. Put the search's main words near the start of your title.` });
  else if (me.titleMatch) good.push({ tone: "ok", text: `Your title uses the words people search for.` });

  const hCount = them.filter((r) => r.h1Match).length;
  if (!me.h1Match && most(hCount)) out.push({ tone: "bad", text: `${hCount} of ${n} top results repeat the search in their main heading (H1); ${me.h1 ? `yours says "${me.h1.slice(0, 70)}"` : "your page has no H1"}.` });

  const mw = median(them.map((r) => r.words));
  if (mw >= 300 && me.words < mw * 0.6) out.push({ tone: "warn", text: `Top results have about ${fmt(Math.round(mw / 50) * 50)} words; your page has ${fmt(me.words)}. A fuller answer to the search usually ranks better.` });
  else if (mw && me.words >= mw) good.push({ tone: "ok", text: `Your page has as much content as most top results (${fmt(me.words)} words).` });

  const mh = median(them.map((r) => r.headings));
  if (mh >= 4 && me.headings + 3 <= mh) out.push({ tone: "warn", text: `Top results split their content under about ${mh} subheadings (H2/H3); yours has ${me.headings}. Clear sections help Google and readers find each answer.` });

  for (const [re, label] of RICH) {
    const k = them.filter((r) => r.schema.some((t) => re.test(t))).length;
    const mine = me.schema.some((t) => re.test(t));
    if (!mine && most(k)) out.push({ tone: "warn", text: `${k} of ${n} top results have ${label}; your page doesn't.` });
    else if (mine && k < n) good.push({ tone: "ok", text: `You have ${label}, which ${n - k} of ${n} top results don't.` });
  }

  if (!me.description && them.filter((r) => r.description).length >= Math.ceil(n / 2)) out.push({ tone: "warn", text: "Your page has no meta description, so Google picks its own snippet text." });
  if (!me.https && them.some((r) => r.https)) out.push({ tone: "bad", text: "Your page isn't on HTTPS; the top results are." });
  if (me.images >= 3 && me.noAlt / me.images > 0.5) out.push({ tone: "warn", text: `${me.noAlt} of your ${me.images} images have no alt text, so Google can't tell what they show.` });
  if (me.kb > 600 && me.kb > median(them.map((r) => r.kb)) * 2) out.push({ tone: "warn", text: `Your page's HTML is ${fmt(me.kb)} KB, more than twice the top results'. Heavy pages load slower on phones.` });

  return [...out, ...good.slice(0, 3)];
}
