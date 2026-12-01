import { userFromRequest } from "@/lib/auth";
import { readJson, reply } from "@/lib/gotrue";
import { AuthorizeError, approve, checkAuthorize, originOf, redirectWith } from "@/lib/mcp/oauth";
import { guard } from "@/lib/ratelimit";

/* Behind the /oauth/authorize consent page. The page sends the app's authorization request (`params`) and what the
   person chose (`decision`):
   - "check": is the request valid? Answers the app's name and where it will send the person back.
   - "approve": signed in only; records the approval and answers the app's redirect URL with a one-time code.
   - "deny": answers the app's redirect URL with error=access_denied.
   An invalid request answers `error` (shown on the page) and, when it is safe to send the person back, `redirect`. */
export async function POST(req: Request) {
  const body = await readJson(req, 8000);
  const params = body?.params;
  const decision = body?.decision;
  if (!params || typeof params !== "object" || Array.isArray(params) || !["check", "approve", "deny"].includes(decision as string)) return reply({ error: "Invalid request." }, 400);
  const origin = originOf(req);

  let ar;
  try {
    ar = await checkAuthorize(params as Record<string, unknown>, origin);
  } catch (e) {
    if (e instanceof AuthorizeError) return reply({ error: e.message, code: e.code, redirect: e.redirect }, 400);
    return reply({ error: "Something went wrong. Please try again." }, 503);
  }
  const host = (() => {
    try {
      const u = new URL(ar.redirect_uri);
      return u.host || u.protocol.replace(/:$/, "");
    } catch {
      return "";
    }
  })();

  if (decision === "check") return reply({ client: { name: ar.client.name, uri: ar.client.client_uri }, redirectHost: host });
  if (decision === "deny") return reply({ redirect: redirectWith(ar.redirect_uri, { error: "access_denied", error_description: "The person declined to connect Pagelyt.", state: ar.state }, origin) });

  const user = await userFromRequest(req);
  if (!user) return reply({ error: "Please sign in first.", code: "signin" }, 401);
  if (!user.verified) return reply({ error: "Please confirm your email first." }, 403);
  const limited = await guard([{ key: `oauthapprove:${user.id}`, limit: 30, windowSec: 3600 }], { failClosed: false });
  if (limited) return limited;
  try {
    const code = await approve(user.id, ar.client, ar.redirect_uri, ar.challenge, ar.resource);
    return reply({ redirect: redirectWith(ar.redirect_uri, { code, state: ar.state }, origin) });
  } catch {
    return reply({ error: "Could not connect the app. Please try again." }, 503);
  }
}
