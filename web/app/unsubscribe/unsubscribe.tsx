"use client";

import Link from "next/link";
import { useState } from "react";

export function Unsubscribe({ t }: { t: string }) {
  const [state, setState] = useState<"ask" | "busy" | "done">("ask");
  const [err, setErr] = useState(t ? "" : "This link isn't complete. Use the link from the bottom of our email, or just reply to it.");

  const go = async () => {
    setState("busy");
    setErr("");
    const r = await fetch("/api/unsubscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    if (!r?.ok) {
      setState("ask");
      return setErr(j?.error || "That didn't work just now. Reply to the email and we'll remove you by hand.");
    }
    setState("done");
  };

  if (state === "done")
    return (
      <div className="rq">
        <h1 className="bk-mh">You’re unsubscribed</h1>
        <p>You won’t hear from us again. Sorry for the interruption.</p>
        <Link className="btn ghost" href="/">Go to Pagelyt</Link>
      </div>
    );

  return (
    <div className="rq">
      <h1 className="bk-mh">Unsubscribe from Pagelyt emails</h1>
      <p>We wrote to you about your website. Press the button and we won’t email you again.</p>
      {err && <p className="rq-err" role="alert">{err}</p>}
      <div className="bk-row">
        <button type="button" className="btn" disabled={!t || state === "busy"} onClick={go}>{state === "busy" ? "Unsubscribing…" : "Unsubscribe"}</button>
      </div>
    </div>
  );
}
