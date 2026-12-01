import { clientIp } from "@/lib/auth";
import { exchangeCode, originOf, refreshTokens } from "@/lib/mcp/oauth";
import { oauthFail, oauthJson, preflight, readBody } from "@/lib/mcp/oauth-http";
import { rateLimit } from "@/lib/scan/store";

/* Token endpoint: authorization_code (with PKCE) and refresh_token grants. Public clients only, so a client_secret
   is ignored. Answers follow RFC 6749 section 5. */
export async function POST(req: Request) {
  if (!(await rateLimit(`oauthtok:${clientIp(req)}`, 600, 3600))) return oauthJson({ error: "slow_down", error_description: "Too many requests. Please try again later." }, 429, { "retry-after": "600" });
  const b = await readBody(req);
  if (!b) return oauthJson({ error: "invalid_request", error_description: "Send a form-encoded body." }, 400);
  // HTTP Basic is how some clients send client_id even when there is no secret.
  let clientId = b.client_id;
  const basic = req.headers.get("authorization")?.match(/^Basic\s+(.+)$/i)?.[1];
  if (!clientId && basic) {
    try {
      clientId = decodeURIComponent(atob(basic).split(":")[0]);
    } catch {
      /* fall through to the missing client_id check */
    }
  }
  const origin = originOf(req);
  try {
    if (b.grant_type === "authorization_code") {
      return oauthJson(await exchangeCode({ code: b.code, client_id: clientId, redirect_uri: b.redirect_uri, code_verifier: b.code_verifier, resource: b.resource }, origin));
    }
    if (b.grant_type === "refresh_token") {
      return oauthJson(await refreshTokens({ refresh_token: b.refresh_token, client_id: clientId, resource: b.resource }, origin));
    }
    return oauthJson({ error: "unsupported_grant_type", error_description: "Use authorization_code or refresh_token." }, 400);
  } catch (e) {
    return oauthFail(e, "token");
  }
}
export const OPTIONS = preflight;
