"use client";

import { useEffect, useState } from "react";
import { SignInLink } from "../../sign-in-modal";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useSignedInUser } from "@/lib/use-signed-in";
import { track } from "@/lib/analytics";

/* The consent card. The app's request arrives in the query string; it is kept in sessionStorage so that signing in
   (which may leave for Google or GitHub and come back to /oauth/authorize?resume=1) doesn't lose it. The server checks
   the request (/api/oauth/authorize "check") before anything is shown, and again on Allow. */

const KEY = "pl_oauth_request";
const PARAMS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource"];

type Check = { client: { name: string; uri: string | null }; redirectHost: string };
type Fail = { error: string; redirect?: string | null };

function readRequest(): Record<string, string> | null {
  const q = new URLSearchParams(window.location.search);
  if (q.get("resume") === "1") {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    } catch {
      return null;
    }
  }
  const p: Record<string, string> = {};
  for (const k of PARAMS) {
    const v = q.get(k);
    if (v !== null) p[k] = v.slice(0, 2000);
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode: signing in with email still works, Google/GitHub would need the app to start again */
  }
  return p;
}

async function send(params: Record<string, string>, decision: "check" | "approve" | "deny") {
  const t = (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token;
  const r = await fetch("/api/oauth/authorize", { method: "POST", headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ params, decision }) });
  const j = (await r.json().catch(() => ({ error: "Something went wrong. Please try again." }))) as Record<string, unknown>;
  return { ok: r.ok, status: r.status, j };
}

const finish = (url: string) => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.location.assign(url);
};

export function Consent() {
  const user = useSignedInUser();
  const [params, setParams] = useState<Record<string, string> | null | undefined>(undefined);
  const [info, setInfo] = useState<Check | null>(null);
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);

  useEffect(() => {
    Promise.resolve()
      .then(readRequest)
      .then(async (p) => {
        setParams(p);
        if (!p || !p.client_id) return setFail({ error: "This page needs a connection request from an app. Start from the app you want to connect (for example, add Pagelyt as a connector in Claude)." });
        const { ok, j } = await send(p, "check");
        if (ok) setInfo(j as unknown as Check);
        else setFail(j as unknown as Fail);
      })
      .catch(() => setFail({ error: "Something went wrong. Please try again." }));
  }, []);

  const decide = async (d: "approve" | "deny") => {
    if (!params) return;
    setBusy(d);
    try {
      const { ok, status, j } = await send(params, d);
      if (ok && typeof j.redirect === "string") {
        track(d === "approve" ? "mcp_app_connected" : "mcp_app_declined");
        return finish(j.redirect);
      }
      // The saved session ran out: sign out here so the card offers Sign in, keeping the request.
      if (status === 401 && d === "approve") {
        await supabaseBrowser()?.auth.signOut().catch(() => undefined);
        setBusy(null);
        return;
      }
      setFail(j as unknown as Fail);
    } catch {
      setFail({ error: "Something went wrong. Please try again." });
    }
    setBusy(null);
  };

  if (fail) {
    return (
      <div className="panel auth-card" role="alert">
        <h2 className="consent-h">We couldn&rsquo;t connect this app</h2>
        <p className="panel-note">{fail.error}</p>
        {fail.redirect && (
          <div className="acct-links consent-actions">
            <button type="button" className="dash-btn" onClick={() => finish(fail.redirect!)}>Go back to the app</button>
          </div>
        )}
      </div>
    );
  }
  if (params === undefined || !info || user === undefined) return <div className="panel auth-card" aria-busy="true"><p className="panel-note">Checking the request…</p></div>;

  const name = info.client.name;
  if (!user) {
    return (
      <div className="panel auth-card">
        <h2 className="consent-h">Sign in to connect {name}</h2>
        <p className="panel-note">{name} wants to use your Pagelyt account. Sign in first, then you can choose whether to allow it.</p>
        <div className="acct-links consent-actions">
          <SignInLink className="dash-btn primary" next="/oauth/authorize?resume=1" stay>Sign in</SignInLink>
          <button type="button" className="dash-btn ghost" onClick={() => void decide("deny")} disabled={!!busy}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel auth-card">
      <h2 className="consent-h"><b>{name}</b> wants to connect to your Pagelyt account</h2>
      <p className="panel-note">Signed in as <b>{user.email}</b>. If you allow it, {name} can:</p>
      <ul className="consent-list">
        <li>See your websites, reports, scores and issues</li>
        <li>Read fix guides and your Google traffic insights</li>
        <li>Start new scans of your websites (same limits as your dashboard)</li>
      </ul>
      <p className="panel-note">It can&rsquo;t change your settings, see your password or delete anything. It stays connected until it goes unused for 30 days, and you can disconnect it any time from <b>Account → AI apps</b>.</p>
      <p className="lm-fine">After you choose, you&rsquo;ll go back to <b>{info.redirectHost}</b>. Only allow apps you started connecting yourself.</p>
      <div className="acct-links consent-actions">
        <button type="button" className="dash-btn primary" onClick={() => void decide("approve")} disabled={!!busy}>{busy === "approve" ? "Connecting…" : `Allow ${name}`}</button>
        <button type="button" className="dash-btn ghost" onClick={() => void decide("deny")} disabled={!!busy}>{busy === "deny" ? "Cancelling…" : "Cancel"}</button>
      </div>
      <p className="lm-fine">Not you? <button type="button" className="fnd-link" onClick={() => void supabaseBrowser()?.auth.signOut()}>Sign out</button></p>
    </div>
  );
}
