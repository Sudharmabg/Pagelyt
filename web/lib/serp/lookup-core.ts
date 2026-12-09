import type { Engine, Organic } from "./types";

/* Client-safe part of the page lookup (lookup.ts): types, page matching and the title / snippet comparison. */

export type PageMeta = { url: string; ok: boolean; status: number | null; title: string; description: string; h1: string; ogTitle: string; noindex: boolean; canonical: string | null; error?: string };

export type TitleVerdict = "same" | "brand-added" | "cut" | "rewritten";
export type DescVerdict = "same" | "partial" | "replaced" | "no-meta";
export type SnippetCompare = {
  title: TitleVerdict;
  /** Where Google's title seems to come from when it was rewritten. */
  titleFrom: "h1" | "og:title" | null;
  description: DescVerdict;
  notes: { tone: "ok" | "warn" | "bad"; text: string }[];
};

export type LookupReport = {
  url: string;
  host: string;
  country: string;
  engine: Engine;
  /** Google's result for this exact page, if it showed up. */
  result: Organic | null;
  /** Other pages of the site in the same results (up to 10). */
  others: Organic[];
  meta: PageMeta;
  compare: SnippetCompare | null;
  fetchedAt: string;
  stale: boolean;
};

/** Same page whatever the scheme, "www.", trailing slash or #fragment. */
export function samePage(a: string, b: string): boolean {
  const k = (u: string) => {
    try {
      const x = new URL(u);
      return `${x.hostname.toLowerCase().replace(/^www\./, "")}${x.pathname.replace(/\/+$/, "") || "/"}${x.search}`;
    } catch {
      return u.toLowerCase();
    }
  };
  return k(a) === k(b);
}

/** The `site:` search for a page: the host for a homepage, host + path for any other page. */
export function siteQuery(u: URL): string {
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "");
  return `site:${host}${path}`;
}

const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
const noDots = (s: string) => s.replace(/\s*(\.\.\.|…)\s*$/, "").replace(/^\s*(\.\.\.|…)\s*/, "").trim();
/** Google often starts a snippet with a date: "3 Mar 2024 — …" or "Mar 3, 2024 · …". */
const noDate = (s: string) => s.replace(/^[A-Za-z0-9 ,.]{6,20}\s[—·-]\s/, "");
const words = (s: string) => clean(s).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
/** Share of a's words that are in b. */
const overlap = (a: string, b: string) => {
  const wa = words(a);
  if (!wa.length) return 0;
  const wb = new Set(words(b));
  return wa.filter((w) => wb.has(w)).length / wa.length;
};

export function compareSnippet(meta: Pick<PageMeta, "title" | "description" | "h1" | "ogTitle">, shown: { title: string; snippet: string }): SnippetCompare {
  const notes: SnippetCompare["notes"] = [];
  const pt = clean(meta.title);
  const st = clean(shown.title);
  const stCore = clean(noDots(shown.title));
  let title: TitleVerdict;
  let titleFrom: SnippetCompare["titleFrom"] = null;
  if (pt && st === pt) title = "same";
  else if (pt && stCore !== st && pt.startsWith(stCore)) title = "cut";
  else if (pt && st.startsWith(pt) && st.length > pt.length) title = "brand-added";
  else {
    title = "rewritten";
    if (meta.h1 && overlap(meta.h1, shown.title) >= 0.8) titleFrom = "h1";
    else if (meta.ogTitle && overlap(meta.ogTitle, shown.title) >= 0.8) titleFrom = "og:title";
  }

  if (title === "same") notes.push({ tone: "ok", text: "Google shows your title exactly as you wrote it." });
  else if (title === "brand-added") notes.push({ tone: "ok", text: "Google shows your title and adds your site's name. That's normal and usually helps." });
  else if (title === "cut") notes.push({ tone: "warn", text: `Google cuts your title off (${meta.title.length} characters). Keep the important words in the first 50 to 60 characters.` });
  else if (!pt) notes.push({ tone: "bad", text: "Your page has no title tag, so Google writes its own." });
  else
    notes.push({
      tone: "bad",
      text: `Google replaced your title${titleFrom === "h1" ? " with your main heading (H1)" : titleFrom === "og:title" ? " with your og:title" : ""}. It does this when a title is vague, stuffed with keywords, the same as other pages, or doesn't match what the page is about. Make the title describe this page in plain words${titleFrom ? `, close to the ${titleFrom === "h1" ? "H1" : "og:title"} Google preferred` : ""}.`,
    });

  let description: DescVerdict;
  const md = meta.description.trim();
  const sn = noDots(noDate(shown.snippet));
  if (!md) description = "no-meta";
  else if (clean(md).includes(clean(sn).slice(0, 80)) || clean(sn).includes(clean(md).slice(0, 80))) description = "same";
  else if (overlap(sn, md) >= 0.5) description = "partial";
  else description = "replaced";

  if (description === "same") notes.push({ tone: "ok", text: "Google uses your meta description as the snippet." });
  else if (description === "partial") notes.push({ tone: "warn", text: "Google mixes your meta description with text from the page. It does this when the description only partly answers the search." });
  else if (description === "no-meta") notes.push({ tone: "warn", text: "Your page has no meta description, so Google picks text from the page. Write one of 120 to 155 characters that says what the page offers." });
  else notes.push({ tone: "warn", text: "Google ignores your meta description and shows text from the page instead. Rewrite it to match what people search for to reach this page. (Google may still pick page text for some searches; that's normal.)" });

  return { title, titleFrom, description, notes };
}

