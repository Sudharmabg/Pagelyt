"use client";

import { useHeadHeight } from "../side-rail";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReportProps, Teaser } from "@/lib/scan/report-props";
import type { GlimpseIssue } from "@/lib/scan/guest";
import { track } from "@/lib/analytics";
import { dropGuestKey, readGuestKey } from "../guest-key";
import { MODULE_NAMES } from "@/lib/scan/types";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useSignedInUser } from "@/lib/use-signed-in";
import { AuthLink } from "../auth-link";
import { LeadModal } from "../lead-modal";
import { PageLoader } from "../page-loader";
import { Ring, tone } from "../ui";
import { Dashboard } from "./dashboard";
import { AreaIcon } from "./icons";

/* The glimpse of a report nobody has claimed yet. The server sends only the scores (and, for guests, three issue
   titles), so this page shows them and asks the visitor to sign in.
   - `invite`: a scan an admin made to share (admin Scan tab). The first person to sign in gets the report
     (POST /api/scan/:id/invite).
   - `guest`: a visitor's homepage scan (`top` = its three most important issues). Only the browser that ran it holds
     the key to claim it (POST /api/scan/:id/guest); anyone else sees the glimpse with "Run your own free scan".
     A website another account registered meanwhile stays locked, with log in / prove ownership.
   Once claimed the page reloads as the normal dashboard. An admin sees the whole report here without taking it. */

type State = "checking" | "signin" | "opening" | "admin" | "other" | "not_owner";

