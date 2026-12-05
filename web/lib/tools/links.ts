import { normaliseUrl, safeFetch } from "@/lib/scan/fetcher";

/* Is each address alive? One ranged GET per link (only the headers are read), redirects followed. Used by the
   llms.txt validator and the broken link checker. Status 0 means no answer; `blocked` marks an address we refuse
   to fetch (private network), which isn't the link's fault. */

export type LinkStatus = { url: string; status: number; final?: string; blocked?: boolean };

export async function checkUrls(urls: string[]): Promise<LinkStatus[]> {
  return Promise.all(
    urls.map(async (url) => {
      const u = normaliseUrl(url);
      if (!u) return { url, status: 0, blocked: true };
      try {
        const r = await safeFetch(u, { range: "bytes=0-0" });
        const final = r.chain.length > 1 ? r.url : undefined;
        return { url, status: r.status === 206 ? 200 : r.status, final };
      } catch (e) {
        return { url, status: 0, ...(/Blocked/.test(e instanceof Error ? e.message : "") ? { blocked: true } : {}) };
      }
    })
  );
}
