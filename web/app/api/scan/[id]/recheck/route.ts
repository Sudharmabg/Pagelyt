import { clientIp } from "@/lib/auth";
import { LIMITS, guard } from "@/lib/ratelimit";
import { ScanError, recheckStage } from "@/lib/scan";
import { runnerOf } from "@/lib/scan/runner";

/* "Try again" on a finished report: re-runs one stage the scan had to skip (Cloudflare kept stopping it) and
   rebuilds the report. Body: `{ stage, runner? }`. Like /step, anyone with the report link may call it: it only
   fills in checks that are missing. Answers `{ skipped }` (still missing), or `{ busy: true }`. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const limited = await guard(LIMITS.recheck(clientIp(req), id));
  if (limited) return limited;
  const body = (await req.clone().json().catch(() => ({}))) as { stage?: unknown };
  const stage = typeof body.stage === "number" ? body.stage : -1;
  try {
    const r = await recheckStage(id, stage, await runnerOf(req));
    return Response.json(r === "busy" ? { busy: true } : r);
  } catch (e) {
    if (e instanceof ScanError) return Response.json({ error: e.message }, { status: e.message === "Report not found." ? 404 : 422 });
    return Response.json({ error: "That check failed again. Please try later." }, { status: 500 });
  }
}
