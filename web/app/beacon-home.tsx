"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { markBeaconSeen, readStored, useBeaconSeen } from "./beacon-seen";
import { BEACON_HOME_KEY, beaconHomeFresh, useConsentAnswered } from "./popup-gate";
import { BeaconIcon } from "./beacon-icon";
import { FAQS } from "./content";
import { track } from "@/lib/analytics";

/* Beacon on the homepage: a guided helper for visitors who aren't signed in. No AI and no server calls: quick
   questions with answers taken from the site's own FAQ (content.ts), each linking to the page that says more, and a
   "Check my site" box that hands the address to the hero's scan flow (`onScan`). The button pulses with a short
   preview until the visitor opens Beacon or dismisses the preview; either is remembered for 7 days. The preview waits
   until the cookie bar has been answered, so the two never pop up together (popup-gate.ts). It never opens by itself.
   The small X on the button shrinks it to just the round Beacon icon for 7 days (`beacon-home-mini`); the icon
   still opens Beacon. The signed-in AI version of Beacon lives in the dashboard (dashboard/assistant.tsx). */

const faq = (q: string) => FAQS.find(([x]) => x === q)?.[1] ?? "";

type QA = { q: string; a: string; link: [string, string] };
const QUICK = ([
  { q: "What does Pagelyt check?", a: faq("What does the analysis check?"), link: ["/features", "See every feature"] },
  { q: "Is it really free?", a: faq("Is the website analysis free?"), link: ["/faq", "Read the FAQ"] },
  { q: "How does a scan work?", a: faq("How does website analysis work?"), link: ["/how-it-works", "How it works"] },
  { q: "Can I use it from ChatGPT or Claude?", a: faq("Can I use Pagelyt from Claude or ChatGPT?"), link: ["/features/ai-apps", "AI apps"] },
  { q: "Can I talk to a person?", a: faq("Do consultations cost extra?"), link: ["/consultation", "Book a consultation"] },
] as QA[]).filter((x) => x.a);

type Line = { who: "me" | "beacon"; text: string; link?: [string, string] };

const MINI_KEY = "beacon-home-mini";
const isMini = () => Date.now() - (Number(readStored(MINI_KEY)) || 0) < 7 * 86_400_000;

export function BeaconHome({ onScan }: { onScan: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  // Pulse + preview until opened or dismissed, then quiet for 7 days.
  const due = useBeaconSeen(beaconHomeFresh, false);
  const mini = useBeaconSeen(isMini, false);
  const fresh = useConsentAnswered() && due && !mini;
  const [lines, setLines] = useState<Line[]>([]);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLButtonElement>(null);

  const markSeen = () => markBeaconSeen(BEACON_HOME_KEY, String(Date.now()));

  useEffect(() => {
    const el = log.current;
    if (el && lines.length) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [lines]);

  const toggle = (from: "fab" | "chip") => {
    if (!open) track("beacon_open", { where: "home", from, had_tip: fresh });
    markSeen();
    setOpen((o) => !o);
  };
  const close = () => {
    setOpen(false);
    fab.current?.focus();
  };
  const ask = (x: QA) => {
    track("beacon_quick_question", { where: "home", question: x.q });
    setLines((l) => [...l, { who: "me", text: x.q }, { who: "beacon", text: x.a, link: x.link }]);
  };
  const scan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim().includes(".")) return setErr("Enter a full address such as example.com");
    setErr("");
    track("beacon_scan", { where: "home" });
    setOpen(false);
    onScan(url.trim());
  };

  const asked = new Set(lines.filter((l) => l.who === "me").map((l) => l.text));
  const left = QUICK.filter((x) => !asked.has(x.q));

  return (
    <>
      {open && (
        <div
          className="bhome-pop"
          role="dialog"
          aria-label="Beacon, Pagelyt's helper"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <header className="bhome-head">
            <span className="bhome-badge" aria-hidden="true"><BeaconIcon size={20} /></span>
            <div className="bhome-title">
              <b>Beacon</b>
              <span>Pagelyt&rsquo;s helper</span>
            </div>
            <button type="button" className="bhome-x" onClick={close} aria-label="Close Beacon" autoFocus>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </button>
          </header>
          <div className="bhome-log" ref={log} aria-live="polite">
            <div className="bhome-row beacon">
              <span className="bhome-av" aria-hidden="true"><BeaconIcon size={14} /></span>
              <p className="bhome-msg">Hi, I&rsquo;m Beacon. I can answer quick questions about Pagelyt, or check your website for free right now.</p>
            </div>
            {lines.map((l, i) => (
              <div key={i} className={`bhome-row ${l.who}`}>
                {l.who === "beacon" && <span className="bhome-av" aria-hidden="true"><BeaconIcon size={14} /></span>}
                <div className="bhome-msg">
                  <p>{l.text}</p>
                  {l.link && (
                    <Link href={l.link[0]} className="bhome-link" onClick={() => track("beacon_link", { where: "home", href: l.link![0] })}>
                      {l.link[1]} <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {left.length > 0 && (
              <div className="bhome-quick" aria-label="Quick questions">
                {left.map((x) => (
                  <button key={x.q} type="button" className="bhome-chip" onClick={() => ask(x)}>{x.q}</button>
                ))}
              </div>
            )}
          </div>
          <form className="bhome-form" onSubmit={scan} noValidate>
            <label htmlFor="bhome-url">Check my site, free</label>
            <div className="bhome-field">
              <input id="bhome-url" type="text" inputMode="url" placeholder="yourwebsite.com" value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={!!err} aria-describedby={err ? "bhome-err" : undefined} />
              <button type="submit">Scan</button>
            </div>
            {err && <p id="bhome-err" className="bhome-err" role="alert">{err}</p>}
          </form>
        </div>
      )}
      {!open && fresh && (
        <div className="beacon-chip bhome-chip-wrap">
          <button type="button" className="beacon-chip-t" onClick={() => toggle("chip")}>
            <b>Beacon</b>
            <span>Need a hand? Ask me anything about Pagelyt.</span>
          </button>
          <button type="button" className="beacon-chip-x" aria-label="Dismiss" onClick={() => { track("beacon_tip_dismiss", { where: "home" }); markSeen(); }}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
      {/* Shown once the preview bubble is gone, so only one close button is on screen at a time. */}
      {!open && !mini && !fresh && (
        <button
          type="button"
          className="bhome-fab-x"
          aria-label="Shrink Ask Beacon to an icon"
          onClick={() => {
            track("beacon_minimise", { where: "home" });
            markBeaconSeen(MINI_KEY, String(Date.now()));
            markSeen();
          }}
        >
          <span aria-hidden="true"><svg viewBox="0 0 16 16" width="10" height="10"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></span>
        </button>
      )}
      <button ref={fab} type="button" className={`asst-fab bhome-fab${open ? " open" : ""}${mini && !open ? " mini" : ""}${fresh && !open ? " beacon-pulse" : ""}`} onClick={() => toggle("fab")} aria-expanded={open} aria-label={open ? "Close Beacon" : "Ask Beacon, Pagelyt's helper"}>
        {open ? <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg> : <BeaconIcon size={20} />}
        <span>{open ? "Close" : "Ask Beacon"}</span>
      </button>
    </>
  );
}
