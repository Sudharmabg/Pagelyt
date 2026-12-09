import { analyseOn, askJson } from "../google/ga4-ai";
import { live } from "../scan/store";
import { slugify, type BlogIdea, type BlogIdeas } from "./blog-ld";
import { countryOf } from "./country";
import type { KeywordReport } from "./keywords";

/* AI blog ideas for one keyword: posts built to beat what ranks on page one now. One structured OpenAI call
   (askJson, strict schema). Local development without a key or mock server: a fixed sample, marked mock. */

const RULES = `You plan blog posts for a small business website that wants to rank on Google for a search.
You get the search, the country, the site, page one of Google (titles and snippets), People also ask questions and related searches.
Write 5 post ideas that could beat page one: each covers what the top results cover, plus a clear gap they leave (a missing question, an out-of-date angle, no local detail, no prices, no comparison).
Rules:
- Plain English. No hype words (ultimate, unlock, game-changer, comprehensive, delve).
- title: under 60 characters, the main search words near the start. Don't use the site name.
- angle: one sentence: what this post does that the current page-one results don't.
- keyword: the one search it targets (the seed or a close variant from the lists given).
- intent: learn, compare, buy or local.
- metaDescription: 120 to 155 characters, specific, with a reason to click.
- slug: short, lower case, hyphens.
- outline: 5 to 8 sections; h2 is a heading people would scan for; points are 2 to 4 short notes on what to say (facts to include, examples, numbers to look up). Answer the People also ask questions inside the outline.
- faq: 3 to 5 real questions from the lists given, each with a direct 1 to 2 sentence answer. Don't invent prices, laws or medical facts: say what the reader should check instead.
- Don't copy any title from page one.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ideas"],
  properties: {
    ideas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "angle", "keyword", "intent", "metaDescription", "slug", "outline", "faq"],
        properties: {
          title: { type: "string" },
          angle: { type: "string" },
          keyword: { type: "string" },
          intent: { type: "string", enum: ["learn", "compare", "buy", "local"] },
          metaDescription: { type: "string" },
          slug: { type: "string" },
          outline: {
            type: "array",
            items: { type: "object", additionalProperties: false, required: ["h2", "points"], properties: { h2: { type: "string" }, points: { type: "array", items: { type: "string" } } } },
          },
          faq: {
            type: "array",
            items: { type: "object", additionalProperties: false, required: ["q", "a"], properties: { q: { type: "string" }, a: { type: "string" } } },
          },
        },
      },
    },
  },
};

export type IdeasInput = Pick<KeywordReport, "seed" | "country" | "questions" | "top"> & { related: string[]; site: { host: string; name: string } };

export function ideasPrompt(i: IdeasInput): string {
  return [
    `Search: ${i.seed}`,
    `Country: ${countryOf(i.country).name}`,
    `Site: ${i.site.name} (${i.site.host})`,
    "",
    "Page one of Google now:",
    ...(i.top.length ? i.top.slice(0, 10).map((t) => `${t.pos}. ${t.title} (${t.host}): ${t.snippet}`) : ["(not available)"]),
    "",
    "People also ask:",
    ...(i.questions.length ? i.questions.slice(0, 12).map((q) => `- ${q}`) : ["(none)"]),
    "",
    "Related searches:",
    ...(i.related.length ? i.related.slice(0, 25).map((q) => `- ${q}`) : ["(none)"]),
  ].join("\n");
}

const cut = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const INTENTS = new Set(["learn", "compare", "buy", "local"]);

/** Keeps only complete ideas and trims every field to a sane length. */
export function cleanIdeas(raw: unknown): BlogIdea[] {
  const list = (raw as { ideas?: unknown })?.ideas;
  if (!Array.isArray(list)) return [];
  return list
    .map((x): BlogIdea | null => {
      const o = x as Record<string, unknown>;
      const title = cut(o.title, 90);
      const outline = (Array.isArray(o.outline) ? o.outline : [])
        .map((s) => ({ h2: cut((s as { h2?: unknown }).h2, 120), points: (Array.isArray((s as { points?: unknown }).points) ? ((s as { points: unknown[] }).points) : []).map((p) => cut(p, 240)).filter(Boolean).slice(0, 6) }))
        .filter((s) => s.h2)
        .slice(0, 10);
      if (!title || outline.length < 2) return null;
      return {
        title,
        angle: cut(o.angle, 300),
        keyword: cut(o.keyword, 100),
        intent: (INTENTS.has(String(o.intent)) ? o.intent : "learn") as BlogIdea["intent"],
        metaDescription: cut(o.metaDescription, 170),
        slug: slugify(cut(o.slug, 80) || title),
        outline,
        faq: (Array.isArray(o.faq) ? o.faq : []).map((f) => ({ q: cut((f as { q?: unknown }).q, 200), a: cut((f as { a?: unknown }).a, 500) })).filter((f) => f.q && f.a).slice(0, 6),
      };
    })
    .filter((x): x is BlogIdea => !!x)
    .slice(0, 6);
}

export const ideasOn = () => analyseOn() || !live();

export async function blogIdeas(i: IdeasInput): Promise<BlogIdeas> {
  if (!analyseOn()) return { ideas: sampleIdeas(i), model: "sample", mock: true };
  const { json, model } = await askJson(RULES, ideasPrompt(i), "blog_ideas", SCHEMA);
  const ideas = cleanIdeas(json);
  if (!ideas.length) throw new Error("No usable ideas in the answer");
  return { ideas, model };
}

/** Local development only (no OpenAI key, no mock server): a fixed example so the page can be tried. */
function sampleIdeas(i: IdeasInput): BlogIdea[] {
  const s = i.seed;
  return [0, 1, 2].map((n) => ({
    title: [`${s}: what it costs and what to expect`, `${s} vs the alternatives, compared`, `How to choose ${s} near you`][n],
    angle: "Sample idea for local development: add an OpenAI key to get real ones.",
    keyword: s,
    intent: (["buy", "compare", "local"] as const)[n],
    metaDescription: `A plain-English guide to ${s}: prices, what happens step by step, and the questions to ask before you book.`.slice(0, 155),
    slug: slugify(`${s} guide ${n + 1}`),
    outline: [
      { h2: `What is ${s}?`, points: ["One-paragraph answer", "Who it suits"] },
      { h2: "What it costs", points: ["Typical price range (check local prices)", "What changes the price"] },
      { h2: "Step by step", points: ["What happens before, during and after"] },
    ],
    faq: (i.questions.length ? i.questions : [`Is ${s} worth it?`]).slice(0, 3).map((q) => ({ q, a: "A short, direct answer goes here." })),
  }));
}