export function InviteGate({ id, host, teaser, guest, top = [] }: { id: string; host: string; teaser: Teaser; guest?: boolean; top?: GlimpseIssue[] }) {
  useHeadHeight();
  const router = useRouter();
  const user = useSignedInUser();
  const uid = user === undefined ? undefined : (user?.id ?? null);
  const [state, setState] = useState<State>("checking");
  const [report, setReport] = useState<ReportProps | null>(null);
  const [modal, setModal] = useState(false);
  const [note, setNote] = useState("");
  const [ownedBy, setOwnedBy] = useState(""); // the domain, when another account owns the website

  useEffect(() => {
    if (guest) track("guest_glimpse_view", { host, mine: !!readGuestKey(id) });
  }, [guest, host, id]);

  useEffect(() => {
    if (uid === undefined) return;
    let live = true;
    (async () => {
      const token = uid ? (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token : undefined;
      const auth: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
      const key = guest ? readGuestKey(id) : null;
      // Someone else's guest scan: nothing to claim here, unless an admin is looking.
      if (guest && !key && !uid) return live && setState("other");
      const r = (await fetch(`/api/scan/${id}/${guest ? "guest" : "invite"}`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(guest ? { key } : {}) })
        .then((x) => x.json())
        .catch(() => ({}))) as { state?: string; error?: string; domain?: string };
      if (!live) return;
      if (r.state === "yours" || (r.state === "taken" && !guest)) {
        if (guest) {
          dropGuestKey(id);
          track("guest_report_claimed", { host });
        }
        setState("opening");
        return router.refresh(); // the server now sends the full report
      }
      if (r.state === "other" || r.state === "taken") return setState("other");
      if (r.state === "not_owner") {
        track("guest_claim_blocked", { host, reason: "not_owner" });
        setOwnedBy(r.domain ?? host);
        return setState("not_owner");
      }
      if (r.state === "admin") {
        const full = (await fetch(`/api/admin/report?id=${encodeURIComponent(id)}`, { headers: auth }).then((x) => (x.ok ? x.json() : null)).catch(() => null)) as ReportProps | null;
        if (!live) return;
        if (full) {
          setReport(full);
          return setState("admin");
        }
      }
      setNote(r.state === "unverified" ? "Confirm your email address first, then open this link again." : uid ? (r.error ?? "We couldn’t open the report. Please refresh the page.") : "");
      setState("signin");
    })();
    return () => {
      live = false;
    };
  }, [id, uid, router, guest, host]);

  if (state === "admin" && report) {
    return (
      <>
        <Dashboard {...report} />
        <p className="inv-admin" role="status">Admin view. Nobody has signed in to this report yet.</p>
      </>
    );
  }

  const total = teaser.issues.high + teaser.issues.medium + teaser.issues.low;
  const busy = state === "checking" || state === "opening";
  const yourScan = `/?url=${encodeURIComponent(host)}`;

  return (
    <div className="dash live inv">
      <header className="dash-top">
        <Link href="/" className="dash-logo" aria-label="Pagelyt home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Pagelyt" width={140} height={30} />
        </Link>
        <div className="dash-site">
          <strong>{host}</strong>
          <span>Report ready</span>
        </div>
        <AuthLink compact />
      </header>

      <div className="dash-body">
        <nav className="dash-nav" aria-label="Areas checked">
          <p className="nav-h">Areas</p>
          {teaser.areas.map((a) => (
            <button key={a.key} type="button" disabled className="live-done">
              <span className="nv"><AreaIcon k={a.key} />{MODULE_NAMES[a.key]}</span>
              <b className={`t-${tone(a.score)}`}>{a.score}</b>
            </button>
          ))}
        </nav>

        <main className="dash-main">
          <section className="dash-hero" aria-label="Website score">
            <Ring v={teaser.overall} size={132} stroke={13} text={String(teaser.overall)} />
            <div className="dash-hero-txt">
              <p className="dash-eyebrow">Website Intelligence Score</p>
              <h1>The report for {host} is ready</h1>
              {state === "opening" ? (
                <PageLoader text="Opening your report…" />
              ) : (
                <>
                  <p>
                    We checked {host} in {teaser.areas.length} areas and found <strong>{total} issue{total === 1 ? "" : "s"}</strong>
                    {teaser.issues.high > 0 && <>, {teaser.issues.high} of them high priority</>}.{state === "other" || state === "not_owner" ? "" : " Sign in to see each one, why it matters and how to fix it."}
                  </p>
                  {note && <p className="lm-note" role="status">{note}</p>}
                  {state === "other" ? (
                    <p className="inv-cta">
                      <Link className="btn" href={yourScan}>Run your own free scan</Link>
                      <span className="panel-note">This report was started on another device, so only that device can open it in full.</span>
                    </p>
                  ) : state === "not_owner" ? (
                    <>
                      <p className="lm-note" role="status">
                        {ownedBy} is registered to another account. Log in with that account, or prove you own the site.
                      </p>
                      <p className="inv-cta">
                        <Link className="btn" href={`/claim?domain=${encodeURIComponent(ownedBy)}`}>Prove you own it</Link>
                        <Link className="btn ghost" href={`/login?next=${encodeURIComponent(`/dashboard/${id}`)}`}>Log in with another account</Link>
                      </p>
                    </>
                  ) : (
                    <p className="inv-cta">
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || !!uid}
                        onClick={() => {
                          if (guest) track("guest_signin_click", { host });
                          setModal(true);
                        }}
                      >
                        {state === "checking" ? "Checking…" : "Sign in to see the full report"}
                      </button>
                      <span className="panel-note">Free. It takes a minute.</span>
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <ul className="dash-cards" aria-label="Scores by area">
            {teaser.areas.map((a) => (
              <li key={a.key}>
                <div className={`live-card dc-${tone(a.score)} in`}>
                  <Ring v={a.score} size={64} stroke={7} text={String(a.score)} />
                  <span className="dc-name"><AreaIcon k={a.key} size={16} />{MODULE_NAMES[a.key]}</span>
                  <span className="dc-n">Details locked</span>
                </div>
              </li>
            ))}
          </ul>

          <section className="panel inv-lock" aria-label="Issues found">
            <h2>{total} issue{total === 1 ? "" : "s"} found</h2>
            <ul className="inv-sev">
              <li className="bad"><b>{teaser.issues.high}</b><span>High priority</span></li>
              <li className="warn"><b>{teaser.issues.medium}</b><span>Medium</span></li>
              <li><b>{teaser.issues.low}</b><span>Low</span></li>
            </ul>
            {top.length > 0 && (
              <>
                <h3 className="inv-top-h">Most important to fix</h3>
                <ol className="inv-top">
                  {top.map((f, i) => (
                    <li key={i} className={`sev-${f.severity}`}>
                      <span className="inv-top-sev">{f.severity === "high" ? "High" : f.severity === "medium" ? "Medium" : "Low"}</span>
                      <span className="inv-top-t">{f.title}</span>
                      <span className="inv-top-a"><AreaIcon k={f.area} size={14} />{MODULE_NAMES[f.area]}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className="panel-note">
              {top.length > 0 ? "Why each one matters, the affected pages and how to fix it" : "The list of issues, the affected pages and the fix for each one"} open after you sign in.
            </p>
          </section>
        </main>
      </div>

      <LeadModal
        open={modal}
        url=""
        host={host}
        tool={host}
        unlock
        onClose={() => setModal(false)}
        onSubmit={async () => {
          setModal(false); // signed in: the effect above runs again and opens the report
          return null;
        }}
      />
    </div>
  );
}
