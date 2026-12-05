/* Limits for the phase 2 tools, shared by the API and the browser.
   Free accounts get the smaller number. The browser sends work in batches so that each request
   stays inside Cloudflare's subrequest limit, and the API caps every batch again. */

export const BULK_SCHEMA = { free: 10, paid: 100, batch: 8 } as const;
/** `parallel`: batches the browser sends at once. */
export const SITEMAP = { free: 100, paid: 1000, batch: 20, parallel: 3 } as const;
/** Sitemap pages loaded in a real browser, for sites whose links are built with JavaScript. */
export const SITEMAP_RENDER = { free: 25, paid: 200, batch: 5 } as const;
/** Links in an llms.txt file that the validator opens to check they work. */
export const LLMS_LINKS = { free: 20, paid: 200, batch: 20 } as const;
/** Broken link checker: site pages crawled and addresses checked per run. `pageBatch` pages or `linkBatch`
    links per request (each link can redirect, so batches stay well under the subrequest limit). */
export const BROKEN_LINKS = { free: { pages: 25, links: 300 }, paid: { pages: 500, links: 5000 }, pageBatch: 8, linkBatch: 15, parallel: 3 } as const;
