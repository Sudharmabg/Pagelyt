import { userFromRequest } from "@/lib/auth";
import { cruxOn } from "@/lib/google/crux";
import type { CruxData } from "@/lib/google/crux-insights";
import { canUseGoogle, getCache, getLink, isStale, ownSite, refreshCrux, type CacheRow } from "@/lib/google/store";
import { rateLimit } from "@/lib/scan/store";

/* POST {siteId, force?}: real-user speed (Chrome UX Report) for a saved site, refetched when the cache is older than
   24 hours, or right away with force (6 an hour per site). Needs no Google sign-in: CrUX is public data read with
   Pagelyt's own API key. It is still part of Google data (Professional and Business plans). The cache is also
   treated as stale when its page list came from the crawl and Search Console has been connected since. */

const H = { "cache-control": "no-store" };
const no = (error: string, status: number) => Response.json({ error }, { status, headers: H });
const view = (c: CacheRow<CruxData>) => ({ data: c.data, error: c.error, fetchedAt: c.fetched_at, stale: isStale(c) });

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return no("Please sign in first.", 401);
  if (!cruxOn()) return no("Real-user speed isn't set up on this server yet.", 503);
  if (!(await canUseGoogle(user.id))) return no("Google data comes with the Professional and Business plans.", 402);
  const body = (await req.json().catch(() => ({}))) as { siteId?: unknown; force?: unknown };
  if (typeof body.siteId !== "string") return no("Missing site.", 400);
  const site = await ownSite(body.siteId, user.id);
  if (!site) return no("Site not found.", 404);
  const link = await getLink(site.id);
  const old = await getCache<CruxData>(site.id, "crux");
  const upgrade = old?.data?.pagesFrom === "crawl" && !!link?.gsc_property && !!(await getCache(site.id, "gsc").catch(() => null))?.data;
  if (old && !isStale(old) && !upgrade && body.force !== true) return Response.json(view(old), { headers: H });
  if (!(await rateLimit(`crux-refresh:${site.id}`, body.force === true ? 6 : 30, 3600))) return no("Refreshed a lot just now. Try again in an hour.", 429);
  return Response.json(view(await refreshCrux(site, link)), { headers: H });
}
