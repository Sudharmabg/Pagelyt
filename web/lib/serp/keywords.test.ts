import { test } from "node:test";
import assert from "node:assert/strict";
import { difficultyOf, gscRelated, intentOf, isQuestion, mergeKeywords, parseSuggest } from "./keywords";
import { cleanIdeas, ideasPrompt } from "./blog-ideas";
import { ideaMarkdown, ideaTags, type BlogIdea } from "./blog-ld";
import { NO_FEATURES, type SerpPage } from "./types";

test("intent from the words people use", () => {
  assert.equal(intentOf("teeth whitening near me"), "local");
  assert.equal(intentOf("teeth whitening cost in pune"), "buy");
  assert.equal(intentOf("best teeth whitening kit"), "compare");
  assert.equal(intentOf("whitening strips vs gel"), "compare");
  assert.equal(intentOf("how long does teeth whitening last"), "learn");
  assert.equal(intentOf("teeth whitening or veneers"), "learn");
  assert.ok(isQuestion("is teeth whitening safe"));
  assert.ok(!isQuestion("teeth whitening kit"));
});

test("autocomplete answers parse and merge without duplicates or drift", () => {
  assert.deepEqual(parseSuggest(["teeth", ["teeth whitening", "teeth braces"]]), ["teeth whitening", "teeth braces"]);
  assert.deepEqual(parseSuggest({}), []);
  const k = mergeKeywords(
    "teeth whitening",
    ["Teeth Whitening", "how teeth whitening", "teeth whitening vs", "teeth whitening cost", "teeth whitening  cost", "how long does teeth whitening last", "weather tomorrow"],
    ["teeth whitening near me"],
    ["Is teeth whitening safe?"]
  );
  assert.deepEqual(k.map((x) => x.text), ["teeth whitening near me", "teeth whitening cost", "how long does teeth whitening last", "is teeth whitening safe"]);
  assert.deepEqual(k.map((x) => x.from), ["related", "autocomplete", "autocomplete", "question"]);
  assert.equal(k[1].intent, "buy");
});

const page = (hosts: string[], titles: string[], f: Partial<SerpPage["features"]> = {}): SerpPage => ({
  engine: "google",
  organic: hosts.map((h, i) => ({ url: `https://${h}/`, host: h, title: titles[i] ?? h, snippet: "" })),
  features: { ...NO_FEATURES, ...f },
  related: [],
  fetchedAt: "2026-12-01T00:00:00.000Z",
});

test("difficulty rises with big sites, targeted titles and Google's own answers", () => {
  const small = Array.from({ length: 10 }, (_, i) => `clinic${i}.example`);
  const easy = difficultyOf("teeth whitening pune", page(small, small.map(() => "Smile clinic")));
  assert.equal(easy.label, "Easy");
  assert.match(easy.reasons[0], /No big/);
  const bigs = ["wikipedia.org", "en.wikipedia.org", "www.webmd.com", "healthline.com", "nhs.uk", "mayoclinic.org", "youtube.com", "reddit.com", "fda.gov", "clinic.example"];
  const hard = difficultyOf("teeth whitening", page(bigs, bigs.map(() => "Teeth whitening explained"), { aiOverview: true, featuredSnippet: true }));
  assert.equal(hard.label, "Hard");
  assert.ok(hard.score > easy.score);
  assert.match(hard.reasons.join(" "), /9 of the top 10 results are big/);
  assert.match(hard.reasons.join(" "), /AI Overview/);
});

test("Search Console searches containing the seed's words", () => {
  const rows = gscRelated(
    { queries: [
      { query: "teeth whitening pune", clicks: 3, impressions: 100, position: 8 },
      { query: "Teeth Whitening Pune", clicks: 1, impressions: 100, position: 12 },
      { query: "dentist pune", clicks: 9, impressions: 500, position: 4 },
      { query: "whitening strips", clicks: 0, impressions: 40, position: 30 },
    ] },
    "teeth whitening"
  );
  assert.deepEqual(rows.map((r) => r.query), ["teeth whitening pune", "whitening strips"]);
  assert.equal(rows[0].clicks, 4);
  assert.equal(rows[0].impressions, 200);
  assert.equal(rows[0].pos, 10);
});

const IDEA: BlogIdea = {
  title: "Teeth whitening cost in Pune </script>",
  angle: "a",
  keyword: "teeth whitening cost",
  intent: "buy",
  metaDescription: "Prices \"and\" what's included.",
  slug: "teeth-whitening-cost",
  outline: [{ h2: "Prices", points: ["Range"] }, { h2: "What's included", points: [] }],
  faq: [{ q: "Is it safe?", a: "Yes, when done by a dentist." }],
};

test("AI ideas are cleaned and turned into paste-ready tags", () => {
  const clean = cleanIdeas({ ideas: [{ ...IDEA, intent: "weird", slug: "", outline: [{ h2: "A", points: ["x", ""] }, { h2: "B", points: "nope" }] }, { title: "", outline: [] }, { title: "One section", outline: [{ h2: "A", points: [] }] }] });
  assert.equal(clean.length, 1);
  assert.equal(clean[0].intent, "learn");
  assert.equal(clean[0].slug, "teeth-whitening-cost-in-pune-script");
  assert.deepEqual(clean[0].outline[0].points, ["x"]);
  assert.deepEqual(clean[0].outline[1].points, []);
  assert.deepEqual(cleanIdeas(null), []);

  const tags = ideaTags(IDEA, { origin: "https://smile.example/", name: "Smile Clinic" });
  assert.match(tags, /<title>Teeth whitening cost in Pune &lt;\/script&gt;<\/title>/);
  assert.match(tags, /content="Prices &quot;and&quot; what's included\."/);
  assert.match(tags, /"@id": "https:\/\/smile\.example\/blog\/teeth-whitening-cost"/);
  assert.match(tags, /"@type": "FAQPage"/);
  assert.equal(tags.match(/<\/script>/g)?.length, 2); // the title's "</script>" is escaped inside the JSON
  assert.match(ideaMarkdown(IDEA), /^# Teeth whitening cost[\s\S]*## Prices\n- Range[\s\S]*### Is it safe\?/);
  assert.match(ideasPrompt({ seed: "x", country: "in", questions: [], top: [], related: [], site: { host: "a.com", name: "A" } }), /Country: India[\s\S]*\(not available\)/);
});
