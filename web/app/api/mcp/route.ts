import { SITE_URL } from "@/app/site-config";
import { NO_STORE } from "@/lib/gotrue";
import { userFromKey } from "@/lib/mcp/keys";
import { originOf, resourceMetadataUrl, userFromAccessToken } from "@/lib/mcp/oauth";
import { ERR, PROTOCOL_VERSIONS, handle, isNotification, isRequest, rpcError } from "@/lib/mcp/server";
import { rateLimit } from "@/lib/scan/store";

/* The Pagelyt MCP server: AI apps (Claude, ChatGPT, Cursor…) connect here with an OAuth access token (`plat_…`, from
   the one-click connector flow in lib/mcp/oauth.ts) or a personal API key made on the account page (`pl_…`), sent as
   `Authorization: Bearer …`. Streamable HTTP transport answered with plain JSON, one
   request per POST; there is no event stream, so GET and DELETE answer 405. The tools live in lib/mcp/tools.ts. */

const MAX_BODY = 64_000;
const PER_MINUTE = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

/** Browsers send Origin; a page on another site must not drive this endpoint (DNS rebinding guard from the MCP spec).
    Server-side clients send none. Our own site and local tools (MCP Inspector) are allowed. */
function originAllowed(req: Request): boolean {
  const o = req.headers.get("origin");
  if (!o) return true;
  try {
    const u = new URL(o);
    return o === new URL(SITE_URL).origin || o === new URL(req.url).origin || ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

/** 401 that tells an MCP client where to start OAuth (RFC 9728 resource_metadata), so connectors can sign in by themselves. */
const unauthorised = (req: Request, message: string, invalid: boolean) =>
  json(rpcError(null, ERR.invalid, message), 401, {
    "www-authenticate": `Bearer realm="pagelyt", resource_metadata="${resourceMetadataUrl(originOf(req))}"${invalid ? `, error="invalid_token", error_description="${message.replace(/"/g, "'")}"` : ""}`,
    "access-control-expose-headers": "www-authenticate",
  });

export async function POST(req: Request) {
  if (!originAllowed(req)) return json(rpcError(null, ERR.invalid, "Origin not allowed."), 403);
  const version = req.headers.get("mcp-protocol-version");
  if (version && !PROTOCOL_VERSIONS.includes(version)) return json(rpcError(null, ERR.invalid, `Unsupported MCP protocol version ${version}. Supported: ${PROTOCOL_VERSIONS.join(", ")}.`), 400);

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return unauthorised(req, `Sign in with OAuth, or make an API key at ${SITE_URL}/account (AI apps) and send it as Authorization: Bearer <key>.`, false);
  // pl_… is a personal API key; plat_… is an OAuth access token from /oauth/token.
  const user = token.startsWith("plat_") ? await userFromAccessToken(token, originOf(req)).catch(() => null) : await userFromKey(token).catch(() => null);
  if (!user) return unauthorised(req, token.startsWith("plat_") ? "This access token is not valid, has expired or was disconnected." : "This API key is not valid or has been revoked.", true);

  if (!(await rateLimit(`mcp:u:${user.id}`, PER_MINUTE, 60))) return json(rpcError(null, ERR.internal, `Too many requests: up to ${PER_MINUTE} a minute. Please slow down.`), 429, { "retry-after": "60" });

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json(rpcError(null, ERR.invalid, "Request too large."), 413);
  let msg: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json(rpcError(null, ERR.invalid, "Request too large."), 413);
    msg = JSON.parse(text);
  } catch {
    return json(rpcError(null, ERR.parse, "Invalid JSON."), 400);
  }
  if (Array.isArray(msg)) return json(rpcError(null, ERR.invalid, "Batched requests are not supported. Send one request per POST."), 400);
  if (!isRequest(msg)) {
    // A response or something unrecognised: clients may send responses to server requests, which we never make.
    const m = msg as Record<string, unknown> | null;
    if (m && m.jsonrpc === "2.0" && ("result" in m || "error" in m)) return new Response(null, { status: 202, headers: NO_STORE });
    return json(rpcError(null, ERR.invalid, "Invalid JSON-RPC request."), 400);
  }
  if (isNotification(msg)) return new Response(null, { status: 202, headers: NO_STORE });
  return json(await handle(msg, user));
}

const notAllowed = () => new Response("This MCP server answers POST requests only (no event stream).", { status: 405, headers: { allow: "POST", ...NO_STORE } });
export const GET = notAllowed;
export const DELETE = notAllowed;
