import { emailsOn, scoreAlertMail, sendEmail } from "../email";
import { previousSnap, toSnap } from "./history";
import { live, rest, type ScanRow } from "./store";
import type { ScanResult } from "./types";
import { isBigChange } from "./visual";

/* Email the site owner after a scheduled or admin rescan when the score dropped, a new high-severity
   issue appeared or the homepage changed a lot. The email (scoreAlertMail) also lists area score changes and fixed issues,
   and says "we ran a fresh scan" when an admin started it. Needs emails switched on (lib/email.ts); otherwise this does nothing. Alerts are sent only for
   saved sites with a schedule and alerts switched on, never for one-off scans. */

const DROP_POINTS = 5;

type SiteRow = { id: string; cadence: string; alerts: boolean; user_id: string };

async function ownerEmail(userId: string): Promise<string | null> {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(`${base}/auth/v1/admin/users/${encodeURIComponent(userId)}`, { headers: { apikey: key!, authorization: `Bearer ${key}` } });
  return r.ok ? (((await r.json()) as { email?: string }).email ?? null) : null;
}

export async function alertAfterScan(row: ScanRow, result: ScanResult): Promise<void> {
  // Off until EMAILS_ON=1 and RESEND_API_KEY are set (see lib/email.ts).
  if (!emailsOn() || !live() || !row.site_id) return;
  const sites = await rest<SiteRow[]>(`sites?id=eq.${encodeURIComponent(row.site_id)}&select=id,cadence,alerts,user_id&limit=1`);
  const site = sites[0];
  if (!site || site.cadence === "none" || !site.alerts) return;

  const prev = await previousSnap(row);
  if (!prev) return; // first scan: nothing to compare with
  const now = toSnap(row.id, result);
  const drop = prev.overall - now.overall;
  const known = new Set(prev.keys);
  const newHigh = result.findings.filter((f) => f.severity === "high" && !known.has(`${f.module}:${f.id}:${f.title}`));
  const changed = isBigChange(result.change) ? result.change! : null;
  if (drop < DROP_POINTS && !newHigh.length && !changed) return;

  const to = await ownerEmail(site.user_id);
  if (!to) return;
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://pagelyt.dev";
  const nowKeys = new Set(now.keys);
  const fixed = prev.keys.filter((k) => !nowKeys.has(k)).map((k) => k.split(":").slice(2).join(":"));
  const areas = result.modules
    .filter((m) => typeof prev.mods[m.key] === "number" && prev.mods[m.key] !== m.score)
    .map((m) => ({ name: m.name, from: prev.mods[m.key], to: m.score }))
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
  const subject = newHigh.length ? `${result.host}: new high-priority issue found` : drop >= DROP_POINTS ? `${result.host}: score dropped ${drop} points` : `${result.host}: your homepage changed`;
  await sendEmail(
    scoreAlertMail({
      to,
      subject,
      host: result.host,
      link: `${origin}/dashboard/${row.id}`,
      accountLink: `${origin}/account`,
      byAdmin: !!row.invited_by && !row.invite, // an admin rescan from the panel (lib/scan/admin.ts)
      score: now.overall,
      prevScore: prev.overall,
      prevAt: prev.at || null,
      areas,
      newHigh: newHigh.slice(0, 5).map((f) => f.title),
      fixed: fixed.slice(0, 5),
      fixedCount: fixed.length,
      change: changed,
    })
  );
}
