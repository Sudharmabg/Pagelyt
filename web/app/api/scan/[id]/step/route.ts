import { clientIp } from "@/lib/auth";
import { LIMITS, guard } from "@/lib/ratelimit";
import { ScanError, TestCut, advanceScan } from "@/lib/scan";
import { runnerOf } from "@/lib/scan/runner";

/* Runs the next stage of a scan. Each call spends a fresh request budget, which is what lets a
   full scan fit inside the Workers limits. Calling it after the scan finishes is harmless, and so is calling it
   again after Cloudflare stopped a try (the stage runs again; see advanceScan). Body (optional): `{ runner }`,
   the browser tab driving the scan. `busy: true` in the answer: someone else is running this stage right now. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const limited = await guard(LIMITS.step(clientIp(req), id));
  if (limited) return limited;
  try {
    return Response.json(await advanceScan(id, await runnerOf(req)));
  } catch (e) {
    if (e instanceof TestCut) return new Response("<!DOCTYPE html><title>Worker exceeded resource limits</title>", { status: 503, headers: { "content-type": "text/html" } });
    if (e instanceof ScanError) return Response.json({ error: e.message }, { status: e.message === "Report not found." ? 404 : 422 });
    return Response.json({ error: "The scan failed unexpectedly. Please try again." }, { status: 500 });
  }
}

