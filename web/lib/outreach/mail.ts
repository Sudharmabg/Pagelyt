import { scanReportMail, type Mail } from "../email";
import type { ScanResult } from "../scan/types";
import { unsubToken } from "./unsub";

/* The outreach email: the admin Scan tab's report email (score, area tiles, top 3 issues, report button) with the
   agent's pitch as its note, an unsubscribe link and postal address in the small print, and the one-click
   unsubscribe headers Gmail and Yahoo look for.

   Safety switch: until OUTREACH_LIVE=1 an email only goes to an address listed in OUTREACH_TEST_TO (comma-separated),
   so a test run can never reach a real prospect. */

export const outreachLive = () => /^(1|true|yes|on)$/i.test((process.env.OUTREACH_LIVE ?? "").trim());
export const testAddresses = () => (process.env.OUTREACH_TEST_TO ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/** Null when this address may be emailed now, else why not. */
export function blockedByTestMode(to: string): string | null {
  if (outreachLive()) return null;
  return testAddresses().includes(to.trim().toLowerCase()) ? null : "Test mode: emails only go to the addresses in OUTREACH_TEST_TO until OUTREACH_LIVE=1.";
}

const SEV = { high: 0, medium: 1, low: 2 } as const;

export async function outreachMail(o: { to: string; origin: string; scanId: string | null; scan: ScanResult | null; host: string; subject: string; body: string; signoff: string }): Promise<Mail> {
  const token = await unsubToken(o.to);
  const unsubUrl = `${o.origin}/unsubscribe?t=${encodeURIComponent(token)}`;
  const oneClick = `${o.origin}/api/unsubscribe?t=${encodeURIComponent(token)}`;
  const r = o.scan;
  const m = scanReportMail({
    to: o.to,
    link: o.scanId ? `${o.origin}/dashboard/${o.scanId}` : o.origin,
    host: o.host,
    score: r ? r.overall : null,
    areas: r ? r.modules.filter((x) => !x.unmeasured).map((x) => ({ name: x.name, score: x.score })) : [],
    top: r ? [...r.findings].sort((a, b) => SEV[a.severity] - SEV[b.severity]).slice(0, 3).map((f) => ({ title: f.title, severity: f.severity })) : [],
    note: o.body,
    subject: o.subject,
    signoff: o.signoff,
    unsubscribe: { url: unsubUrl, address: process.env.OUTREACH_ADDRESS ?? "" },
  });
  return { ...m, headers: { "List-Unsubscribe": `<${oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
}
