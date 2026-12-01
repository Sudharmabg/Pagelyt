import { userFromRequest } from "@/lib/auth";
import { basisOf, type ImpactData } from "@/lib/google/impact-insights";
import { canUseGoogle, getCache, getConnection, getLink, isStale, listFixes, ownSite, refreshImpact, type CacheRow } from "@/lib/google/store";
import { rateLimit } from "@/lib/scan/store";

/* POST {siteId, force?}: fix impact for a saved site: the issues the owner marked as fixed (fix_events, migration
   0026) with daily Search Console and Analytics numbers for their pages and the whole site. Refetched when the cache
   is older than 24 hours or the list of fixes has changed since, or right away with force (6 an hour per site).
   Google data (Professional and Business plans). */

const H = { "cache-control": "no-store" };
const no = (error: string, status: number) => Response.json({ error }, { status, headers: H });
const view = (c: CacheRow<ImpactData> | null) => (c ? { data: c.data, error: c.error, fetchedAt: c.fetched_at, stale: isStale(c) } : { data: null, error: null, fetchedAt: null, stale: false });

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return no("Please sign in first.", 401);
  if (!(await canUseGoogle(user.id))) return no("Google data comes with the Professional and Business plans.", 402);
  const body = (await req.json().catch(() => ({}))) as { siteId?: unknown; force?: unknown };
  if (typeof body.siteId !== "string") return no("Missing site.", 400);
  const site = await ownSite(body.siteId, user.id);
  if (!site) return no("Site not found.", 404);
  const [fixes, old] = await Promise.all([listFixes(site.id).catch(() => []), getCache<ImpactData>(site.id, "impact").catch(() => null)]);
  if (!fixes.length) return Response.json(view(null), { headers: H });
  const same = old?.data?.basis === basisOf(fixes);
  if (old && same && !isStale(old) && body.force !== true) return Response.json(view(old), { headers: H });
  if (!(await rateLimit(`impact-refresh:${site.id}`, body.force === true ? 6 : 30, 3600))) return old ? Response.json(view(old), { headers: H }) : no("Refreshed a lot just now. Try again in an hour.", 429);
  const [conn, link] = await Promise.all([getConnection(user.id), getLink(site.id)]);
  const r = await refreshImpact(site, conn, link);
  if ("revoked" in r) return no("Google access was removed. Connect Google again.", 409);
  return Response.json(view(r), { headers: H });
}
