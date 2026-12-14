/* The four live-Google tools' explainers: 3–4 plain lines on what each does, how to use it and what you get back.
   Shown under the tab in the dashboard's Google rankings area and above the tool on /tools/<slug>. Server-safe. */

export const RANK_ABOUT: Record<string, string[]> = {
  "google-rank-checker": [
    "Type a search your customers would use, like \"dentist in pune\", pick a country, and we look at Google's top 30 for it.",
    "You see your position, or that you're not in the top 30 yet, plus which of your pages showed up.",
    "The sites ranking above you are listed with their titles, so you can see what they offer that you don't.",
    "Check a few searches a week: one move up page one can bring noticeably more visits.",
  ],
  "keyword-research": [
    "Start from a topic your site covers. We suggest related searches people really type into Google.",
    "Each search shows how hard page one looks, judged by who ranks there now.",
    "Pick the easier ones first: they're the quickest wins for a site your size.",
    "Ask for AI blog ideas and get post titles and outlines aimed at those searches.",
  ],
  "google-title-checker": [
    "Paste one of your page addresses and we fetch the result Google shows for it.",
    "You see the title and description side by side with what your page actually sets.",
    "If Google rewrote them, it usually means yours were too long, too vague or missing.",
    "Better titles and descriptions get more clicks even when your position stays the same.",
  ],
  "google-index-checker": [
    "Paste a page address and we check whether Google has it in its results at all.",
    "If it isn't there, we look for the usual reasons: a noindex tag or a canonical pointing to another page.",
    "With Search Console connected, you also get Google's own verdict and when it last visited the page.",
    "A page Google doesn't have can't rank for anything, so fix these first.",
  ],
};


export function RankAbout({ slug, name }: { slug: string; name: string }) {
  const lines = RANK_ABOUT[slug];
  if (!lines) return null;
  return (
    <ul className="rkt-about" aria-label={`About ${name}`}>
      {lines.map((line) => <li key={line}>{line}</li>)}
    </ul>
  );
}
