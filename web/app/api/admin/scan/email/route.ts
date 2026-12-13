import { adminFromRequest } from "@/lib/auth";
import { isDisposable } from "@/lib/disposable";
import { emailsOn, scanReportMail, sendEmail, type ReportSection } from "@/lib/email";
import { digest, guard } from "@/lib/ratelimit";
import { writeReportEmail } from "@/lib/scan/report-ai";
import { overallScore } from "@/lib/scan/score";
import { getScanRow, live, rest } from "@/lib/scan/store";
import type { ScanResult } from "@/lib/scan/types";
import { checkEmail } from "@/lib/validate";

const NOTE_MAX = 500;
const SUBJECT_MAX = 120;
const SIGNOFF_MAX = 160;
const SECTIONS_MAX = 5;
const HEADING_MAX = 80;
const BODY_MAX = 1000;
const SEV_RANK = { high: 0, medium: 1, low: 2 } as const;

type Body = { id?: string; email?: string; note?: string; subject?: string; signoff?: string; sections?: unknown; preview?: boolean; write?: boolean };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Checks the admin's text fields. Returns the cleaned values or an error message. */
function readText(b: Body): { note: string; subject: string; signoff: string; sections: ReportSection[] } | { error: string } {
  const note = str(b.note);
  if (note.length > NOTE_MAX) return { error: `Keep the note under ${NOTE_MAX} characters.` };
  const subject = str(b.subject).replace(/[\r\n]+/g, " ");
  if (subject.length > SUBJECT_MAX) return { error: `Keep the subject under ${SUBJECT_MAX} characters.` };
  const signoff = str(b.signoff);
  if (signoff.length > SIGNOFF_MAX) return { error: `Keep the sign-off under ${SIGNOFF_MAX} characters.` };
  const raw = Array.isArray(b.sections) ? b.sections : [];
  if (raw.length > SECTIONS_MAX) return { error: `Add at most ${SECTIONS_MAX} extra sections.` };
  const sections: ReportSection[] = [];
  for (const s of raw) {
    const o = (s && typeof s === "object" ? s : {}) as { heading?: unknown; body?: unknown };
    const heading = str(o.heading).replace(/[\r\n]+/g, " ");
    const body = str(o.body);
    if (heading.length > HEADING_MAX) return { error: `Keep section headings under ${HEADING_MAX} characters.` };
    if (body.length > BODY_MAX) return { error: `Keep each section under ${BODY_MAX} characters.` };
    if (heading || body) sections.push({ heading, body });
  }
  return { note, subject, signoff, sections };
}

/** Area scores and the three most severe issues, for the email teaser. */
function teaser(r: ScanResult) {
  const areas = r.modules.filter((m) => !m.unmeasured).map((m) => ({ name: m.name, score: m.score })); // unscored areas are left out
  const top = [...r.findings].sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity]).slice(0, 3).map((f) => ({ title: f.title, severity: f.severity }));
  return { areas, top };
}

/* Admin Scan tab: email a shared scan's report link to one address. The link is the same /dashboard/:id one the tab
   copies; whoever signs in through it first owns the report. Records who it went to (migration 0020, optional).
   `preview: true` returns the rendered email instead of sending it (no address needed, no rate limit).
   `write: true` returns an AI draft of the subject, note and up to 2 sections (lib/scan/report-ai.ts); the note typed so
   far is passed as the admin's own notes. Nothing is sent. */
export async function POST(req: Request) {
  const a = await adminFromRequest(req);
  if ("error" in a) return a.error;
  if (!live()) return Response.json({ error: "Emailing needs Supabase to be configured." }, { status: 501 });

  const b = (await req.json().catch(() => ({}))) as Body;
  const row = await getScanRow(String(b.id || "")).catch(() => null);
  if (!row || !row.invite) return Response.json({ error: "Shared scan not found." }, { status: 404 });
  if (row.status !== "done" || !row.result) return Response.json({ error: "That scan hasn't finished." }, { status: 409 });

  const txt = readText(b);
  if ("error" in txt) return Response.json({ error: txt.error }, { status: 400 });

  if (b.write) {
    if (!process.env.OPENAI_API_KEY && !process.env.OPENAI_MOCK_URL) return Response.json({ error: "Writing with AI needs OPENAI_API_KEY." }, { status: 501 });
    const limited = await guard([{ key: `scan-mail-ai:u:${a.user.id}`, limit: 60, windowSec: 3_600 }]);
    if (limited) return Response.json({ error: "That's a lot of drafts this hour. Try again later." }, { status: 429 });
    try {
      return Response.json(await writeReportEmail({ ...row.result, overall: overallScore(row.result.modules) }, row.host, txt.note, txt.signoff));
    } catch (e) {
      const m = e instanceof Error ? (e.name === "AbortError" ? "timed out" : (e.message.match(/"message":\s*"([^"]+)"/)?.[1] ?? e.message.split("\n")[0].slice(0, 200))) : "unknown error";
      return Response.json({ error: `The AI could not write the email: ${m}` }, { status: 502 });
    }
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const build = (to: string) => scanReportMail({ to, link: `${origin}/dashboard/${row.id}`, host: row.host, score: overallScore(row.result!.modules), ...teaser(row.result!), ...txt });

  if (b.preview) {
    const m = build(str(b.email) || "name@company.com");
    return Response.json({ subject: m.subject, html: m.html });
  }

  if (!emailsOn()) return Response.json({ error: "Emails aren't switched on yet (EMAILS_ON and RESEND_API_KEY). Copy the link instead." }, { status: 501 });
  const em = checkEmail(String(b.email || ""));
  if (!em.ok) return Response.json({ error: em.error }, { status: 400 });
  if (isDisposable(em.value)) return Response.json({ error: "Please use the person's real email address." }, { status: 400 });

  const limited = await guard([
    { key: `scan-mail:u:${a.user.id}`, limit: 100, windowSec: 86_400 },
    { key: `scan-mail:to:${await digest(em.value)}`, limit: 5, windowSec: 86_400 },
  ]);
  if (limited) return Response.json({ error: "Email limit reached (100 a day, 5 to the same address). Copy the link instead." }, { status: 429 });

  const sent = await sendEmail(build(em.value));
  if (!sent) return Response.json({ error: "The email could not be sent. Check the Resend domain, or copy the link instead." }, { status: 502 });

  // Best effort: before migration 0020 these columns don't exist and the email has still gone out.
  const at = new Date().toISOString();
  await rest(`scans?id=eq.${encodeURIComponent(row.id)}`, { method: "PATCH", body: JSON.stringify({ emailed_to: em.value, emailed_at: at }), prefer: "return=minimal" }).catch(() => {});
  return Response.json({ sentTo: em.value, at });
}
