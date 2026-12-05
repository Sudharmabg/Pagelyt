/** The browser tab driving a scan (a random id it sends in the body of /step and /recheck), if well formed. The
    step lock lets the same tab take over its own try at once after Cloudflare stopped it (see claimStep). */
export async function runnerOf(req: Request): Promise<string | null> {
  const body = (await req.json().catch(() => null)) as { runner?: unknown } | null;
  return typeof body?.runner === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(body.runner) ? body.runner : null;
}
