/* Outgoing email through Resend, behind one switch shared by score alerts and client report emails.
   Mail goes out only when EMAILS_ON=1 and RESEND_API_KEY are both set (turn it on once the Resend domain
   is verified). RESEND_API_URL points the calls elsewhere; the local mock mode uses it so nothing is sent. */

export function emailsOn(): boolean {
  return process.env.EMAILS_ON === "1" && !!process.env.RESEND_API_KEY;
}

export type Mail = { from: string; to: string; subject: string; text: string; html?: string; replyTo?: string; attachments?: { filename: string; content: string; contentType?: string }[]; headers?: Record<string, string> };

/** Sends one email. True when Resend accepted it; false when emails are off or the send failed. */
export async function sendEmail(m: Mail): Promise<boolean> {
  if (!emailsOn()) return false;
  const base = process.env.RESEND_API_URL || "https://api.resend.com";
  try {
    const r = await fetch(`${base}/emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: m.from, to: m.to, subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}), ...(m.replyTo ? { reply_to: m.replyTo } : {}), ...(m.headers ? { headers: m.headers } : {}), ...(m.attachments?.length ? { attachments: m.attachments.map((x) => ({ filename: x.filename, content: x.content, ...(x.contentType ? { content_type: x.contentType } : {}) })) } : {}) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** A display name that is safe inside a From header: no quotes, angle brackets or line breaks. */
export function headerName(raw: string): string {
  return raw.replace(/[\r\n"<>\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Tells the account holder their password was changed, so an unexpected change gets noticed. Best effort. */
export async function notifyPasswordChanged(to: string, how: "reset" | "changed" | "set"): Promise<void> {
  const when = new Date().toUTCString();
  const text = [
    "Hello,",
    "",
    how === "reset"
      ? `The password for your Pagelyt account was reset with an email code on ${when}.`
      : how === "set"
        ? `A password was added to your Pagelyt account from your account page on ${when}. You can now also sign in with your email and this password.`
        : `The password for your Pagelyt account was changed from your account page on ${when}.`,
    "Other browsers and devices were signed out.",
    "",
    "If this was you, there is nothing more to do.",
    "If it wasn't, reset your password straight away at https://pagelyt.dev/login?forgot=1 and reply to this email.",
    "",
    "Pagelyt",
  ].join("\n");
  await sendEmail({ from: process.env.ALERT_FROM ?? "Pagelyt <alerts@pagelyt.dev>", to, subject: how === "set" ? "A password was added to your Pagelyt account" : "Your Pagelyt password was changed", text, replyTo: process.env.CONTACT_EMAIL ?? "customer_care@pagelyt.dev" });
}

/* ---------- Admin shared scans ---------- */

export type ReportSection = { heading: string; body: string };
export type ReportMailInput = {
  to: string;
  link: string;
  host: string;
  score: number | null;
  note?: string;
  /** Area scores, in report order. */
  areas?: { name: string; score: number }[];
  /** The biggest issues (titles only), highest severity first. At most 3 are shown. */
  top?: { title: string; severity: "high" | "medium" | "low" }[];
  /** Extra text blocks the admin added under the note. */
  sections?: ReportSection[];
  /** Replaces the default subject. */
  subject?: string;
  /** Replaces the closing "Pagelyt" (e.g. "Sudharma\nFounder, Pagelyt"). */
  signoff?: string;
  /** Outreach: an unsubscribe link and the sender's postal address, shown in the small print. */
  unsubscribe?: { url: string; address: string };
};

/** The report link an admin scanned for someone: score, area scores, top issues, the admin's note and extra sections,
    and a button. Same palette as the score alert. From and reply-to are the support address. */
export function scanReportMail(o: ReportMailInput): Mail {
  const addr = contact();
  const subject = o.subject?.trim() || `Your website report for ${o.host}`;
  const areas = o.areas ?? [];
  const top = (o.top ?? []).slice(0, 3);
  const sections = (o.sections ?? []).filter((s) => s.body.trim() || s.heading.trim());
  const signoff = o.signoff?.trim() || "Pagelyt";

  const text = [
    "Hello,",
    "",
    `We scanned ${o.host} with Pagelyt and your report is ready.`,
    ...(o.score != null ? [`Overall score: ${o.score} / 100.`] : []),
    ...(areas.length ? ["", "Area scores:", ...areas.map((a) => `• ${a.name}: ${a.score}`)] : []),
    ...(top.length ? ["", "Top issues to fix:", ...top.map((f) => `• ${f.title}`)] : []),
    ...(o.note ? ["", o.note] : []),
    ...sections.flatMap((s) => ["", ...(s.heading.trim() ? [s.heading.trim()] : []), ...(s.body.trim() ? [s.body.trim()] : [])]),
    "",
    `Open your report: ${o.link}`,
    "Sign in or sign up with this email to see the full report. It is saved to your account.",
    "",
    "Questions? Just reply to this email.",
    "",
    signoff,
    ...(o.unsubscribe ? ["", "--", `Don't want emails like this? Unsubscribe: ${o.unsubscribe.url}`, ...(o.unsubscribe.address ? [o.unsubscribe.address] : [])] : []),
  ].join("\n");

  const h = escapeHtml;
  const C = { brand: "#7a3fd0", brandDark: "#4f2394", lilac: "#f7f1ff", lilac2: "#efe4ff", line: "#e8e1f2", ink: "#1d1020", muted: "#5c4752" };
  const TONE = { good: { fg: "#2f9e72", bg: "#dff4ec", ink: "#135a3f" }, ok: { fg: "#d98a0b", bg: "#fff2d9", ink: "#6b4300" }, bad: { fg: "#d6453d", bg: "#fde6e4", ink: "#8a1f19" } };
  const toneOf = (n: number) => TONE[n >= 80 ? "good" : n >= 50 ? "ok" : "bad"];
  const SEV = { high: { label: "High", t: TONE.bad }, medium: { label: "Medium", t: TONE.ok }, low: { label: "Low", t: { fg: C.brand, bg: C.lilac2, ink: C.brandDark } } };
  const kicker = (s: string) => `<p style="margin:24px 0 8px;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:${C.brand}">${h(s)}</p>`;
  const para = (s: string, extra = "") => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${C.ink};white-space:pre-line${extra}">${h(s)}</p>`;

  // Two area scores per row: a coloured number tile and the area name. Tables keep it intact in Outlook and on phones.
  const areaCell = (a: { name: string; score: number }, left: boolean) => {
    const t = toneOf(a.score);
    return `<td width="50%" valign="top" class="pl-ac" style="padding:${left ? "0 4px 8px 0" : "0 0 8px 4px"}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid ${C.line};border-radius:10px"><tr>
<td width="44" style="padding:9px 0 9px 10px"><div style="width:38px;height:30px;line-height:30px;border-radius:8px;background:${t.bg};color:${t.ink};font-size:15px;font-weight:bold;text-align:center">${a.score}</div></td>
<td style="padding:9px 10px;font-size:13px;line-height:1.3;color:${C.ink}">${h(a.name)}</td></tr></table></td>`;
  };
  const areaRows: string[] = [];
  for (let i = 0; i < areas.length; i += 2) areaRows.push(`<tr>${areaCell(areas[i], true)}${areas[i + 1] ? areaCell(areas[i + 1], false) : `<td width="50%" class="pl-ac"></td>`}</tr>`);

  const issueRows = top
    .map((f, i) => {
      const s = SEV[f.severity];
      return `<tr><td style="padding:10px 12px;${i ? `border-top:1px solid ${C.line};` : ""}font-size:14px;line-height:1.45;color:${C.ink}">
<span style="display:inline-block;margin:0 8px 2px 0;padding:2px 8px;border-radius:999px;background:${s.t.bg};color:${s.t.ink};font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:.04em">${s.label}</span>${h(f.title)}</td></tr>`;
    })
    .join("");

  const sectionHtml = sections
    .map((s) => `${s.heading.trim() ? `<p style="margin:22px 0 6px;font-size:17px;font-weight:bold;color:${C.ink}">${h(s.heading.trim())}</p>` : `<div style="height:8px"></div>`}${s.body.trim() ? para(s.body.trim()) : ""}`)
    .join("");

  const sc = o.score;
  const t = sc != null ? toneOf(sc) : null;
  const verdict = sc == null ? "" : sc >= 80 ? "Strong, with a few things to polish" : sc >= 50 ? "Good base, with clear wins available" : "Several issues worth fixing soon";

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(subject)}</title><style>@media (max-width:440px){.pl-ac{display:block!important;width:100%!important;padding:0 0 8px!important}.pl-pad{padding:20px 16px!important}.pl-out{padding:16px 8px!important}}</style></head><body style="margin:0;background:${C.lilac};font-family:Arial,Helvetica,sans-serif;color:${C.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pl-out" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px;overflow:hidden;border:1px solid ${C.line}">
<tr><td bgcolor="${C.brand}" style="padding:22px 24px 24px;background:${C.brand};background-image:linear-gradient(135deg,${C.brand},${C.brandDark});color:#fff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:19px;font-weight:bold;color:#fff;letter-spacing:-.01em">Pagelyt</td>
<td align="right"><span style="display:inline-block;padding:4px 11px;border-radius:999px;background:rgba(255,255,255,.18);color:#fff;font-size:11px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase">Website report</span></td>
</tr></table>
<p style="margin:18px 0 0;font-size:13px;color:#e2cfff">Your report is ready for</p>
<p style="margin:2px 0 0;font-size:26px;font-weight:bold;color:#fff;word-break:break-word">${h(o.host)}</p>
</td></tr>
<tr><td class="pl-pad" style="padding:24px">
${sc != null && t ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.lilac};border:1px solid ${C.line};border-radius:14px"><tr>
<td width="96" style="padding:16px 0 16px 16px"><div style="width:74px;height:74px;line-height:74px;border-radius:50%;background:#fff;border:6px solid ${t.fg};text-align:center;font-size:28px;font-weight:bold;color:${t.ink}">${sc}</div></td>
<td style="padding:16px">
<p style="margin:0 0 4px;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:${C.muted}">Overall score</p>
<p style="margin:0 0 4px;font-size:16px;color:${C.ink}"><b style="font-size:20px">${sc}</b> / 100</p>
<p style="margin:0;font-size:13px;color:${C.muted}">${verdict}</p>
</td></tr></table>` : ""}
${areas.length ? `${kicker("Scores by area")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${areaRows.join("")}</table>` : ""}
${top.length ? `${kicker("Top issues to fix")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};border-radius:12px">${issueRows}</table>` : ""}
${o.note ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td style="padding:14px 16px;background:${C.lilac};border-left:4px solid ${C.brand};border-radius:10px;font-size:15px;line-height:1.6;color:${C.ink};white-space:pre-line">${h(o.note)}</td></tr></table>` : ""}
${sectionHtml ? `<div style="margin-top:8px">${sectionHtml}</div>` : ""}
<p style="margin:22px 0 0;font-size:14px;line-height:1.55;color:${C.muted}">Sign in or sign up with this email to see the full report with every issue and how to fix it. It is saved to your account.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0"><tr><td align="center" bgcolor="${C.brand}" style="border-radius:999px;background:${C.brand};background-image:linear-gradient(135deg,${C.brand},${C.brandDark})"><a href="${h(o.link)}" style="display:block;padding:14px 24px;border-radius:999px;color:#fff;text-decoration:none;font-weight:bold;font-size:16px">Open your full report →</a></td></tr></table>
<p style="margin:24px 0 0;padding-top:18px;border-top:1px solid ${C.line};font-size:14px;line-height:1.55;color:${C.muted}">Questions? Just reply to this email.</p>
<p style="margin:6px 0 0;font-size:15px;line-height:1.5;color:${C.ink}">${signoff.split(/\r?\n/).map((l, i) => (i === 0 ? `<b style="color:${C.brand}">${h(l)}</b>` : `<span style="font-size:13px;color:${C.muted}">${h(l)}</span>`)).join("<br>")}</p>
</td></tr></table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:${C.muted};max-width:560px">Sent by Pagelyt, website health, SEO and security checks. Reply to this email to reach us.${o.unsubscribe ? `<br>Don't want emails like this? <a href="${h(o.unsubscribe.url)}" style="color:${C.muted}">Unsubscribe</a>.${o.unsubscribe.address ? `<br>${h(o.unsubscribe.address)}` : ""}` : ""}</p>
</td></tr></table></body></html>`;
  return { from: `Pagelyt <${addr}>`, to: o.to, subject, text, html, replyTo: addr };
}

/* ---------- Score alerts after a rescan ---------- */

export type ScoreAlert = {
  to: string;
  subject: string;
  host: string;
  link: string; // the new report
  accountLink: string;
  byAdmin: boolean; // an admin started this rescan from the panel
  score: number;
  prevScore: number;
  prevAt: string | null; // ISO date of the scan compared with
  areas: { name: string; from: number; to: number }[]; // areas whose score moved, biggest change first
  newHigh: string[];
  fixed: string[];
  fixedCount: number;
  change: { visual?: number | null; text?: number | null; title?: { from: string; to: string } | null } | null;
};

const dayText = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** The owner's alert after a scheduled or admin rescan: score, area changes, new and fixed issues, homepage change. */
export function scoreAlertMail(o: ScoreAlert): Mail {
  const drop = o.prevScore - o.score;
  const since = o.prevAt ? ` since your scan on ${dayText(o.prevAt)}` : " since your last scan";
  const intro = o.byAdmin ? `We ran a fresh scan of ${o.host} for you. Here is what changed${since}.` : `Your scheduled scan of ${o.host} is done. Here is what changed${since}.`;
  const introHtml = o.byAdmin ? `We ran a fresh scan of ${o.host} for you. Here is what changed.` : `Your scheduled scan of ${o.host} is done. Here is what changed.`; // the date is in the header
  const scoreLine = drop !== 0 ? `Overall score: ${o.prevScore} → ${o.score} (${signed(-drop)})` : `Overall score: ${o.score} / 100 (no change)`;
  const ch = o.change;
  const changeLines = ch
    ? [
        ...(ch.visual != null ? [`About ${ch.visual}% of the page looks different`] : []),
        ...(ch.text != null ? [`About ${ch.text}% of the text changed`] : []),
        ...(ch.title ? [`Title changed from “${ch.title.from}” to “${ch.title.to}”`] : []),
      ]
    : [];
  const moreFixed = o.fixedCount - o.fixed.length;
  const footer = "You get these emails because scheduled scans and alerts are on for this site. You can change this under Account on Pagelyt.";

  const text = [
    "Hello,",
    "",
    intro,
    "",
    scoreLine,
    ...(o.areas.length ? ["", "Area scores:", ...o.areas.map((a) => `• ${a.name}: ${a.from} → ${a.to} (${signed(a.to - a.from)})`)] : []),
    ...(o.newHigh.length ? ["", `New high-priority issue${o.newHigh.length > 1 ? "s" : ""}:`, ...o.newHigh.map((t) => `• ${t}`)] : []),
    ...(o.fixedCount ? ["", `Fixed since last scan (${o.fixedCount}):`, ...o.fixed.map((t) => `• ${t}`), ...(moreFixed > 0 ? [`• and ${moreFixed} more`] : [])] : []),
    ...(ch ? ["", "Your homepage changed since the last scan:", ...changeLines.map((t) => `• ${t}`), "If you did not make this change, check the site now: it may have been hacked."] : []),
    "",
    `See the full report: ${o.link}`,
    "",
    "Questions? Just reply to this email.",
    "",
    "Pagelyt",
    "",
    `${footer} ${o.accountLink}`,
  ].join("\n");

  // Dashboard palette (app/globals.css): purple brand, lilac surfaces, good / ok / bad tones at 80 and 50.
  const h = escapeHtml;
  const C = { brand: "#7a3fd0", brandDark: "#4f2394", lilac: "#f7f1ff", lilac2: "#efe4ff", line: "#e8e1f2", ink: "#1d1020", muted: "#5c4752" };
  const TONE = { good: { fg: "#2f9e72", bg: "#dff4ec", ink: "#135a3f" }, ok: { fg: "#d98a0b", bg: "#fff2d9", ink: "#6b4300" }, bad: { fg: "#d6453d", bg: "#fde6e4", ink: "#8a1f19" } };
  const toneOf = (n: number) => TONE[n >= 80 ? "good" : n >= 50 ? "ok" : "bad"];
  const deltaPill = (d: number) => {
    const t = d > 0 ? TONE.good : d < 0 ? TONE.bad : { bg: C.lilac2, ink: C.muted };
    return `<span style="display:inline-block;padding:2px 9px;border-radius:999px;background:${t.bg};color:${t.ink};font-size:12px;font-weight:bold;white-space:nowrap">${d > 0 ? "▲" : d < 0 ? "▼" : "•"} ${d === 0 ? "no change" : signed(d)}</span>`;
  };
  // Same look as the report email (scanReportMail): purple header, score ring, two area tiles per row, pill lists, full-width button.
  const kicker = (s: string) => `<p style="margin:24px 0 8px;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:${C.brand}">${h(s)}</p>`;
  const areaCell = (a: { name: string; from: number; to: number }, left: boolean) => {
    const t = toneOf(a.to);
    const d = a.to - a.from;
    const dt = d > 0 ? TONE.good : TONE.bad;
    return `<td width="50%" valign="top" class="pl-ac" style="padding:${left ? "0 4px 8px 0" : "0 0 8px 4px"}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid ${C.line};border-radius:10px"><tr>
<td width="44" style="padding:9px 0 9px 10px"><div style="width:38px;height:30px;line-height:30px;border-radius:8px;background:${t.bg};color:${t.ink};font-size:15px;font-weight:bold;text-align:center">${a.to}</div></td>
<td style="padding:9px 10px;font-size:13px;line-height:1.3;color:${C.ink}">${h(a.name)}<br><span style="font-size:12px;color:${C.muted}">was ${a.from} </span><span style="font-size:12px;font-weight:bold;color:${dt.ink}">${d > 0 ? "▲" : "▼"} ${signed(d)}</span></td></tr></table></td>`;
  };
  const areaRows: string[] = [];
  for (let i = 0; i < o.areas.length; i += 2) areaRows.push(`<tr>${areaCell(o.areas[i], true)}${o.areas[i + 1] ? areaCell(o.areas[i + 1], false) : `<td width="50%" class="pl-ac"></td>`}</tr>`);
  const pillList = (items: string[], label: string, tone: { bg: string; ink: string }) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};border-radius:12px">${items
      .map(
        (x, i) => `<tr><td style="padding:10px 12px;${i ? `border-top:1px solid ${C.line};` : ""}font-size:14px;line-height:1.45;color:${C.ink}">${
          label ? `<span style="display:inline-block;margin:0 8px 2px 0;padding:2px 8px;border-radius:999px;background:${tone.bg};color:${tone.ink};font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:.04em">${label}</span>` : ""
        }${h(x)}</td></tr>`,
      )
      .join("")}</table>`;
  const t = toneOf(o.score);
  const verdict = drop > 0 ? "Lower than last time" : drop < 0 ? "Better than last time" : "Same as last time";
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(o.subject)}</title><style>@media (max-width:440px){.pl-ac{display:block!important;width:100%!important;padding:0 0 8px!important}.pl-pad{padding:20px 16px!important}.pl-out{padding:16px 8px!important}}</style></head><body style="margin:0;background:${C.lilac};font-family:Arial,Helvetica,sans-serif;color:${C.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pl-out" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px;overflow:hidden;border:1px solid ${C.line}">
<tr><td bgcolor="${C.brand}" style="padding:22px 24px 24px;background:${C.brand};background-image:linear-gradient(135deg,${C.brand},${C.brandDark});color:#fff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:19px;font-weight:bold;color:#fff;letter-spacing:-.01em">Pagelyt</td>
<td align="right"><span style="display:inline-block;padding:4px 11px;border-radius:999px;background:rgba(255,255,255,.18);color:#fff;font-size:11px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase">${o.byAdmin ? "Fresh scan" : "Scan alert"}</span></td>
</tr></table>
<p style="margin:18px 0 0;font-size:13px;color:#e2cfff">${o.byAdmin ? "Fresh scan results for" : "Scheduled scan results for"}</p>
<p style="margin:2px 0 0;font-size:26px;font-weight:bold;color:#fff;word-break:break-word">${h(o.host)}</p>
<p style="margin:4px 0 0;font-size:13px;color:#e2cfff">${o.prevAt ? `Compared with your scan on ${h(dayText(o.prevAt))}` : "Compared with your last scan"}</p>
</td></tr>
<tr><td class="pl-pad" style="padding:24px">
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${C.ink}">Hello,<br>${h(introHtml)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.lilac};border:1px solid ${C.line};border-radius:14px"><tr>
<td width="96" style="padding:16px 0 16px 16px"><div style="width:74px;height:74px;line-height:74px;border-radius:50%;background:#fff;border:6px solid ${t.fg};text-align:center;font-size:28px;font-weight:bold;color:${t.ink}">${o.score}</div></td>
<td style="padding:16px">
<p style="margin:0 0 4px;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:${C.muted}">Overall score</p>
<p style="margin:0 0 6px;font-size:16px;color:${C.ink}">${drop !== 0 ? `<span style="color:${C.muted}">${o.prevScore} →</span> ` : ""}<b style="font-size:20px">${o.score}</b> / 100</p>
${deltaPill(-drop)} <span style="font-size:13px;color:${C.muted}">${verdict}</span>
</td></tr></table>
${o.areas.length ? `${kicker("Area scores that moved")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${areaRows.join("")}</table>` : ""}
${o.newHigh.length ? `${kicker(`New high-priority issue${o.newHigh.length > 1 ? "s" : ""}`)}${pillList(o.newHigh, "High", TONE.bad)}` : ""}
${o.fixedCount ? `${kicker(`Fixed since last scan (${o.fixedCount})`)}${pillList([...o.fixed, ...(moreFixed > 0 ? [`and ${moreFixed} more`] : [])], "Fixed", TONE.good)}` : ""}
${ch ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td style="padding:14px 16px;background:${TONE.ok.bg};border-left:4px solid ${TONE.ok.fg};border-radius:10px">
<p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:${TONE.ok.ink}">◐&nbsp; Your homepage changed</p>
<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6;color:${TONE.ok.ink}">${changeLines.map((x) => `<li>${h(x)}</li>`).join("")}</ul>
<p style="margin:8px 0 0;font-size:13px;line-height:1.5;font-weight:bold;color:${TONE.bad.ink}">If you did not make this change, check the site now: it may have been hacked.</p></td></tr></table>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0"><tr><td align="center" bgcolor="${C.brand}" style="border-radius:999px;background:${C.brand};background-image:linear-gradient(135deg,${C.brand},${C.brandDark})"><a href="${h(o.link)}" style="display:block;padding:14px 24px;border-radius:999px;color:#fff;text-decoration:none;font-weight:bold;font-size:16px">Open your full report →</a></td></tr></table>
<p style="margin:24px 0 0;padding-top:18px;border-top:1px solid ${C.line};font-size:14px;line-height:1.55;color:${C.muted}">Questions? Just reply to this email.</p>
<p style="margin:6px 0 0;font-size:15px;line-height:1.5"><b style="color:${C.brand}">Pagelyt</b></p>
</td></tr></table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:${C.muted};max-width:560px">You get these emails because scheduled scans and alerts are on for this site. You can change this under <a href="${h(o.accountLink)}" style="color:${C.muted}">Account</a> on Pagelyt.</p>
</td></tr></table></body></html>`;
  return { from: bookingFrom(), to: o.to, subject: o.subject, text, html, replyTo: contact() };
}

/* ---------- Consultation bookings ---------- */

type BookingMail = { id: string; starts_at: string; ends_at: string; session: string; name: string; email: string; website: string | null; message: string | null; timezone: string | null; meet_url: string | null };

const b64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const x of bytes) bin += String.fromCharCode(x);
  return btoa(bin);
};
const contact = () => process.env.CONTACT_EMAIL ?? "customer_care@pagelyt.dev";
const bookingFrom = () => process.env.ALERT_FROM ?? "Pagelyt <alerts@pagelyt.dev>";

/** "Friday 20 November 2026, 10:30 to 11:00 (India Standard Time)" in a zone, falling back to IST. */
export function whenText(startIso: string, endIso: string, tz: string | null): string {
  const zone = (() => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz ?? "" });
      return tz || "Asia/Kolkata";
    } catch {
      return "Asia/Kolkata";
    }
  })();
  const day = new Date(startIso).toLocaleDateString("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const t = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "long" }).formatToParts(new Date(startIso)).find((p) => p.type === "timeZoneName")?.value ?? zone;
  return `${day}, ${t(startIso)} to ${t(endIso)} (${name})`;
}

/** Confirmation (or a changed time / added call link) to the visitor, with the calendar file attached. */
export async function sendBookingToVisitor(b: BookingMail, ics: string, manageUrl: string, kind: "confirmed" | "moved" | "link" | "cancelled"): Promise<boolean> {
  const when = whenText(b.starts_at, b.ends_at, b.timezone);
  const title = b.session.split(" · ")[0];
  const subject = kind === "confirmed" ? `Booked: ${title}, ${when.split(",")[0]}` : kind === "moved" ? `New time for your Pagelyt consultation` : kind === "link" ? `Your call link for the Pagelyt consultation` : `Cancelled: your Pagelyt consultation`;
  const text = [
    `Hello ${b.name.split(" ")[0]},`,
    "",
    kind === "cancelled" ? `Your ${title} on ${when} has been cancelled.` : kind === "moved" ? `Your ${title} has moved to ${when}.` : kind === "link" ? `Here is the video call link for your ${title} on ${when}:` : `Your ${title} is booked for ${when}.`,
    ...(kind === "link" && b.meet_url ? ["", b.meet_url] : []),
    ...(kind === "cancelled"
      ? ["", "If you'd like another time, book again at https://pagelyt.dev/consultation."]
      : [
          "",
          b.meet_url && kind !== "link" ? `Join the call: ${b.meet_url}` : kind !== "link" ? "Sudharma will email you the video call link before the session." : "",
          "",
          "The attached calendar file adds it to your calendar.",
          "Payment: nothing to pay now. We email an invoice after booking.",
          "",
          `Need to cancel? ${manageUrl}`,
          "To change the time, just reply to this email.",
        ]),
    "",
    "Pagelyt",
  ].join("\n");
  return sendEmail({ from: bookingFrom(), to: b.email, subject, text, replyTo: contact(), attachments: [{ filename: kind === "cancelled" ? "cancelled.ics" : "consultation.ics", content: b64(ics), contentType: "text/calendar" }] });
}

/** A heads-up to Pagelyt for each new booking or visitor cancellation. */
export async function sendBookingToFounder(b: BookingMail, ics: string, kind: "new" | "cancelled"): Promise<boolean> {
  const when = whenText(b.starts_at, b.ends_at, "Asia/Kolkata");
  const text = [
    kind === "new" ? "New consultation booking." : "A visitor cancelled their consultation.",
    "",
    `When: ${when}`,
    `Session: ${b.session}`,
    `Name: ${b.name}`,
    `Email: ${b.email}`,
    `Website: ${b.website ?? "-"}`,
    `Their timezone: ${b.timezone ?? "-"}`,
    "",
    b.message ? `Message:\n${b.message}` : "No message.",
    "",
    kind === "new" ? "Add the video call link in /admin (Bookings) and the visitor gets it by email." : "",
  ].join("\n");
  return sendEmail({ from: bookingFrom(), to: contact(), subject: `${kind === "new" ? "Booking" : "Cancelled"}: ${b.session.split(" · ")[0]}, ${when.split(" (")[0]}`, text, replyTo: b.email, attachments: [{ filename: "booking.ics", content: b64(ics), contentType: "text/calendar" }] });
}

/** A heads-up to Sudharma for each freelance enquiry from the signed-in "Work with me" modal. */
export async function sendFreelanceToFounder(r: { name: string; email: string; session: string | null; website: string | null; message: string | null }): Promise<boolean> {
  const text = [
    "New freelance enquiry from Pagelyt.",
    "",
    `Service: ${r.session ?? "-"}`,
    `Name: ${r.name}`,
    `Email: ${r.email}`,
    `Website: ${r.website ?? "-"}`,
    "",
    r.message ? r.message : "No message.",
    "",
    "It is also in /admin (Requests). Reply to this email to answer them directly.",
  ].join("\n");
  return sendEmail({ from: bookingFrom(), to: contact(), subject: `Freelance: ${r.session ?? "enquiry"} from ${headerName(r.name)}`, text, replyTo: r.email });
}
