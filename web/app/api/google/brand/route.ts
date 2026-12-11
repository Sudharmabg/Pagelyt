import { LIMITS, guard } from "@/lib/ratelimit";
import { userFromRequest } from "@/lib/auth";
import { brandFor } from "@/lib/google/gsc";
import { cleanBrandTerms } from "@/lib/google/gsc-insights";
import { canUseGoogle, getLink, ownSite, setBrandTerms } from "@/lib/google/store";

/* POST {siteId, terms: string[] | null}: saves the words that make a search a "brand" search for this site (the
   Search Console brand split). null or an empty list goes back to Pagelyt's guess from the domain. Returns the terms
   now in use. */

const H = { "cache-control": "no-store" };
const no = (error: string, status: number) => Response.json({ error }, { status, headers: H });

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return no("Please sign in first.", 401);
  const limited = await guard(LIMITS.user(user.id));
  if (limited) return limited;
  if (!(await canUseGoogle(user.id))) return no("Google data comes with the Professional and Business plans.", 402);
  const body = (await req.json().catch(() => ({}))) as { siteId?: unknown; terms?: unknown };
  if (typeof body.siteId !== "string") return no("Site missing.", 400);
  const site = await ownSite(body.siteId, user.id);
  if (!site) return no("Site not found.", 404);
  const terms = body.terms == null ? [] : cleanBrandTerms(body.terms);
  if (body.terms != null && !Array.isArray(body.terms)) return no("Send a list of terms.", 400);
  await setBrandTerms(site.id, user.id, terms.length ? terms : null);
  const link = await getLink(site.id);
  return Response.json({ ok: true, brandTerms: brandFor(link, site.host), brandSaved: !!link?.brand_terms?.length }, { headers: H });
}
