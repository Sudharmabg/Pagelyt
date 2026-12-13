"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CopyButton, CopyField } from "@/components/avara/CopyButtonBlock";
import { stepScan } from "@/lib/run-scan";
import type { AdminInvite } from "@/lib/scan/admin-data";
import { DataTable, Score, ScoresDialog, fmtDate, type Caller, type Col } from "./kit";

/* Admin Scan tab: scan any website and share the link. Until somebody signs in through the link the report shows
   only its scores; the first person to sign in becomes its owner. The scan runs from this tab, so keep it open. */

const linkOf = (id: string) => `${window.location.origin}/dashboard/${id}`;

type Section = { key: number; heading: string; body: string };
const MAX_SECTIONS = 5;
const SIGNOFF_KEY = "pl-admin-signoff";

/** Email box for one finished scan: address, subject, note, extra sections, sign-off, live preview, Send. Calls onSent
    so the table can refresh its Sent column. The sign-off is remembered in this browser. */
function SendReport({ call, id, host, onSent }: { call: Caller; id: string; host: string; onSent: () => void }) {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [note, setNote] = useState("");
  const [sections, setSections] = useState<Section[]>([]);
  const [signoff, setSignoff] = useState(() => {
    try {
      return localStorage.getItem(SIGNOFF_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [previewErr, setPreviewErr] = useState("");
  const nextKey = useRef(1);
  const frame = useRef<HTMLIFrameElement>(null);

  const payload = useCallback(
    () => ({ id, email: email.trim(), subject: subject.trim(), note: note.trim(), signoff: signoff.trim(), sections: sections.map(({ heading, body }) => ({ heading: heading.trim(), body: body.trim() })) }),
    [id, email, subject, note, signoff, sections],
  );

  // Live preview: re-render a moment after typing stops, only while the preview is open.
  useEffect(() => {
    if (!showPreview) return;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await call<{ subject?: string; html?: string }>("/api/admin/scan/email", { ...payload(), preview: true });
      if (stale) return;
      if (r.ok && r.json.html) {
        setPreview({ subject: r.json.subject ?? "", html: r.json.html });
        setPreviewErr("");
      } else setPreviewErr(r.json.error ?? "Could not build the preview.");
    }, 400);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [showPreview, payload, call]);

  const fitFrame = useCallback(() => {
    const d = frame.current?.contentDocument;
    if (frame.current && d) frame.current.style.height = `${d.documentElement.scrollHeight}px`;
  }, []);

  // The email reflows when the preview gets narrower or wider, so fit its height again.
  useEffect(() => {
    const f = frame.current;
    if (!f || typeof ResizeObserver === "undefined") return;
    let w = f.clientWidth;
    const ro = new ResizeObserver(() => {
      if (f.clientWidth !== w) {
        w = f.clientWidth;
        fitFrame();
      }
    });
    ro.observe(f);
    return () => ro.disconnect();
  }, [preview, fitFrame]);

  const addSection = () => setSections((s) => (s.length >= MAX_SECTIONS ? s : [...s, { key: nextKey.current++, heading: "", body: "" }]));
  const editSection = (key: number, patch: Partial<Section>) => setSections((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const removeSection = (key: number) => setSections((s) => s.filter((x) => x.key !== key));
  const moveSection = (i: number, d: -1 | 1) =>
    setSections((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const c = [...s];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  // Write with AI: fills subject, note and sections from the scan. The note typed so far goes in as the admin's notes.
  const [writing, setWriting] = useState(false);
  const writeAi = async () => {
    if (busy || writing) return;
    setWriting(true);
    setMsg(null);
    const r = await call<{ subject?: string; note?: string; sections?: { heading: string; body: string }[] }>("/api/admin/scan/email", { ...payload(), write: true });
    setWriting(false);
    if (r.ok && typeof r.json.note === "string") {
      setSubject(r.json.subject ?? "");
      setNote(r.json.note);
      setSections((r.json.sections ?? []).map((x) => ({ key: nextKey.current++, heading: x.heading, body: x.body })));
      setMsg({ ok: true, text: "Draft written. Read it through and change anything before you send." });
    } else setMsg({ ok: false, text: r.json.error ?? "The AI could not write the email." });
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !email.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await call<{ sentTo?: string }>("/api/admin/scan/email", payload());
    setBusy(false);
    if (r.ok && r.json.sentTo) {
      setMsg({ ok: true, text: `Sent to ${r.json.sentTo}.` });
      try {
        localStorage.setItem(SIGNOFF_KEY, signoff.trim());
      } catch {}
      setEmail("");
      setSubject("");
      setNote("");
      setSections([]);
      onSent();
    } else setMsg({ ok: false, text: r.json.error ?? "Could not send the email." });
  };

  return (
    <div className={`adm-mail-wrap${showPreview ? " has-preview" : ""}`}>
      <form className="adm-scan-mail" onSubmit={send} aria-label={`Email the report for ${host}`}>
        <label className="adm-mail-lab" htmlFor={`adm-mail-${id}`}>To</label>
        <input id={`adm-mail-${id}`} type="email" className="fnd-search" autoComplete="off" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />

        <div className="adm-mail-ai">
          <button type="button" className="dash-btn" onClick={writeAi} disabled={busy || writing} aria-busy={writing}>{writing ? "Writing…" : "✨ Write with AI"}</button>
          <span className="ag-sub">Fills the subject, note and sections from this scan. Type notes in the note box first (a name, where you met) and the AI uses them.</span>
        </div>

        <label className="adm-mail-lab" htmlFor={`adm-subj-${id}`}>Subject <span className="ag-sub">optional</span></label>
        <input id={`adm-subj-${id}`} type="text" className="fnd-search" maxLength={120} placeholder={`Your website report for ${host}`} value={subject} onChange={(e) => setSubject(e.target.value)} disabled={busy} />

        <label className="adm-mail-lab" htmlFor={`adm-note-${id}`}>Short note <span className="ag-sub">{note.length}/500</span></label>
        <textarea id={`adm-note-${id}`} className="fnd-search" rows={3} maxLength={500} placeholder="Hi Alex, I ran a quick check on your site and spotted a few easy wins…" value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />

        {sections.map((s, i) => (
          <fieldset key={s.key} className="adm-mail-sec">
            <legend>Section {i + 1}</legend>
            <div className="adm-mail-sec-tools">
              <button type="button" className="fnd-link" onClick={() => moveSection(i, -1)} disabled={busy || i === 0} aria-label={`Move section ${i + 1} up`}>↑</button>
              <button type="button" className="fnd-link" onClick={() => moveSection(i, 1)} disabled={busy || i === sections.length - 1} aria-label={`Move section ${i + 1} down`}>↓</button>
              <button type="button" className="fnd-link adm-mail-del" onClick={() => removeSection(s.key)} disabled={busy}>Remove</button>
            </div>
            <label className="sr-only" htmlFor={`adm-sh-${id}-${s.key}`}>Section {i + 1} heading</label>
            <input id={`adm-sh-${id}-${s.key}`} type="text" className="fnd-search" maxLength={80} placeholder="Heading (optional), e.g. Quick wins I'd start with" value={s.heading} onChange={(e) => editSection(s.key, { heading: e.target.value })} disabled={busy} />
            <label className="sr-only" htmlFor={`adm-sb-${id}-${s.key}`}>Section {i + 1} text</label>
            <textarea id={`adm-sb-${id}-${s.key}`} className="fnd-search" rows={3} maxLength={1000} placeholder="Text" value={s.body} onChange={(e) => editSection(s.key, { body: e.target.value })} disabled={busy} />
          </fieldset>
        ))}
        {sections.length < MAX_SECTIONS && (
          <button type="button" className="dash-btn adm-mail-add" onClick={addSection} disabled={busy}>+ Add more text</button>
        )}

        <label className="adm-mail-lab" htmlFor={`adm-sign-${id}`}>Sign-off <span className="ag-sub">remembered</span></label>
        <textarea id={`adm-sign-${id}`} className="fnd-search" rows={2} maxLength={160} placeholder={"Sudharma\nFounder, Pagelyt"} value={signoff} onChange={(e) => setSignoff(e.target.value)} disabled={busy} />

        <div className="adm-mail-actions">
          <button type="button" className="dash-btn" onClick={() => setShowPreview((v) => !v)} aria-expanded={showPreview}>{showPreview ? "Hide preview" : "Preview email"}</button>
          <button type="submit" className="dash-btn primary" disabled={busy || writing || !email.trim()}>{busy ? "Sending…" : "Send report"}</button>
        </div>
        {msg && <p className={msg.ok ? "ag-sub" : "lm-err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
      </form>

      {showPreview && (
        <div className="adm-mail-preview" aria-label="Email preview">
          <p className="adm-mail-subj"><span className="ag-sub">Subject</span> {preview?.subject ?? "…"}</p>
          {previewErr ? <p className="lm-err" role="alert">{previewErr}</p> : !preview ? <p className="panel-note">Building preview…</p> : (
            <iframe ref={frame} title="Email preview" sandbox="allow-same-origin" srcDoc={preview.html} onLoad={fitFrame} />
          )}
        </div>
      )}
    </div>
  );
}

/** A scan still "running" long after it started: Cloudflare stopped one of its steps and nobody carried it on. */
const STUCK_MS = 5 * 60_000;
const stuck = (r: AdminInvite) => r.status === "running" && Date.now() - Date.parse(r.at) > STUCK_MS;

export function AdminScan({ call }: { call: Caller }) {
  const [url, setUrl] = useState("");
  const [job, setJob] = useState<{ host: string; label: string } | null>(null);
  const [done, setDone] = useState<{ id: string; host: string } | null>(null);
  const [err, setErr] = useState("");
  const [list, setList] = useState<{ ready: boolean; invites: AdminInvite[] } | null>(null);
  const [scores, setScores] = useState<string | null>(null);
  const [mailFor, setMailFor] = useState<{ id: string; host: string } | null>(null);

  const fetchList = useCallback(() => call<{ ready?: boolean; invites?: AdminInvite[] }>("/api/admin/websites?shared=1"), [call]);
  const apply = useCallback((r: Awaited<ReturnType<typeof fetchList>>) => {
    if (r.ok && r.json.invites) setList({ ready: !!r.json.ready, invites: r.json.invites });
    else setErr(r.json.error ?? "Could not load your shared scans.");
  }, []);

  useEffect(() => {
    let live = true;
    void fetchList().then((r) => live && apply(r));
    return () => {
      live = false;
    };
  }, [fetchList, apply]);

  useEffect(() => {
    if (!job) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [job]);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (job || !url.trim()) return;
    setErr("");
    setDone(null);
    setJob({ host: url.trim(), label: "Starting…" });
    const start = await call<{ id?: string; host?: string }>("/api/admin/scan", { url: url.trim() });
    if (!start.ok || !start.json.id) {
      setJob(null);
      return setErr(start.json.error || "Could not start the scan.");
    }
    const { id, host = url.trim() } = start.json;
    if (await drive(id, host)) setUrl("");
  };

  /** Runs the scan's remaining stages from where it stopped (a new scan, or Resume on a stuck one). */
  const drive = async (id: string, host: string, label = "Starting…") => {
    setJob({ host, label });
    const r = await stepScan(id, (label) => setJob({ host, label }));
    setJob(null);
    if ("error" in r) setErr(`The scan of ${host} stopped: ${r.error}`);
    else setDone({ id, host });
    apply(await fetchList());
    return !("error" in r);
  };

  const resume = (r: AdminInvite) => {
    if (job) return;
    setErr("");
    setDone(null);
    void drive(r.id, r.host, "Carrying on from where it stopped…");
  };

  const refresh = useCallback(async () => apply(await fetchList()), [apply, fetchList]);

  const cols: Col<AdminInvite>[] = [
    { label: "Website", text: (r) => r.host, cell: (r) => <strong>{r.host}</strong> },
    { label: "Scanned", text: (r) => r.at, cell: (r) => fmtDate(r.at) },
    { label: "Score", text: (r) => r.score, cell: (r) => (r.status === "failed" ? <span className="ag-job bad" title={r.error ?? undefined}>Failed</span> : r.status === "running" ? (stuck(r) ? <span className="ag-job bad" title="The server stopped this scan part way. Resume carries on from where it stopped.">Stopped</span> : "Running") : <Score v={r.score} />) },
    { label: "Link opened", text: (r) => r.openedAt, cell: (r) => (r.openedAt ? fmtDate(r.openedAt) : "Not yet") },
    { label: "Claimed by", text: (r) => r.claimedBy, cell: (r) => (r.claimedBy ? <span className="adm-owner">{r.claimedBy}<span className="ag-sub">{fmtDate(r.claimedAt)}</span></span> : "Nobody yet") },
    { label: "Emailed to", text: (r) => r.emailedTo, cell: (r) => (r.emailedTo ? <span className="adm-owner">{r.emailedTo}<span className="ag-sub">{fmtDate(r.emailedAt)}</span></span> : "Not yet") },
    {
      label: "Actions",
      text: () => null,
      noCsv: true,
      cell: (r) => r.status === "running" && stuck(r) ? (
        <span className="ag-act">
          <button type="button" className="fnd-link" onClick={() => resume(r)} disabled={!!job}>Resume</button>
        </span>
      ) : r.status === "done" && (
        <span className="ag-act">
          <CopyButton value={linkOf(r.id)} label="Copy link" size="sm" variant="outline" />
          <button type="button" className="fnd-link" onClick={() => setMailFor({ id: r.id, host: r.host })}>Email</button>
          <button type="button" className="fnd-link" onClick={() => setScores(r.host)}>Scores</button>
          <Link className="fnd-link" href={`/dashboard/${r.id}`} target="_blank">Report</Link>
        </span>
      ),
    },
  ];

  return (
    <>
      <section className="panel" aria-label="Scan a website to share">
        <h2>Scan a website to share</h2>
        <p className="panel-note">The link shows the scores to anyone. The first person who signs in through it gets the full report, saved to their account.</p>
        <form className="adm-scan-form" onSubmit={run}>
          <label className="sr-only" htmlFor="adm-scan-url">Website address</label>
          <input id="adm-scan-url" className="fnd-search" inputMode="url" autoComplete="off" placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!!job} />
          <button type="submit" className="dash-btn primary" disabled={!!job || !url.trim()}>{job ? "Scanning…" : "Scan"}</button>
        </form>
        {job && <p className="ag-job" role="status"><strong>{job.host}</strong>: {job.label}<span className="ag-sub">Keep this tab open. A scan takes about a minute.</span></p>}
        {err && <p className="lm-err" role="alert">{err}</p>}
        {done && (
          <div className="adm-scan-done" role="status">
            <p><strong>{done.host}</strong> is scanned. Copy the link, or email it below.</p>
            <CopyField value={linkOf(done.id)} label="Report link" />
            <SendReport call={call} id={done.id} host={done.host} onSent={() => void refresh()} />
            <p className="ag-act">
              <button type="button" className="fnd-link" onClick={() => setScores(done.host)}>See scores</button>
              <Link className="fnd-link" href={`/dashboard/${done.id}`} target="_blank">Open full report</Link>
            </p>
          </div>
        )}
      </section>

      {mailFor && (
        <section className="panel" aria-label="Email a report">
          <h2>Email the report for {mailFor.host}</h2>
          <SendReport key={mailFor.id} call={call} id={mailFor.id} host={mailFor.host} onSent={() => void refresh()} />
          <button type="button" className="fnd-link" onClick={() => setMailFor(null)}>Close</button>
        </section>
      )}

      <section className="panel" aria-label="Shared scans">
        <h2>Shared scans</h2>
        {!list ? <p className="panel-note">Loading…</p> : !list.ready ? (
          <p className="lm-note">Shared scans need migration 0014. Run <code>supabase/migrations/0014_invite_scans.sql</code> in the Supabase SQL editor, then refresh.</p>
        ) : (
          <DataTable rows={list.invites} cols={cols} rowKey={(r) => r.id} name="shared-scans" search="Filter by website or email" empty="No shared scans yet. Scan a website above." />
        )}
      </section>

      {scores && <ScoresDialog call={call} host={scores} onClose={() => setScores(null)} />}
    </>
  );
}
