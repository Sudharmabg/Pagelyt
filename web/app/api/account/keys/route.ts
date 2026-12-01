import { userFromRequest } from "@/lib/auth";
import { readJson, reply } from "@/lib/gotrue";
import { MAX_KEYS, cleanName, createKey, listKeys, revokeKey } from "@/lib/mcp/keys";
import { guard } from "@/lib/ratelimit";
import { live } from "@/lib/scan/store";

/* API keys for the MCP server, from the account page's AI apps tab. Signed-in session only (an API key can't make
   more keys). GET lists the keys that still work, POST {name} makes one and returns it in full this once, DELETE
   ?id= revokes one. Browser sends: Authorization: Bearer <access token>. */

async function signedIn(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return { error: reply({ error: "Please sign in first." }, 401) };
  if (!live()) return { error: reply({ error: "API keys need accounts to be switched on." }, 501) };
  return { user };
}

export async function GET(req: Request) {
  const s = await signedIn(req);
  if ("error" in s) return s.error;
  try {
    return reply({ keys: await listKeys(s.user.id), max: MAX_KEYS });
  } catch {
    return reply({ error: "Could not load your API keys. Please try again." }, 503);
  }
}

export async function POST(req: Request) {
  const s = await signedIn(req);
  if ("error" in s) return s.error;
  if (!s.user.verified) return reply({ error: "Please confirm your email first." }, 403);
  const limited = await guard([{ key: `keys:${s.user.id}`, limit: 10, windowSec: 3600 }], { failClosed: false });
  if (limited) return limited;
  const name = cleanName((await readJson(req))?.name);
  if (!name) return reply({ error: "Give the key a name of up to 60 characters, such as the app you'll use it in." }, 400);
  try {
    const made = await createKey(s.user.id, name);
    if (made === "limit") return reply({ error: `You can have up to ${MAX_KEYS} keys. Revoke one you no longer use first.` }, 409);
    return reply({ key: made.key, info: made.info }, 201);
  } catch {
    return reply({ error: "Could not make the key. Please try again." }, 503);
  }
}

export async function DELETE(req: Request) {
  const s = await signedIn(req);
  if ("error" in s) return s.error;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    return (await revokeKey(s.user.id, id)) ? reply({ ok: true }) : reply({ error: "Key not found." }, 404);
  } catch {
    return reply({ error: "Could not revoke the key. Please try again." }, 503);
  }
}
