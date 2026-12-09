/* Client-safe: searches worth checking for a site. Used by keyword research (topic chips), the rank checker
   ("Try" chips) and the dashboard's "Where you rank" card. */

type SiteBits = { name: string; title: string; pages: { title: string }[] } | null;
type GscRow = { query: string; impressions: number; position: number };

/** Topic ideas from the site's own page titles: the parts that aren't the site's name, 1–5 words. */
export function topicsFrom(ctx: SiteBits): string[] {
  if (!ctx) return [];
  const name = ctx.name.toLowerCase();
  const titles = [ctx.title, ...ctx.pages.map((p) => p.title)];
  const out = new Set<string>();
  for (const t of titles) {
    for (const part of t.split(/\s[|\-–—·:]\s|,/)) {
      const p = part.replace(/\s+/g, " ").trim().toLowerCase();
      const words = p.split(" ").length;
      if (p && p !== name && !name.includes(p) && words <= 5 && p.length >= 4 && !/^(home|about( us)?|contact( us)?|blog|welcome|privacy policy|terms)$/.test(p)) out.add(p);
    }
  }
  return [...out].slice(0, 6);
}

export type Suggestion = { query: string; from: "gsc" | "site"; position?: number; impressions?: number };

/** Up to `n` searches to check: the site's top Search Console searches by impressions (leaving out searches for
    its own name, which it nearly always wins), else topics from its page titles. */
export function searchesToCheck(ctx: SiteBits, gsc: GscRow[] | null | undefined, n = 3): Suggestion[] {
  const brand = (ctx?.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (gsc?.length) {
    const by = new Map<string, { imp: number; w: number }>();
    for (const r of gsc) {
      const q = r.query.trim().toLowerCase();
      if (!q || q.length > 100) continue;
      if (brand.length >= 3 && q.replace(/[^a-z0-9]/g, "").includes(brand)) continue;
      const a = by.get(q) ?? { imp: 0, w: 0 };
      a.imp += r.impressions;
      a.w += r.position * r.impressions;
      by.set(q, a);
    }
    const top = [...by.entries()]
      .sort((a, b) => b[1].imp - a[1].imp)
      .slice(0, n)
      .map(([query, a]): Suggestion => ({ query, from: "gsc", impressions: a.imp, position: a.imp ? Math.round((a.w / a.imp) * 10) / 10 : undefined }));
    if (top.length) return top;
  }
  return topicsFrom(ctx).slice(0, n).map((query) => ({ query, from: "site" }));
}
