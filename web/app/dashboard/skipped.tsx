"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SKIPPABLE } from "@/lib/scan/labels";
import { recheckScan } from "@/lib/run-scan";

/* Shown on a finished report when the scan had to skip some checks (Cloudflare kept stopping them; see advanceScan).
   Says what each one leaves out, with "Try again" to run just that check and refresh the report. */
export function SkippedNotice({ id, skipped }: { id: string; skipped: number[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ stage: number; text: string } | null>(null);
  const list = skipped.filter((s) => SKIPPABLE[s]);
  if (!list.length) return null;

  const retry = async (stage: number) => {
    setBusy(stage);
    setMsg(null);
    const r = await recheckScan(id, stage);
    setBusy(null);
    if ("skipped" in r) router.refresh();
    else setMsg({ stage, text: "busy" in r ? "This check is already running. Give it a minute, then reload." : r.error });
  };

  return (
    <section className="skp" aria-label="Checks we could not finish">
      <p className="skp-head">
        <strong>{list.length === 1 ? "One check" : `${list.length} checks`} could not finish this time.</strong> The rest of the report is complete. Scores below leave out what is listed here.
      </p>
      <ul className="skp-list">
        {list.map((s) => (
          <li key={s}>
            <span className="skp-txt">
              <b>{SKIPPABLE[s].name}</b>
              <span>{SKIPPABLE[s].lacks}</span>
              {msg?.stage === s && <span className="skp-err" role="alert">{msg.text}</span>}
            </span>
            <button type="button" className="dash-btn" onClick={() => void retry(s)} disabled={busy !== null}>
              {busy === s ? "Checking…" : "Try again"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
