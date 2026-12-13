import { clientIp, isAdmin, userFromRequest } from "@/lib/auth";
import { rootDomain } from "@/lib/domain";
import { claimDomain, ownerOf } from "@/lib/owners";
import { LIMITS, guard } from "@/lib/ratelimit";
import { guestKeyMatches } from "@/lib/scan/guest";
import { getScanRow, live, rest, saveSite } from "@/lib/scan/store";

/* A guest's homepage scan (migration 0031). The glimpse page calls this once the visitor is signed in, sending the
   private key this browser got when the scan started. Only that browser can claim the report: anyone else with the
   link keeps seeing the glimpse. The website comes with the report and starts on weekly rescans; if another account
   owns it by now, the report stays locked and the visitor is asked to log in with that account or prove ownership.
   Admins only look (they see the full report through /api/admin/report).

   Body: `{ key }`. Answers `state`: "signin", "admin", "yours", "taken" (someone else has it), "other" (this browser
   didn't run the scan), "unverified" (email code not entered yet), "wait" (still scanning) or "not_owner" (+ domain). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const limited = await guard(LIMITS.invite(clientIp(req)), { failClosed: false });
  if (limited) return limited;
  const row = live() ? await getScanRow(id).catch(() => null) : null;
  if (!row || !row.guest_key) return Response.json({ error: "Report not found." }, { status: 404 });

  let body: { key?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* no key sent */
  }
  const user = await userFromRequest(req);
  if (!user) return Response.json({ state: "signin" });
  if (await isAdmin(user)) return Response.json({ state: "admin" });
  if (row.user_id) return Response.json({ state: row.user_id === user.id ? "yours" : "taken" });
  if (!(await guestKeyMatches(body.key, row.guest_key))) return Response.json({ state: "other" });
  if (!user.verified) return Response.json({ state: "unverified" });
  if (row.status !== "done") return Response.json({ state: "wait" });

  // One owner per website: the site may have been registered since the scan started.
  const domain = rootDomain(row.host);
  try {
    const owner = await ownerOf(domain);
    if (owner && owner.user_id !== user.id) return Response.json({ state: "not_owner", domain });
    if (!owner && !(await claimDomain(domain, user.id, true))) return Response.json({ state: "not_owner", domain });
  } catch {
    return Response.json({ error: "Could not open the report. Please try again." }, { status: 503 });
  }

  const q = `scans?id=eq.${encodeURIComponent(row.id)}`;
  try {
    // Only an unclaimed row matches, so two tabs claiming at once cannot both get it.
    await rest(`${q}&user_id=is.null`, { method: "PATCH", body: JSON.stringify({ user_id: user.id, claimed_at: new Date().toISOString() }), prefer: "return=minimal" });
    const after = await getScanRow(row.id);
    if (after?.user_id !== user.id) return Response.json({ state: "taken" });
  } catch {
    return Response.json({ error: "Could not open the report. Please try again." }, { status: 503 });
  }
  // A brand-new site starts on weekly rescans; an existing one keeps its settings (saveSite decides).
  const site = await saveSite(user.id, { id: row.id, host: row.host, url: row.url }, {}).catch(() => null);
  return Response.json({ state: "yours", site: !!site });
}
