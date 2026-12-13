import { adminFromRequest } from "@/lib/auth";
import { emailsOn, sendEmail } from "@/lib/email";
import { findEmail, keepBusinesses, pickKeywords, writePitch } from "@/lib/outreach/agent";
import { blockedByTestMode, outreachLive, outreachMail, testAddresses } from "@/lib/outreach/mail";
import { CapOut, nearPageOne, type Prospect, productHunt, productHuntOn, serpCap, serpUsed, showHn, top20 } from "@/lib/outreach/sources";
import {
  addContacts, blockedDomains, createRun, draftCount, getContact, getRun, isSuppressed, listRuns, listSuppressions, normDomain, patchContact, patchRun, pendingDrafts, runContacts, runsByIds, sentLog, suppress, unsuppress,
  type Contact, type Source,
} from "@/lib/outreach/store";
import { unsubOn } from "@/lib/outreach/unsub";
import { guard } from "@/lib/ratelimit";
import { getScanRow, live } from "@/lib/scan/store";
import { checkEmail } from "@/lib/validate";

/* Admin Outreach tab. The tab drives a run one short request at a time (like the rescan queue), so each request stays
   inside the Worker limits:
     start → (local) search per keyword → filter → per prospect: contact → scan (the tab uses /api/admin/scan and the
     normal scan steps) → scanned → pitch → review: send or skip.
   GET: ?run=<id> one run with its prospects; ?view=drafts every draft waiting for review (all runs); ?view=log the sent emails; ?view=suppressions the do-not-contact list;
   otherwise the recent runs and the settings. Admin only. */

const MAX_PROSPECTS = 15;
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bad = (error: string, status = 400) => Response.json({ error }, { status });

function settings() {
  return { emailsOn: emailsOn(), live: outreachLive(), testTo: testAddresses(), unsubOn: unsubOn(), productHunt: productHuntOn(), serpCap: serpCap(), address: !!process.env.OUTREACH_ADDRESS };
}

export async function GET(req: Request) {
  const a = await adminFromRequest(req);
  if ("error" in a) return a.error;
  if (!live()) return bad("Outreach needs Supabase to be configured.", 501);
  const u = new URL(req.url);
  try {
    const runId = u.searchParams.get("run");
    if (runId) {
      const run = await getRun(runId);
      if (!run) return bad("Run not found.", 404);
      return Response.json({ run, contacts: await runContacts(runId), serpUsed: await serpUsed() });
    }
    if (u.searchParams.get("view") === "log") return Response.json({ log: await sentLog() });
    if (u.searchParams.get("view") === "drafts") {
      const drafts = await pendingDrafts();
      return Response.json({ drafts, runs: await runsByIds([...new Set(drafts.map((c) => c.run_id))]) });
    }
    if (u.searchParams.get("view") === "suppressions") return Response.json({ suppressions: await listSuppressions() });
    return Response.json({ runs: await listRuns(), settings: settings(), serpUsed: await serpUsed(), drafts: await draftCount() });
  } catch {
    return bad("Could not load outreach. If this is the first time, run migration 0030 in Supabase (see DEPLOY.md).", 503);
  }
}

type Body = { action?: string; source?: string; niche?: string; city?: string; country?: string; days?: number; max?: number; runId?: string; keyword?: string; id?: string; scanId?: string; note?: string; to?: string; email?: string; subject?: string; body?: string; signoff?: string; value?: string; reason?: string };

/** A short, readable reason for the admin: OpenAI's own error message when there is one, else the first line. */
function reason(e: unknown): string {
  const msg = e instanceof Error ? (e.name === "AbortError" ? "timed out" : e.message) : String(e);
  const ai = msg.match(/^OpenAI HTTP (\d+): ([\s\S]*)$/);
  if (ai) {
    const said = ai[2].match(/"message":\s*"((?:[^"\\]|\\.)*)/)?.[1];
    return `OpenAI ${ai[1]}${said ? ` (${said.slice(0, 160)})` : ""}`;
  }
  return msg.split("\n")[0].slice(0, 200);
}

