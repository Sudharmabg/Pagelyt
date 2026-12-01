import type { AuthUser } from "../auth";
import { TOOLS, ToolError, toolByName } from "./tools";

/* The MCP protocol side of /api/mcp: JSON-RPC 2.0 over the Streamable HTTP transport, answered as plain JSON
   (no SSE stream and no session id, so every request stands alone, which suits Workers). It offers tools only.
   Kept apart from the route so it can be tested without HTTP. Spec: https://modelcontextprotocol.io/specification */

export const SERVER_INFO = { name: "pagelyt", title: "Pagelyt", version: "1.0.0" };
/** Newest first. A client asking for one of these gets it back; anything else gets the newest. */
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS =
  "Pagelyt scans websites for health, speed, SEO, AI search readiness (GEO), security, accessibility, domain/email setup, privacy and code security, and gives each a 0-100 score. " +
  "Start with list_sites. Use get_report for a site's scores and top issues, get_findings for the full issue list, get_fix_steps for how to fix one, and get_google_insights for its Google traffic. " +
  "To scan, call start_scan, then call get_scan_status with the report_id until done is true.";

export type RpcId = string | number | null;
export type RpcRequest = { jsonrpc: "2.0"; id?: RpcId; method: string; params?: Record<string, unknown> };
export type RpcResponse = { jsonrpc: "2.0"; id: RpcId; result?: unknown; error?: { code: number; message: string } };

export const ERR = { parse: -32700, invalid: -32600, method: -32601, params: -32602, internal: -32603 } as const;

const fail = (id: RpcId, code: number, message: string): RpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });
const ok = (id: RpcId, result: unknown): RpcResponse => ({ jsonrpc: "2.0", id, result });

export function isRequest(m: unknown): m is RpcRequest {
  if (!m || typeof m !== "object" || Array.isArray(m)) return false;
  const r = m as Record<string, unknown>;
  const idOk = r.id === undefined || r.id === null || typeof r.id === "string" || typeof r.id === "number";
  return r.jsonrpc === "2.0" && typeof r.method === "string" && idOk && (r.params === undefined || (typeof r.params === "object" && r.params !== null && !Array.isArray(r.params)));
}

/** Notifications (no id) get no answer. */
export const isNotification = (m: RpcRequest) => m.id === undefined;

export function negotiate(requested: unknown): string {
  return typeof requested === "string" && PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0];
}

const listed = () =>
  TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { title: t.title, ...t.annotations } }));

/** Answers one request for `user`. Never throws: problems become JSON-RPC errors, and a tool's own failure becomes
    a tool result with isError, so the model can read it and try again. */
export async function handle(msg: RpcRequest, user: AuthUser): Promise<RpcResponse> {
  const id = msg.id ?? null;
  const p = msg.params ?? {};
  switch (msg.method) {
    case "initialize":
      return ok(id, { protocolVersion: negotiate(p.protocolVersion), capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: listed() });
    case "tools/call": {
      const tool = typeof p.name === "string" ? toolByName(p.name) : undefined;
      if (!tool) return fail(id, ERR.params, `Unknown tool: ${String(p.name)}`);
      const args = p.arguments ?? {};
      if (typeof args !== "object" || args === null || Array.isArray(args)) return fail(id, ERR.params, "arguments must be an object");
      try {
        const out = await tool.run(user, args as Record<string, unknown>);
        return ok(id, { content: [{ type: "text", text: JSON.stringify(out, null, 1) }], structuredContent: out, isError: false });
      } catch (e) {
        const text = e instanceof ToolError ? e.message : "Something went wrong on Pagelyt's side. Please try again shortly.";
        if (!(e instanceof ToolError)) console.error(`mcp ${tool.name}:`, e instanceof Error ? e.message : e);
        return ok(id, { content: [{ type: "text", text }], isError: true });
      }
    }
    // Asked for by some clients even though we don't offer them: empty lists rather than errors.
    case "resources/list":
      return ok(id, { resources: [] });
    case "resources/templates/list":
      return ok(id, { resourceTemplates: [] });
    case "prompts/list":
      return ok(id, { prompts: [] });
    default:
      return fail(id, ERR.method, `Method not found: ${msg.method}`);
  }
}

export { fail as rpcError };
