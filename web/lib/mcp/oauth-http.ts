import { OAuthError } from "./oauth";

/* HTTP helpers shared by the OAuth endpoints (/oauth/*, /.well-known/*). These endpoints carry no cookies and no
   ambient credentials, so any website may call them (browser-based MCP clients such as MCP Inspector need to). */

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, mcp-protocol-version",
  "access-control-max-age": "86400",
};

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export const oauthJson = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...CORS, "cache-control": "no-store", pragma: "no-cache", ...extra } });

/** RFC 6749 5.2 error body. Unexpected errors are logged and reported as server_error. */
export function oauthFail(e: unknown, where: string): Response {
  if (e instanceof OAuthError) return oauthJson({ error: e.code, error_description: e.message }, e.status);
  console.error(`oauth ${where}:`, e instanceof Error ? e.message : e);
  return oauthJson({ error: "server_error", error_description: "Something went wrong. Please try again." }, 500);
}

/** A form-encoded (the OAuth standard) or JSON body as a flat object; null when unreadable or over `max` bytes. */
export async function readBody(req: Request, max = 16_000): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  let text: string;
  try {
    text = await req.text();
  } catch {
    return null;
  }
  if (text.length > max) return null;
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    try {
      const v = JSON.parse(text);
      return v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  }
  return Object.fromEntries(new URLSearchParams(text));
}