export async function POST(req: Request) {
  const a = await adminFromRequest(req);
  if ("error" in a) return a.error;
  if (!live()) return bad("Outreach needs Supabase to be configured.", 501);
  const b = (await req.json().catch(() => ({}))) as Body;

  try {
    switch (b.action) {
      case "start": {
        const source = b.source === "launches" ? "launches" : "local";
        const max = Math.min(MAX_PROSPECTS, Math.max(1, Math.round(Number(b.max) || MAX_PROSPECTS)));
        const country = /^[a-z]{2}$/.test(str(b.country)) ? str(b.country) : "in";
        if (source === "local") {
          const niche = str(b.niche, 80);
          const city = str(b.city, 60);
          if (niche.length < 3 || city.length < 2) return bad("Enter a business type and a city.");
          const keywords = await pickKeywords(niche, city);
          if (!keywords.length) return bad("Could not come up with searches for that. Try a clearer business type.", 502);
          return Response.json({ run: await createRun({ source, niche, city, country, days: null, max, keywords }, a.user.id) });
        }
        const days = Math.min(30, Math.max(1, Math.round(Number(b.days) || 7)));
        const run = await createRun({ source: source as Source, niche: null, city: null, country, days, max, keywords: [] }, a.user.id);
        const blocked = await blockedDomains();
        const hn: Prospect[] = await showHn(days, max, blocked).catch(() => []);
        const ph: Prospect[] = await productHunt(days, max, blocked).catch(() => []);
        // Alternate the two sources so a short run gets some of each.
        const mixed: Prospect[] = [];
        for (let i = 0; mixed.length < max && (i < hn.length || i < ph.length); i++) for (const p of [ph[i], hn[i]]) if (p && mixed.length < max && !mixed.some((m) => m.domain === p.domain)) mixed.push(p);
        await addContacts(run.id, mixed.map(({ domain, url, name, kind, source_ref, ranks }) => ({ domain, url, name, kind, source_ref, ranks })));
        await patchRun(run.id, { status: mixed.length ? "running" : "empty" });
        return Response.json({ run: { ...run, status: mixed.length ? "running" : "empty" }, found: mixed.length });
      }

      case "search": {
        const run = await getRun(str(b.runId));
        if (!run || run.source !== "local") return bad("Run not found.", 404);
        const kw = str(b.keyword, 80);
        if (!run.keywords.includes(kw)) return bad("That search isn't part of this run.");
        const rows = await top20(kw, run.country);
        return Response.json({ keyword: kw, results: rows.length, serpUsed: await serpUsed() });
      }

      case "filter": {
        const run = await getRun(str(b.runId));
        if (!run || run.source !== "local") return bad("Run not found.", 404);
        const results = [];
        for (const keyword of run.keywords) results.push({ keyword, rows: await top20(keyword, run.country) }); // all cached by now: free
        const near = nearPageOne(results, await blockedDomains()).slice(0, 40);
        const kept = await keepBusinesses(near, run.niche ?? "", run.max);
        await addContacts(run.id, kept.map(({ domain, url, name, kind, source_ref, ranks }) => ({ domain, url, name, kind, source_ref, ranks })));
        await patchRun(run.id, { status: kept.length ? "running" : "empty" });
        return Response.json({ nearPageOne: near.length, kept: kept.length });
      }

      case "contact": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        const email = await findEmail(c.url, c.domain);
        if (await isSuppressed(email, c.domain)) {
          await patchContact(c.id, { stage: "dropped", note: "On the do-not-contact list", email });
          return Response.json({ stage: "dropped" });
        }
        await patchContact(c.id, { stage: "contact", email });
        return Response.json({ stage: "contact", email });
      }

      case "scanning":
      case "scanned": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        const scanId = str(b.scanId, 64);
        if (b.action === "scanning") {
          await patchContact(c.id, { stage: "scanning", scan_id: scanId || null });
          return Response.json({ stage: "scanning" });
        }
        const row = scanId ? await getScanRow(scanId) : null;
        if (!row?.result) return bad("That scan hasn't finished.", 409);
        await patchContact(c.id, { stage: "scanned", scan_id: row.id, site_score: row.result.overall });
        return Response.json({ stage: "scanned", score: row.result.overall });
      }

      case "fail": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        await patchContact(c.id, { stage: "failed", note: str(b.note, 300) || "Failed" });
        return Response.json({ stage: "failed" });
      }

      case "retry": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        if (c.stage !== "failed") return bad("Only failed websites can be retried.", 409);
        await patchContact(c.id, { stage: "contact", scan_id: null, note: null });
        return Response.json({ stage: "contact" });
      }

      case "pitch": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        const run = await getRun(c.run_id);
        if (!run) return bad("Run not found.", 404);
        const scan = c.scan_id ? (await getScanRow(c.scan_id))?.result ?? null : null;
        const p = await writePitch(c, run, scan).catch(async (e: unknown) => {
          // Keep the row at "scanned" (Continue run tries again) but say why on it.
          await patchContact(c.id, { note: `Draft failed: ${reason(e)}`.slice(0, 300) }).catch(() => {});
          throw e;
        });
        await patchContact(c.id, { stage: "pitched", subject: p.subject, body: p.body, lead_score: p.lead_score, note: p.why || null });
        return Response.json({ stage: "pitched", ...p });
      }

      case "save": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        if (c.sent_at) return bad("This email has already gone out.", 409);
        const email = str(b.email, 254);
        if (email && !checkEmail(email).ok) return bad("That email address doesn't look right.");
        await patchContact(c.id, { email: email || null, subject: str(b.subject, 120) || c.subject, body: str(b.body, 1500) || c.body });
        return Response.json({ saved: true });
      }

      case "skip": {
        const c = await getContact(str(b.id));
        if (!c) return bad("Prospect not found.", 404);
        if (c.sent_at) return bad("This email has already gone out.", 409);
        await patchContact(c.id, { stage: "skipped" });
        return Response.json({ stage: "skipped" });
      }

      case "send": return await send(req, b, a.user.id);

      case "suppress": {
        const v = str(b.value, 254).toLowerCase();
        const value = v.includes("@") ? v : normDomain(v);
        if (!value || (!value.includes("@") && !value.includes("."))) return bad("Enter an email address or a domain.");
        await suppress(value, str(b.reason, 40) || "manual");
        return Response.json({ suppressions: await listSuppressions() });
      }
      case "unsuppress": {
        await unsuppress(str(b.value, 254));
        return Response.json({ suppressions: await listSuppressions() });
      }
    }
    return bad("Unknown action.");
  } catch (e) {
    if (e instanceof CapOut) return Response.json({ error: e.message, code: "cap" }, { status: 429 });
    console.error("outreach", b.action, e instanceof Error ? e.message : e);
    const msg = e instanceof Error ? e.message : String(e);
    return bad(/PGRST205|relation "?(public\.)?outreach_\w+"? does not exist|table '?(public\.)?outreach_/i.test(msg) ? "Outreach tables are missing. Run migration 0030 in Supabase." : `That step failed: ${reason(e)}`, 502);
  }
}

