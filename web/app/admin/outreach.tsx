"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stepScan } from "@/lib/run-scan";
import type { Contact, Run, Stage, Suppression } from "@/lib/outreach/store";
import { Score, fmtDate, type Caller } from "./kit";

/* Admin Outreach tab: an agent that finds websites worth writing to, scans them, drafts an email for each, and sends
   only the ones you approve.
   - Local businesses: a business type + city → a few Google searches → businesses at positions 8–20.
   - New launches: Show HN and Product Hunt from the last few days.
   This tab drives every step (one short request each, scans included), so keep it open while a run works. */

type Sub = "run" | "review" | "log" | "suppressions";
type Settings = { emailsOn: boolean; live: boolean; testTo: string[]; unsubOn: boolean; productHunt: boolean; serpCap: number; address: boolean };
type Draft = { to: string; subject: string; body: string };

const SIGNOFF_KEY = "pl-admin-signoff";
const SCAN_POOL = 3;
const STAGE: Record<Stage, string> = { found: "Found", contact: "Contact found", scanning: "Scanning", scanned: "Scanned", pitched: "Draft ready", sent: "Sent", skipped: "Skipped", dropped: "Dropped", failed: "Failed" };
const COUNTRIES: [string, string][] = [["in", "India"], ["us", "United States"], ["gb", "United Kingdom"], ["ae", "UAE"], ["sg", "Singapore"], ["au", "Australia"], ["ca", "Canada"]];

const runLabel = (r: Run) => (r.source === "local" ? `${r.niche} · ${r.city}` : `New launches · last ${r.days} days`);
const draftOf = (c: Contact): Draft => ({ to: c.email ?? "", subject: c.subject ?? "", body: c.body ?? "" });

