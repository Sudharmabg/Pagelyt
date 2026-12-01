import Link from "next/link";

/* Homepage "AI apps (MCP)" section: a sample chat in which someone asks their AI app about their site, the app
   calls Pagelyt's get_findings tool and answers from the report. It sits next to three short points and plays once
   when scrolled into view (the wrapper's data-r adds .in); still for reduced motion. Sample data, not a real
   site. `AiChatCard` is also the illustration on /features/ai-apps (features/feature-card.tsx MOCKS), where it
   shows fully drawn. On phones the card sits above the copy. */

const APPS = ["Claude", "ChatGPT", "Cursor", "VS Code", "Claude Code"];
const FIXES: { area: string; score: number; why: string }[] = [
  { area: "Performance", score: 64, why: "a 2.4 MB hero image" },
  { area: "Security", score: 71, why: "the HSTS header is missing" },
];

export function AiChatCard() {
  return (
    <figure className="hai-viz" aria-label="Example chat: someone asks their AI app what is hurting their site's score. The app uses Pagelyt's findings and answers that the score is 82, with Performance at 64 because of a large hero image and Security at 71 because the HSTS header is missing.">
      <div className="hai-head" aria-hidden="true">
        <span className="hai-title">AI chat</span>
        <span className="hai-live"><span className="hai-dot" /> Pagelyt connected</span>
      </div>
      <div className="hai-chat" aria-hidden="true">
        <p className="hai-msg hai-me">What&apos;s hurting yourwebsite.com&apos;s score?</p>
        <p className="hai-tool">
          <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
          Used Pagelyt <code>get_findings</code>
        </p>
        <div className="hai-slot">
          <span className="hai-typing"><i /><i /><i /></span>
          <div className="hai-msg hai-bot">
            <p>Your score is <b>82</b>. Two things pull it down most:</p>
            <ul>
              {FIXES.map((f, i) => (
                <li key={f.area} style={{ ["--i" as string]: i }}>
                  <span className="hai-score">{f.score}</span>
                  <span><b>{f.area}</b>: {f.why}</span>
                </li>
              ))}
            </ul>
            <p>Fix those and I can start a rescan to check.</p>
          </div>
        </div>
      </div>
      <ul className="hai-apps" aria-label="Works with">
        {APPS.map((a) => <li key={a}>{a}</li>)}
      </ul>
      <figcaption className="hai-cap">Sample chat. Your AI app only sees the sites in your Pagelyt account.</figcaption>
    </figure>
  );
}

const POINTS: { t: string; s: string; d: string }[] = [
  { t: "One click in Claude and ChatGPT", s: "Add Pagelyt as a connector and approve it on Pagelyt. Cursor, VS Code and Claude Code use an API key.", d: "M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5" },
  { t: "Your reports, in plain chat", s: "Ask about scores, issues, fix steps and Google insights for any site in your account.", d: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" },
  { t: "Rescans on request, nothing else", s: "Your AI app can start a scan within your usual limits. It can't change settings or delete anything.", d: "M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" },
];

export function AiAppsSection({ onGo }: { onGo: () => void }) {
  return (
    <section className="sec hai-sec" id="ai-apps" aria-labelledby="hai-h">
      <div className="container">
        <div className="hai-wrap" data-r>
          <div className="hai-copy">
            <p className="hcs-eyebrow"><span className="hcs-new">New</span>AI apps (MCP)</p>
            <h2 className="title" id="hai-h">Ask Claude or ChatGPT about your site.</h2>
            <p className="lead">
              Connect Pagelyt to the AI app you already use. Ask what&apos;s hurting your score, what to fix first, or to rescan
              after a change, and get answers from your real reports. On every plan.
            </p>
            <ul className="hcs-points">
              {POINTS.map((p, i) => (
                <li key={p.t} style={{ ["--i" as string]: i }}>
                  <span className="hcs-pi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.d} /></svg></span>
                  <span><b>{p.t}</b><small>{p.s}</small></span>
                </li>
              ))}
            </ul>
            <div className="hcs-act">
              <button type="button" className="btn" onClick={onGo}>Check my site <span aria-hidden="true">→</span></button>
              <Link href="/features/ai-apps" className="hcs-more">See how it works <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <AiChatCard />
        </div>
      </div>
    </section>
  );
}