/** Sends one approved email. Every check runs again here: emails switched on, a valid address, not on the
    do-not-contact list, test mode, not sent before, and a daily ceiling. */
async function send(req: Request, b: Body, adminId: string) {
  const c: Contact | null = await getContact(str(b.id));
  if (!c) return bad("Prospect not found.", 404);
  if (c.sent_at) return bad("This email has already gone out.", 409);
  if (!emailsOn()) return bad("Emails aren't switched on (EMAILS_ON and RESEND_API_KEY).", 501);
  if (!unsubOn()) return bad("Set OUTREACH_UNSUB_SECRET (16+ characters) first, so every email has a working unsubscribe link.", 501);
  const em = checkEmail(str(b.to, 254));
  if (!em.ok) return bad(em.error);
  const to = em.value.toLowerCase();
  if (await isSuppressed(to, c.domain)) {
    await patchContact(c.id, { stage: "dropped", note: "On the do-not-contact list" });
    return bad("That address or domain is on the do-not-contact list.", 409);
  }
  const test = blockedByTestMode(to);
  if (test) return bad(test, 403);
  const subject = str(b.subject, 120).replace(/[\r\n]+/g, " ");
  const body = str(b.body, 1500);
  if (subject.length < 3 || body.length < 20) return bad("Write a subject and a message first.");
  if (await guard([{ key: `outreach:u:${adminId}`, limit: 60, windowSec: 86_400 }])) return bad("Daily outreach limit reached (60 a day). Send the rest tomorrow.", 429);

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const scanRow = c.scan_id ? await getScanRow(c.scan_id) : null;
  const mail = await outreachMail({ to, origin, scanId: scanRow?.result ? scanRow.id : null, scan: scanRow?.result ?? null, host: c.domain, subject, body, signoff: str(b.signoff, 160) || "Pagelyt" });
  if (!(await sendEmail(mail))) return bad("The email could not be sent. Check the Resend domain.", 502);
  const at = new Date().toISOString();
  await patchContact(c.id, { stage: "sent", email: to, sent_to: to, sent_at: at, subject, body });
  return Response.json({ stage: "sent", sentTo: to, at });
}