export function AdminOutreach({ call }: { call: Caller }) {
  const [sub, setSub] = useState<Sub>("run");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [serpUsed, setSerpUsed] = useState(0);
  const [draftTotal, setDraftTotal] = useState(0);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState(false);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const stop = useRef(false);

  const loadRuns = useCallback(async () => {
    const r = await call<{ runs?: Run[]; settings?: Settings; serpUsed?: number; drafts?: number }>("/api/admin/outreach");
    if (!r.ok) return setErr(r.json.error ?? "Could not load outreach.");
    setRuns(r.json.runs ?? []);
    setDraftTotal(r.json.drafts ?? 0);
    setSettings(r.json.settings ?? null);
    setSerpUsed(r.json.serpUsed ?? 0);
  }, [call]);

  const openRun = useCallback(async (id: string) => {
    const r = await call<{ run?: Run; contacts?: Contact[]; serpUsed?: number }>(`/api/admin/outreach?run=${encodeURIComponent(id)}`);
    if (!r.ok || !r.json.run) return setErr(r.json.error ?? "Could not open that run.");
    setRun(r.json.run);
    setContacts(r.json.contacts ?? []);
    setSerpUsed(r.json.serpUsed ?? 0);
    return r.json.contacts ?? [];
  }, [call]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadRuns(), 0);
    return () => window.clearTimeout(t);
  }, [loadRuns]);

  useEffect(() => {
    if (!working) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [working]);

  const act = useCallback(<T,>(body: Record<string, unknown>) => call<T>("/api/admin/outreach", body), [call]);
  const label = (id: string, text: string) => setLabels((m) => ({ ...m, [id]: text }));

  /** One prospect from wherever it stopped to a ready draft. */
  const advance = useCallback(async (c: Contact) => {
    let stage = c.stage;
    let scanId = c.scan_id;
    if (stage === "found") {
      label(c.id, "Looking for a contact address…");
      const r = await act<{ stage?: Stage }>({ action: "contact", id: c.id });
      if (!r.ok) return label(c.id, r.json.error ?? "Contact step failed");
      stage = r.json.stage ?? "contact";
      if (stage === "dropped") return label(c.id, "On the do-not-contact list");
      setContacts((list) => list.map((x) => (x.id === c.id ? { ...x, stage, email: (r.json as { email?: string | null }).email ?? x.email } : x)));
    }
    if (stop.current) return;
    if (stage === "contact" || stage === "scanning") {
      if (!scanId) {
        label(c.id, "Starting scan…");
        const s = await call<{ id?: string }>("/api/admin/scan", { url: c.url });
        if (!s.ok || !s.json.id) {
          await act({ action: "fail", id: c.id, note: s.json.error ?? "Could not start the scan" });
          return label(c.id, s.json.error ?? "Could not start the scan");
        }
        scanId = s.json.id;
        await act({ action: "scanning", id: c.id, scanId });
      }
      const done = await stepScan(scanId, (l) => label(c.id, l));
      if ("error" in done) {
        await act({ action: "fail", id: c.id, note: done.error });
        return label(c.id, done.error);
      }
      const r = await act({ action: "scanned", id: c.id, scanId });
      if (!r.ok) return label(c.id, r.json.error ?? "Scan result missing");
      stage = "scanned";
    }
    if (stop.current) return;
    if (stage === "scanned") {
      label(c.id, "Writing the email…");
      const r = await act({ action: "pitch", id: c.id });
      label(c.id, r.ok ? "Draft ready" : r.json.error ?? "Could not write the email");
    }
  }, [act, call]);

  /** Runs (or carries on) a run: finds prospects if it has none yet, then moves every open prospect forward. */
  const drive = useCallback(async (r: Run) => {
    setWorking(true);
    setErr("");
    stop.current = false;
    try {
      let list = (await openRun(r.id)) ?? [];
      if (r.source === "local" && !list.length) {
        for (const [i, keyword] of r.keywords.entries()) {
          if (stop.current) return;
          setStatus(`Checking Google for “${keyword}” (${i + 1} of ${r.keywords.length})…`);
          const s = await act<{ serpUsed?: number }>({ action: "search", runId: r.id, keyword });
          if (!s.ok) return setErr(s.json.error ?? "Search failed.");
          setSerpUsed(s.json.serpUsed ?? 0);
        }
        setStatus("Keeping real businesses near page one…");
        const f = await act<{ nearPageOne?: number; kept?: number }>({ action: "filter", runId: r.id });
        if (!f.ok) return setErr(f.json.error ?? "Filtering failed.");
        if (!f.json.kept) return setStatus(`No businesses left after filtering (${f.json.nearPageOne ?? 0} near page one). Try another business type or city.`);
        list = (await openRun(r.id)) ?? [];
      }
      const open = list.filter((c) => ["found", "contact", "scanning", "scanned"].includes(c.stage));
      setStatus(open.length ? `Working on ${open.length} website${open.length === 1 ? "" : "s"}, ${SCAN_POOL} at a time. Keep this tab open.` : "Nothing left to do in this run.");
      let next = 0;
      const worker = async () => {
        while (!stop.current && next < open.length) {
          const c = open[next++];
          await advance(c);
          await openRun(r.id);
        }
      };
      await Promise.all(Array.from({ length: SCAN_POOL }, worker));
      if (!stop.current && open.length) {
        const after = (await openRun(r.id)) ?? [];
        const drafts = after.filter((c) => c.stage === "pitched").length;
        const failed = after.filter((c) => c.stage === "failed").length;
        const noDraft = after.filter((c) => c.stage === "scanned").length;
        setStatus(`Done. ${drafts ? `${drafts} draft${drafts === 1 ? " is" : "s are"} waiting in Review.` : "No drafts this time."}${failed ? ` ${failed} failed (use Retry).` : ""}${noDraft ? ` ${noDraft} scanned but the email could not be written (see the row; Continue run tries again).` : ""}`);
      }
    } finally {
      setWorking(false);
      await openRun(r.id);
      void loadRuns();
    }
  }, [act, advance, loadRuns, openRun]);

  // Drafts waiting across every run (the Review list), not just the open one.
  const pending = draftTotal;

  return (
    <div className="or">
      <ul className="ag-stats" aria-label="Outreach summary">
        <li><b>{pending}</b><span>Drafts to review</span></li>
        <li><b>{contacts.filter((c) => c.stage === "sent").length}</b><span>Sent this run</span></li>
        <li className={settings && serpUsed >= settings.serpCap ? "bad" : undefined}><b>{serpUsed}<small>/{settings?.serpCap ?? 100}</small></b><span>Searches this month</span></li>
      </ul>

      <SettingsNote s={settings} />

      <div className="adm-tabs adm-subtabs" role="tablist" aria-label="Outreach sections">
        {(["run", "review", "log", "suppressions"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={sub === k} className={sub === k ? "on" : undefined} onClick={() => setSub(k)}>
            {k === "run" ? "Run" : k === "review" ? <>Review {pending ? <small>{pending}</small> : null}</> : k === "log" ? "Log" : "Suppressions"}
          </button>
        ))}
      </div>

      {err && <p className="lm-err" role="alert">{err}</p>}

      {sub === "run" && (
        <>
          <StartForm
            disabled={working}
            productHunt={!!settings?.productHunt}
            onStart={async (body) => {
              setErr("");
              setStatus(body.source === "local" ? "Choosing searches…" : "Finding new launches…");
              const r = await act<{ run?: Run }>({ action: "start", ...body });
              if (!r.ok || !r.json.run) {
                setStatus("");
                return setErr(r.json.error ?? "Could not start the run.");
              }
              void drive(r.json.run);
            }}
          />
          {!run && status && <p className="panel-note" role="status" aria-live="polite">{status}</p>}
          {run && (
            <section className="panel" aria-label="Current run">
              <div className="acct-head">
                <div>
                  <h2>{runLabel(run)}</h2>
                  <p className="ag-sub">{fmtDate(run.created_at)}{run.keywords.length ? ` · Searches: ${run.keywords.join(", ")}` : ""}</p>
                </div>
                <div className="brand-act">
                  {working ? (
                    <button type="button" className="dash-btn" onClick={() => { stop.current = true; setStatus("Stopping after the current steps…"); }}>Stop</button>
                  ) : (
                    <button type="button" className="dash-btn primary" onClick={() => void drive(run)}>Continue run</button>
                  )}
                </div>
              </div>
              <p className="panel-note" role="status" aria-live="polite">{status}</p>
              {contacts.length === 0 ? (
                <p className="panel-note">No websites yet.</p>
              ) : (
                <div className="crawl-wrap">
                  <table className="crawl ag-table adm-cards">
                    <thead><tr><th>Website</th><th>Why</th><th>Score</th><th>Lead</th><th>Status</th></tr></thead>
                    <tbody>
                      {contacts.map((c) => (
                        <tr key={c.id}>
                          <td><strong>{c.name || c.domain}</strong><a className="ag-sub" href={c.url} target="_blank" rel="noopener noreferrer">{c.domain}</a></td>
                          <td data-label="Why">{c.ranks.length ? c.ranks.map((x) => `#${x.pos} “${x.keyword}”`).join(", ") : c.source_ref ? <a className="fnd-link" href={c.source_ref} target="_blank" rel="noopener noreferrer">{c.source_ref.includes("ycombinator") ? "Show HN" : "Product Hunt"}</a> : "–"}</td>
                          <td data-label="Score"><Score v={c.site_score} /></td>
                          <td data-label="Lead">{c.lead_score ?? "–"}</td>
                          <td data-label="Status">
                            <span className={`or-stage s-${c.stage}`}>{STAGE[c.stage]}</span>
                            {(() => {
                              // A working label only means something while the row is still moving; a finished row shows its note.
                              const live = working && labels[c.id] && ["found", "contact", "scanning", "scanned"].includes(c.stage) ? labels[c.id] : null;
                              return live || c.note ? <span className="ag-sub">{live ?? c.note}</span> : null;
                            })()}
                            {c.stage === "failed" && !working && <button type="button" className="fnd-link" onClick={async () => { const r = await act({ action: "retry", id: c.id }); if (r.ok) void drive(run); else setErr(r.json.error ?? "Could not retry."); }}>Retry</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {runs.length > 0 && (
            <section className="panel" aria-label="Past runs">
              <h2>Runs</h2>
              <ul className="or-runs">
                {runs.map((r) => (
                  <li key={r.id}>
                    <button type="button" className={`fnd-link${run?.id === r.id ? " on" : ""}`} disabled={working} onClick={() => { setStatus(""); void openRun(r.id); }}>{runLabel(r)}</button>
                    <span className="ag-sub">{fmtDate(r.created_at)}{r.status === "empty" ? " · nothing found" : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {sub === "review" && <Review call={call} settings={settings} changed={() => { void loadRuns(); if (run) void openRun(run.id); }} />}
      {sub === "log" && <Log call={call} />}
      {sub === "suppressions" && <Suppressions call={call} />}
    </div>
  );
}

function SettingsNote({ s }: { s: Settings | null }) {
  if (!s) return null;
  const notes: string[] = [];
  if (!s.emailsOn) notes.push("Emails are off (EMAILS_ON and RESEND_API_KEY), so nothing can be sent.");
  if (!s.unsubOn) notes.push("Set OUTREACH_UNSUB_SECRET (16+ characters) before sending: every email needs a working unsubscribe link.");
  if (!s.address) notes.push("Set OUTREACH_ADDRESS to your postal address; it goes in every email's small print.");
  if (!s.live) notes.push(s.testTo.length ? `Test mode: emails only go to ${s.testTo.join(", ")}.` : "Test mode: set OUTREACH_TEST_TO to the addresses you test with. Real prospects need OUTREACH_LIVE=1.");
  if (!s.productHunt) notes.push("Product Hunt is off (no PRODUCTHUNT_TOKEN); new launches come from Show HN only.");
  return notes.length ? <ul className="or-notes" aria-label="Setup notes">{notes.map((n) => <li key={n}>{n}</li>)}</ul> : null;
}

function StartForm({ disabled, productHunt, onStart }: { disabled: boolean; productHunt: boolean; onStart: (b: Record<string, unknown>) => Promise<void> }) {
  const [source, setSource] = useState<"local" | "launches">("local");
  const [niche, setNiche] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("in");
  const [days, setDays] = useState(7);
  const [max, setMax] = useState(15);
  const [busy, setBusy] = useState(false);
  const off = disabled || busy;
  return (
    <section className="panel" aria-label="Start a run">
      <h2>Find websites to write to</h2>
      <form
        className="or-start"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onStart(source === "local" ? { source, niche, city, country, max } : { source, days, max });
          setBusy(false);
        }}
      >
        <div className="adm-view" role="radiogroup" aria-label="Where to look">
          {(["local", "launches"] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={source === s} className={`dash-btn${source === s ? " primary" : ""}`} onClick={() => setSource(s)} disabled={off}>
              {s === "local" ? "Local businesses" : "New launches"}
            </button>
          ))}
        </div>
        {source === "local" ? (
          <div className="or-fields">
            <label><span className="adm-mail-lab">Business type</span><input className="fnd-search" required minLength={3} maxLength={80} placeholder="dental clinic" value={niche} onChange={(e) => setNiche(e.target.value)} disabled={off} /></label>
            <label><span className="adm-mail-lab">City</span><input className="fnd-search" required minLength={2} maxLength={60} placeholder="Bengaluru" value={city} onChange={(e) => setCity(e.target.value)} disabled={off} /></label>
            <label><span className="adm-mail-lab">Country</span><select className="fnd-search" value={country} onChange={(e) => setCountry(e.target.value)} disabled={off}>{COUNTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label><span className="adm-mail-lab">Up to</span><input className="fnd-search" type="number" min={1} max={15} value={max} onChange={(e) => setMax(Number(e.target.value))} disabled={off} /></label>
          </div>
        ) : (
          <div className="or-fields">
            <label><span className="adm-mail-lab">Launched in the last</span><select className="fnd-search" value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={off}>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>
            <label><span className="adm-mail-lab">Up to</span><input className="fnd-search" type="number" min={1} max={15} value={max} onChange={(e) => setMax(Number(e.target.value))} disabled={off} /></label>
            <p className="ag-sub or-src">From Show HN{productHunt ? " and Product Hunt" : ""}. Uses no Google searches.</p>
          </div>
        )}
        <p className="ag-sub">{source === "local" ? "About 6 searches × 2 pages from the outreach allowance (searches in the 7-day cache are free). Websites emailed in the last 90 days and the do-not-contact list are left out." : "Websites emailed in the last 90 days and the do-not-contact list are left out."}</p>
        <div><button type="submit" className="dash-btn primary" disabled={off}>{busy ? "Starting…" : "Start run"}</button></div>
      </form>
    </section>
  );
}

/** Every draft waiting for review, from all runs, best lead first. */
function Review({ call, settings, changed }: { call: Caller; settings: Settings | null; changed: () => void }) {
  const [signoff, setSignoff] = useState(() => {
    try {
      return localStorage.getItem(SIGNOFF_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [list, setList] = useState<{ drafts: Contact[]; runs: Record<string, Run> } | null>(null);
  const [loadErr, setLoadErr] = useState("");

  const load = useCallback(async () => {
    const r = await call<{ drafts?: Contact[]; runs?: Run[] }>("/api/admin/outreach?view=drafts");
    if (!r.ok) return setLoadErr(r.json.error ?? "Could not load the drafts.");
    setLoadErr("");
    setList({ drafts: r.json.drafts ?? [], runs: Object.fromEntries((r.json.runs ?? []).map((x) => [x.id, x])) });
  }, [call]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  if (loadErr) return <p className="lm-err" role="alert">{loadErr}</p>;
  if (!list) return <p className="panel-note">Loading drafts…</p>;
  const ready = [...list.drafts].sort((a, b) => (b.lead_score ?? 0) - (a.lead_score ?? 0));
  const d = (c: Contact) => drafts[c.id] ?? draftOf(c);
  const edit = (c: Contact, p: Partial<Draft>) => setDrafts((m) => ({ ...m, [c.id]: { ...d(c), ...p } }));
  const say = (id: string, ok: boolean, text: string) => setMsgs((m) => ({ ...m, [id]: { ok, text } }));

  const doAct = async (c: Contact, action: "save" | "skip" | "send") => {
    const x = d(c);
    setBusy(c.id);
    const r = await call<{ sentTo?: string }>("/api/admin/outreach", { action, id: c.id, to: x.to, email: x.to, subject: x.subject, body: x.body, signoff });
    setBusy(null);
    if (!r.ok) return say(c.id, false, r.json.error ?? "That didn't work.");
    say(c.id, true, action === "send" ? `Sent to ${r.json.sentTo}.` : action === "skip" ? "Skipped." : "Saved.");
    if (action !== "save") {
      // Leave the card up with its message for a moment, then take it off the list.
      window.setTimeout(() => { void load(); changed(); }, 1500);
    }
  };

  return (
    <>
      <section className="panel" aria-label="Sign-off">
        <label className="adm-mail-lab" htmlFor="or-sign">Sign-off for every email <span className="ag-sub">remembered</span></label>
        <textarea
          id="or-sign" className="fnd-search or-sign" rows={2} maxLength={160} placeholder={"Sudharma\nFounder, Pagelyt"} value={signoff}
          onChange={(e) => { setSignoff(e.target.value); try { localStorage.setItem(SIGNOFF_KEY, e.target.value); } catch { /* private mode */ } }}
        />
        {settings && !settings.live && <p className="ag-sub">Test mode: only {settings.testTo.length ? settings.testTo.join(", ") : "addresses in OUTREACH_TEST_TO"} can be emailed. Put one of them in “To” to try it.</p>}
      </section>

      {ready.length === 0 ? (
        <p className="panel-note">No drafts waiting. Start a run in the Run tab; its drafts show up here.</p>
      ) : (
        <ul className="or-cards">
          {ready.map((c) => {
            const x = d(c);
            const m = msgs[c.id];
            const off = busy === c.id;
            return (
              <li key={c.id} className="panel or-card">
                <div className="or-card-head">
                  <div>
                    <h3>{c.name || c.domain}</h3>
                    <a className="ag-sub" href={c.url} target="_blank" rel="noopener noreferrer">{c.domain}</a>
                  </div>
                  <div className="or-badges">
                    {list.runs[c.run_id] && <span className="or-chip" title="The run that found it">{runLabel(list.runs[c.run_id])}</span>}
                    <span className="or-chip">{c.kind === "agency" ? "Agency" : c.kind === "saas" ? "New launch" : "Business"}</span>
                    <span className="or-chip" title="Lead score from 1 to 10">Lead {c.lead_score ?? "–"}/10</span>
                    <span className="or-chip">Site <Score v={c.site_score} /></span>
                  </div>
                </div>
                {c.ranks.length > 0 && <p className="or-ranks">{c.ranks.map((r) => <span key={r.keyword} className="or-chip">#{r.pos} “{r.keyword}”</span>)}</p>}
                {c.note && <p className="ag-sub or-why">Why: {c.note}</p>}
                <div className="adm-scan-mail">
                  <label className="adm-mail-lab" htmlFor={`or-to-${c.id}`}>To {!c.email && <span className="ag-sub">no address found on the site</span>}</label>
                  <input id={`or-to-${c.id}`} type="email" className="fnd-search" placeholder="name@company.com" value={x.to} onChange={(e) => edit(c, { to: e.target.value })} disabled={off} />
                  <label className="adm-mail-lab" htmlFor={`or-subj-${c.id}`}>Subject</label>
                  <input id={`or-subj-${c.id}`} type="text" className="fnd-search" maxLength={120} value={x.subject} onChange={(e) => edit(c, { subject: e.target.value })} disabled={off} />
                  <label className="adm-mail-lab" htmlFor={`or-body-${c.id}`}>Message <span className="ag-sub">{x.body.length}/1500 · shown above the scores and the report button</span></label>
                  <textarea id={`or-body-${c.id}`} className="fnd-search" rows={8} maxLength={1500} value={x.body} onChange={(e) => edit(c, { body: e.target.value })} disabled={off} />
                  <div className="adm-mail-actions">
                    {c.scan_id && <a className="dash-btn" href={`/dashboard/${c.scan_id}`} target="_blank" rel="noopener noreferrer">Open report</a>}
                    <button type="button" className="dash-btn" onClick={() => void doAct(c, "save")} disabled={off}>Save</button>
                    <button type="button" className="dash-btn" onClick={() => void doAct(c, "skip")} disabled={off}>Skip</button>
                    <button type="button" className="dash-btn primary" onClick={() => void doAct(c, "send")} disabled={off || !x.to.trim()}>{off ? "Working…" : "Approve & send"}</button>
                  </div>
                  {m && <p className={m.ok ? "ag-sub" : "lm-err"} role={m.ok ? "status" : "alert"}>{m.text}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Log({ call }: { call: Caller }) {
  const [rows, setRows] = useState<Contact[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    void call<{ log?: Contact[] }>("/api/admin/outreach?view=log").then((r) => {
      if (!live) return;
      if (r.ok) setRows(r.json.log ?? []);
      else setErr(r.json.error ?? "Could not load the log.");
    });
    return () => { live = false; };
  }, [call]);
  if (err) return <p className="lm-err" role="alert">{err}</p>;
  if (!rows) return <p className="panel-note">Loading…</p>;
  if (!rows.length) return <p className="panel-note">No outreach emails sent yet.</p>;
  return (
    <section className="panel" aria-label="Sent emails">
      <div className="crawl-wrap">
        <table className="crawl ag-table adm-cards">
          <thead><tr><th>Website</th><th>Sent to</th><th>Subject</th><th>When</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name || c.domain}</strong><span className="ag-sub">{c.domain}</span></td>
                <td data-label="Sent to" className="adm-owner">{c.sent_to}</td>
                <td data-label="Subject">{c.subject}</td>
                <td data-label="When">{fmtDate(c.sent_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Suppressions({ call }: { call: Caller }) {
  const [rows, setRows] = useState<Suppression[] | null>(null);
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void call<{ suppressions?: Suppression[] }>("/api/admin/outreach?view=suppressions").then((r) => {
      if (!live) return;
      if (r.ok) setRows(r.json.suppressions ?? []);
      else setErr(r.json.error ?? "Could not load the list.");
    });
    return () => { live = false; };
  }, [call]);
  const change = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr("");
    const r = await call<{ suppressions?: Suppression[] }>("/api/admin/outreach", body);
    setBusy(false);
    if (!r.ok) return setErr(r.json.error ?? "That didn't work.");
    setRows(r.json.suppressions ?? []);
    setValue("");
  };
  return (
    <section className="panel" aria-label="Do-not-contact list">
      <h2>Do not contact</h2>
      <p className="panel-note">Addresses and domains here are never found or emailed again. Unsubscribes are added automatically.</p>
      <form className="or-sup-add" onSubmit={(e) => { e.preventDefault(); void change({ action: "suppress", value, reason: "manual" }); }}>
        <label className="sr-only" htmlFor="or-sup">Email address or domain</label>
        <input id="or-sup" className="fnd-search" placeholder="name@company.com or company.com" value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} />
        <button type="submit" className="dash-btn primary" disabled={busy || !value.trim()}>Add</button>
      </form>
      {err && <p className="lm-err" role="alert">{err}</p>}
      {!rows ? <p className="panel-note">Loading…</p> : !rows.length ? <p className="panel-note">Nobody on the list yet.</p> : (
        <div className="crawl-wrap">
          <table className="crawl ag-table adm-cards">
            <thead><tr><th>Address or domain</th><th>Why</th><th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.value}>
                  <td><strong>{s.value}</strong></td>
                  <td data-label="Why">{s.reason === "unsubscribed" ? "Unsubscribed" : s.reason === "bounced" ? "Bounced" : "Added by hand"}</td>
                  <td data-label="Added">{fmtDate(s.created_at)}</td>
                  <td className="ag-act adm-c-act"><button type="button" className="fnd-link" disabled={busy} onClick={() => void change({ action: "unsuppress", value: s.value })}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
