import { clientIp } from "@/lib/auth";
import { revokeToken } from "@/lib/mcp/oauth";
import { LIMITS, guard } from "@/lib/ratelimit";
import { CORS, oauthFail, preflight, readBody } from "@/lib/mcp/oauth-http";

// Token revocation (RFC 7009): revoking an access or refresh token disconnects that app. Always 200, even for unknown tokens.
export async function POST(req: Request) {
  const limited = await guard(LIMITS.revoke(clientIp(req)), { failClosed: false });
  if (limited) return new Response(limited.body, { status: 429, headers: { ...CORS, ...Object.fromEntries(limited.headers) } });
  const b = await readBody(req);
  try {
    await revokeToken(b?.token);
    return new Response(null, { status: 200, headers: { ...CORS, "cache-control": "no-store" } });
  } catch (e) {
    return oauthFail(e, "revoke");
  }
}
export const OPTIONS = preflight;
