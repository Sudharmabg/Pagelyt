import { suppress } from "@/lib/outreach/store";
import { readUnsubToken } from "@/lib/outreach/unsub";
import { live } from "@/lib/scan/store";

/* Unsubscribe from outreach emails. Two callers:
   - Gmail / Yahoo one-click (RFC 8058): POST /api/unsubscribe?t=<token> with the form body "List-Unsubscribe=One-Click".
   - The /unsubscribe page's button: POST with JSON {t}.
   Either way the address goes on the do-not-contact list. Only POST changes anything, so link scanners that open
   every URL in an email can't unsubscribe people by accident. */

export async function POST(req: Request) {
  const u = new URL(req.url);
  let t = u.searchParams.get("t") ?? "";
  if (!t && (req.headers.get("content-type") ?? "").includes("application/json")) t = String(((await req.json().catch(() => ({}))) as { t?: unknown }).t ?? "");
  const email = await readUnsubToken(t);
  if (!email) return Response.json({ error: "This unsubscribe link isn't valid. Reply to the email and we'll remove you by hand." }, { status: 400 });
  if (!live()) return Response.json({ error: "Unsubscribing isn't available right now. Reply to the email instead." }, { status: 503 });
  try {
    await suppress(email, "unsubscribed");
  } catch {
    return Response.json({ error: "Something went wrong. Reply to the email and we'll remove you by hand." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
