import { clientIp } from "@/lib/auth";
import { cleanClientName, registerClient, validRedirect } from "@/lib/mcp/oauth";
import { oauthFail, oauthJson, preflight, readBody } from "@/lib/mcp/oauth-http";
import { rateLimit } from "@/lib/scan/store";

/* Dynamic client registration (RFC 7591) for MCP connectors. Every client is public (PKCE, no secret): a client that
   asks for a secret-based method is registered as "none" and told so in the reply, as the RFC allows. Registering
   grants nothing by itself; the person still approves each connection on /oauth/authorize. Connector services
   register from shared servers, so the per-IP limit is generous. */
const PER_HOUR = 300;
const GRANTS = ["authorization_code", "refresh_token"];

export async function POST(req: Request) {
  if (!(await rateLimit(`oauthreg:${clientIp(req)}`, PER_HOUR, 3600))) return oauthJson({ error: "slow_down", error_description: "Too many registrations. Please try again later." }, 429, { "retry-after": "3600" });
  const b = await readBody(req);
  if (!b) return oauthJson({ error: "invalid_client_metadata", error_description: "Send the client metadata as JSON." }, 400);

  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris : [];
  const clean = uris.map(validRedirect);
  if (!uris.length || uris.length > 10 || clean.some((u) => !u)) {
    return oauthJson({ error: "invalid_redirect_uri", error_description: "redirect_uris must list 1 to 10 URIs: https, http on localhost, or an app's own scheme; no fragments." }, 400);
  }
  const grants = Array.isArray(b.grant_types) ? b.grant_types : ["authorization_code"];
  if (grants.some((g) => !GRANTS.includes(g as string))) return oauthJson({ error: "invalid_client_metadata", error_description: "Only authorization_code and refresh_token grants are supported." }, 400);
  if (Array.isArray(b.response_types) && b.response_types.some((r) => r !== "code")) return oauthJson({ error: "invalid_client_metadata", error_description: "Only the code response type is supported." }, 400);
  const clientUri = typeof b.client_uri === "string" && validRedirect(b.client_uri)?.startsWith("https://") ? b.client_uri : null;

  try {
    const c = await registerClient({ name: cleanClientName(b.client_name), redirect_uris: clean as string[], client_uri: clientUri });
    return oauthJson(
      {
        client_id: c.id,
        client_id_issued_at: Math.floor(Date.parse(c.created_at) / 1000),
        client_name: c.name,
        redirect_uris: c.redirect_uris,
        ...(c.client_uri ? { client_uri: c.client_uri } : {}),
        grant_types: GRANTS,
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: "mcp",
      },
      201
    );
  } catch (e) {
    return oauthFail(e, "register");
  }
}
export const OPTIONS = preflight;
