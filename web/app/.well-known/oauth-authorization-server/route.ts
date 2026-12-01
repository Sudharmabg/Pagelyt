import { authServerMetadata, originOf } from "@/lib/mcp/oauth";
import { CORS, preflight } from "@/lib/mcp/oauth-http";

// /.well-known/oauth-authorization-server (RFC 8414): how MCP clients find the OAuth endpoints for /api/mcp.
export function GET(req: Request) {
  return Response.json(authServerMetadata(originOf(req)), { headers: { ...CORS, "cache-control": "public, max-age=3600" } });
}
export const OPTIONS = preflight;
