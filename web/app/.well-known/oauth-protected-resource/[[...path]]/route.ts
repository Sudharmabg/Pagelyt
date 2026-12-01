import { originOf, resourceMetadata } from "@/lib/mcp/oauth";
import { CORS, preflight } from "@/lib/mcp/oauth-http";

/* /.well-known/oauth-protected-resource and /.well-known/oauth-protected-resource/api/mcp (RFC 9728): tells an MCP
   client that /api/mcp is protected and which authorization server issues its tokens. /api/mcp's 401 points here. */
export function GET(req: Request) {
  return Response.json(resourceMetadata(originOf(req)), { headers: { ...CORS, "cache-control": "public, max-age=3600" } });
}
export const OPTIONS = preflight;
