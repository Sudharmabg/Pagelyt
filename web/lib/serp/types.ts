/* Live search results: shared shapes (client-safe). One provider answer is one page of 10 results. */

/** Which search engine the results came from. Brave is only a backup when the Google providers' free
    allowances are used up, and the tool says so, because its order is not Google's. */
export type Engine = "google" | "brave";

export type Organic = {
  /** Position on the whole results list (1 = first result), counted by us across pages. */
  pos: number;
  url: string;
  host: string;
  title: string;
  snippet: string;
};

/** What else the results page shows, beside the ten blue links. These push the normal results down. */
export type SerpFeatures = {
  featuredSnippet: boolean;
  /** "People also ask" questions. */
  questions: string[];
  /** Map / local business pack. */
  localPack: boolean;
  aiOverview: boolean;
  videos: boolean;
};

/** One page of results, as cached. */
export type SerpPage = {
  engine: Engine;
  /** Organic results on this page with their position on the page (1–10); `pos` is filled in later. */
  organic: Omit<Organic, "pos">[];
  features: SerpFeatures;
  related: string[];
  fetchedAt: string;
};

export type SerpRequest = { q: string; country: string; lang: string; page: number };

export const NO_FEATURES: SerpFeatures = { featuredSnippet: false, questions: [], localPack: false, aiOverview: false, videos: false };

/** How deep a rank check looks: 3 pages of 10. */
export const RANK_DEPTH = 30;
export const PAGE_SIZE = 10;
