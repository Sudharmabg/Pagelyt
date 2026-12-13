import { askJson } from "../google/ga4-ai";
import type { ScanResult } from "./types";

/* Admin Scan tab "Write with AI": drafts the subject, the short note and up to 2 extra sections of the report email
   (scanReportMail) from the finished scan. Same model and tone as the outreach drafts (askJson, the chat model).
   Whatever the admin already typed in the note is passed as their own notes (a name, where they met, what to stress). */

const RULES = `You write the personal parts of an email that sends a business owner their free Pagelyt website report.
The email template already shows the overall score, the area scores, the top 3 issues and a button to open the report.
You write from the sender named in the sign-off (usually Sudharma, founder of Pagelyt). Pagelyt is a free website checker (SEO, speed, accessibility, security, Google visibility); Sudharma also offers paid consultations to fix things.
Rules:
- Subject: under 60 characters, specific to the site, no clickbait, no emojis.
- Note: 40 to 90 words, plain text, no greeting line (the template adds "Hello"), no sign-off, no links. Say what stands out in the scan in plain words, using ONE real number from the data.
- Sections: 0 to 2. Good ones: "Quick wins I'd start with" (2 to 4 lines, each starting with "• ", plain words, from the findings) and "If you'd like help" (one or two sentences inviting a reply to book a consultation). Heading under 50 characters, body under 600 characters.
- Do not repeat the top 3 issues word for word; explain why they matter or what to do first.
- If the admin's notes give a name, a context or something to stress, use it. Follow their notes over these defaults when they conflict, except never invent numbers or results.
- Never invent numbers, never promise rankings or traffic, never pretend to be a customer.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["subject", "note", "sections"],
  properties: {
    subject: { type: "string" },
    note: { type: "string" },
    sections: { type: "array", items: { type: "object", additionalProperties: false, required: ["heading", "body"], properties: { heading: { type: "string" }, body: { type: "string" } } } },
  },
};

const SEV = { high: 0, medium: 1, low: 2 } as const;

export type ReportDraft = { subject: string; note: string; sections: { heading: string; body: string }[] };

export async function writeReportEmail(scan: ScanResult, host: string, adminNotes: string, signoff: string): Promise<ReportDraft> {
  const findings = [...scan.findings].sort((a, b) => SEV[a.severity] - SEV[b.severity]).slice(0, 10);
  const input = [
    "REPORT EMAIL",
    `Site: ${host}`,
    `Overall score: ${scan.overall}/100`,
    `Area scores: ${scan.modules.filter((m) => !m.unmeasured).map((m) => `${m.name} ${m.score}`).join(", ")}`,
    `Issues found: ${scan.findings.length} (${scan.findings.filter((f) => f.severity === "high").length} high)`,
    "Findings (most severe first; the first 3 are already listed in the email):",
    ...(findings.length ? findings.map((f) => `- [${f.severity}] ${f.title}: ${f.why.slice(0, 160)} Fix: ${f.fix.slice(0, 120)}`) : ["- none"]),
    `Sign-off: ${signoff || "Pagelyt"}`,
    `Admin's notes: ${adminNotes || "none"}`,
  ].join("\n");
  const { json } = await askJson(RULES, input, "report_email", SCHEMA);
  const j = json as Partial<ReportDraft>;
  return {
    subject: String(j.subject ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 120),
    note: String(j.note ?? "").trim().slice(0, 500),
    sections: (Array.isArray(j.sections) ? j.sections : [])
      .slice(0, 2)
      .map((s) => ({ heading: String(s?.heading ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 80), body: String(s?.body ?? "").trim().slice(0, 1000) }))
      .filter((s) => s.heading || s.body),
  };
}
