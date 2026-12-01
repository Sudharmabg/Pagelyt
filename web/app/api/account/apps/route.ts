import { userFromRequest } from "@/lib/auth";
import { reply } from "@/lib/gotrue";
import { listGrants, revokeGrant } from "@/lib/mcp/oauth";
import { live } from "@/lib/scan/store";

/* Apps connected through OAuth (Claude.ai, ChatGPT…), for the account page's AI apps tab. GET lists them; DELETE ?id=
   disconnects one, which ends its tokens at once. Signed-in session only. */

async function signedIn(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return { error: reply({ error: "Please sign in first." }, 401) };
  if (!live()) return { error: reply({ error: "Connected apps need accounts to be switched on." }, 501) };
  return { user };
}

export async function GET(req: Request) {
  const s = await signedIn(req);
  if ("error" in s) return s.error;
  try {
    return reply({ apps: await listGrants(s.user.id) });
  } catch {
    return reply({ error: "Could not load your connected apps. Please try again." }, 503);
  }
}

export async function DELETE(req: Request) {
  const s = await signedIn(req);
  if ("error" in s) return s.error;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    return (await revokeGrant(s.user.id, id)) ? reply({ ok: true }) : reply({ error: "App not found." }, 404);
  } catch {
    return reply({ error: "Could not disconnect the app. Please try again." }, 503);
  }
}
