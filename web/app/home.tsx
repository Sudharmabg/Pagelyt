"use client";


import Link from "next/link";
import Button from "@/components/avara/Button";
import { HomeChecks } from "./home-checks";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Arcs, Funnel } from "./art";
import { TrustRow } from "./home-extras";
import { Compare, HeroTitle, ProcessDraw, StatsBar, StickyCta, Stories, ToolGrid } from "./home-convert";
import { SiteFooter, SiteNav } from "./site-chrome";
import { GoogleSection } from "./home-google";
import { MonitorSection } from "./home-monitor";
import { WcagSection } from "./home-wcag";
import { CodeSection } from "./home-code";
import { RankSection } from "./home-rank";
import { AiAppsSection } from "./home-ai";
import { WelcomeBack } from "./welcome-back";
import { ReportBento } from "./home-motion";
import { GuidesCarousel, WorksWith, type GuideCard } from "./home-media";
import { ScanPreview, type ModScore } from "./ui";
import { LeadModal, type ScanProblem, type ScanStart } from "./lead-modal";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { sessionFresh } from "@/lib/session-age";
import { track } from "@/lib/analytics";
import { BeaconHome } from "./beacon-home";
import { useHumanCheck } from "./human-check";
import { saveGuestKey } from "./guest-key";

const BASE: ModScore[] = [
  { name: "Website health", score: 92 },
  { name: "Performance", score: 74 },
  { name: "SEO", score: 82 },
  { name: "GEO readiness", score: 68 },
  { name: "Security", score: 61 },
  { name: "Accessibility", score: 87 },
];


export default function Home({ guides = [] }: { guides?: GuideCard[] }) {
  const [urlNow, setUrl] = useState("");
  const [host, setHost] = useState("");
  const router = useRouter();
  const [modal, setModal] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [claimDomain, setClaimDomain] = useState(""); // set when the site belongs to another account
  const [askSignIn, setAskSignIn] = useState(false); // a guest who used up the free scans: offer to sign in
  const humanBox = useRef<HTMLDivElement>(null);
  const human = useHumanCheck(humanBox);

  // "Run your own free scan" from someone else's guest report (/?url=host): fill in the address.
  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("url");
    if (!u) return;
    const t = window.setTimeout(() => {
      setUrl(u.slice(0, 200));
      document.getElementById("hero-url")?.focus();
    }, 300);
    return () => window.clearTimeout(t);
  }, []);

  const overall = Math.round(BASE.reduce((a, m) => a + m.score, 0) / BASE.length);

  // Scroll reveal ([data-r]) and the .js class come from RevealHost in the root layout.

  /** `typed`: an address from elsewhere (Beacon's "Check my site" box) instead of the hero form's. */
  const openModal = async (e: React.FormEvent | null, typed?: string) => {
    e?.preventDefault();
    const url = typed ?? urlNow;
    if (typed !== undefined) setUrl(typed);
    if (!url.trim().includes(".")) {
      setError("Enter a full address such as https://example.com");
      return;
    }
    setError("");
    setClaimDomain("");
    setAskSignIn(false);
    setHost(url.trim().replace(/^https?:\/\//i, "").replace(/^www\./, "").split("/")[0]);
    // Signed-in visitors are already known to us: skip the form and scan straight away.
    const session = (await supabaseBrowser()?.auth.getSession())?.data.session;
    const token = session && sessionFresh(session.access_token) ? session.access_token : undefined; // older than 7 days: log in again
    if (token) {
      setRunning(true);
      setModal(true);
      const problem = await startScan({ lead: null, token, after: "dashboard" }, url);
      if (problem?.code === "signed_out") {
        // The saved session is no longer valid: drop it and show the login / sign-up form instead.
        await supabaseBrowser()?.auth.signOut({ scope: "local" });
        setRunning(false);
        return;
      }
      if (problem) {
        setRunning(false);
        setModal(false);
        setError(problem.error);
        if (problem.code === "not_owner") setClaimDomain(problem.domain ?? "");
      }
      return;
    }
    await guestScan(url);
  };

  /* Not signed in: scan straight away as a guest. The report opens as a glimpse that this browser can unlock by
     signing in (it keeps the key the server returns). A website another account owns is refused up front. */
  const guestScan = async (url: string) => {
    setRunning(true);
    track("guest_scan_start", { source: "home" });
    try {
      const turnstile = await human.token();
      const res = await fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: url.trim(), guest: true, turnstile }) });
      const start = (await res.json().catch(() => ({}))) as { id?: string; guestKey?: string; error?: string; code?: string; domain?: string };
      if (res.ok && start.id && start.guestKey) {
        saveGuestKey(start.id, start.guestKey);
        track("scan_started", { source: "home", signed_in: false, guest: true });
        router.push(`/dashboard/${start.id}`);
        return;
      }
      // Accounts switched off (local development without Supabase): the old form.
      if (res.status === 401 && start.code === "signin") {
        setRunning(false);
        return setModal(true);
      }
      track("guest_scan_blocked", { source: "home", reason: String(start.code ?? res.status) });
      human.reset();
      setRunning(false);
      setError(start.error || "Scan failed. Please try again.");
      if (start.code === "not_owner") setClaimDomain(start.domain ?? "");
      if (start.code === "guest_limit") setAskSignIn(true);
    } catch {
      human.reset();
      setRunning(false);
      setError("Could not reach the server. Please try again.");
    }
  };

  /* Runs the scan with the visitor's details, then opens their dashboard. A brand-new account that still has to
     enter its email code goes to its (locked) dashboard at once, and the scan carries on from there. */
  const startScan = async ({ lead, turnstile, ticket, token }: ScanStart, url = urlNow): Promise<ScanProblem | null> => {
    track("scan_url_submitted", { source: "home", signed_in: !!token, has_lead: !!lead });
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ url: url.trim(), ...(lead ? { lead } : {}), turnstile, ticket }),
      });
      const start = await res.json();
      if (!res.ok) {
        track("scan_failed", { source: "home", status: res.status, reason: String(start.code ?? "error") });
        return { error: start.error || "Scan failed.", code: start.code, domain: start.domain };
      }
      track("scan_started", { source: "home", signed_in: !!token });
      // The dashboard runs the scan and shows each area as it finishes. A signed-in visitor's scan is theirs:
      // the dashboard saves it to their account when it's done (?new=1); a cached, finished scan is saved here.
      if (token && start.done) await fetch("/api/account/claim", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ scanId: start.id }) }).catch(() => {});
      // A site they've scanned before: their last report stays up while the new scan runs behind it (?scan=).
      if (token && !start.done && start.prevId) router.push(`/dashboard/${start.prevId}?scan=${start.id}`);
      else router.push(`/dashboard/${start.id}${token && !start.done ? "?new=1" : ""}`);
      return null;
    } catch {
      return { error: "Could not reach the server. Please try again." };
    }
  };

  // Beacon's "Check my site" box runs the hero's scan flow with its address.
  const beaconScan = (u: string) => void openModal(null, u);

  const note = error || "Free to start. No complicated setup. No technical expertise required.";

  const renderForm = (id: string, cls = "url-form") => (
    <form className={cls} onSubmit={openModal} onFocus={human.ready} aria-busy={running} noValidate>
      <label className="sr-only" htmlFor={id}>
        Website URL
      </label>
      <input
        id={id}
        type="text"
        inputMode="url"
        placeholder="https://yourwebsite.com"
        value={urlNow}
        onChange={(e) => setUrl(e.target.value)}
      />
      <Button variant="slide-icon" tone="solid" size="lg" type="submit" className="url-cta" disabled={running && !modal}>
        {running && !modal ? "Starting…" : "Get free audit"}
      </Button>
    </form>
  );

  const goAnalyse = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.getElementById("hero-url")?.focus(), 450);
  };

  return (
    <main id="top">
      <SiteNav />

      {/* 1. HERO: ribbons behind, headline in front, big URL box, then the advantages */}
      <section className="hero hero-c" aria-labelledby="h1">
        <Arcs />
        <div className="container hero-stack">
          <WelcomeBack />
          <HeroTitle />
          <p className="sub" data-r style={{ ["--d" as string]: 1 }}>
            Find out why you&rsquo;re not showing up on Google or in AI answers. SEO, speed, WCAG accessibility and
            keyword analysis, with exactly what to fix first.
          </p>

          <div data-r style={{ ["--d" as string]: 2 }}>
            {renderForm("hero-url", "url-form mega")}
            <p className={`note${error ? " err" : ""}`} role="status">
              {note}
              {claimDomain && (
                <>
                  {" "}
                  <Link href={`/claim?domain=${encodeURIComponent(claimDomain)}`}>Prove you own it</Link>
                  {" · "}
                  <Link href="/login">Log in</Link>
                </>
              )}
              {askSignIn && (
                <>
                  {" "}
                  <button type="button" className="note-link" onClick={() => setModal(true)}>Sign in</button>
                </>
              )}
            </p>
            <div ref={humanBox} className="human-box" />
            <Link href="/features/google-integrations" className="hero-gchip">
              <span className="hero-gchip-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 20V10h3v10H5zm5.5 0V4h3v16h-3zM16 20v-7h3v7h-3z" /></svg></span>
              <span className="hero-pill-t"><b>Works with Google</b><span className="hero-pill-sep"> · </span><span>Search Console, GA4 &amp; Google Ads</span></span>
              <span className="hero-mon-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
            </Link>
            <a href="#monitoring" className="hero-mon">
              <span className="hero-gchip-ic hero-mon-ic" aria-hidden="true"><span className="hmon-live" /></span>
              <span className="hero-pill-t"><b>Rescanned every week, free</b><span className="hero-pill-sep"> · </span><span>email alerts if anything drops</span></span>
              <span className="hero-mon-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
            </a>
          </div>

          <div data-r style={{ ["--d" as string]: 3 }}>
            <StatsBar />
          </div>

          <div className="hero-prev2" data-r style={{ ["--d" as string]: 4 }}>
            <ScanPreview mods={BASE} overall={overall} phase="sample" host="" progress={0} stepText="" />
          </div>
        </div>
      </section>

      <LeadModal
        open={modal}
        url={urlNow.trim()}
        host={host}
        running={running}
        onClose={() => setModal(false)}
        onSubmit={startScan}
      />

      {/* 2. THREE NUMBERED STEPS */}
      <section className="sec" id="product" aria-labelledby="num-h">
        <WorksWith />
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="num-h">
              One URL becomes a clear plan.
            </h2>
            <p className="lead">
              Pagelyt is a website analysis and monitoring platform: scores for health, speed, SEO, AI search
              readiness, security and accessibility, with fixes ranked by impact, and it rescans your site every week.
            </p>
          </div>
          <ProcessDraw />
        </div>
      </section>

      {/* 2a. CONTINUOUS MONITORING: weekly rescans, free */}
      <MonitorSection />

      {/* 2b. INSIDE EVERY REPORT: small live demos */}
      <section className="sec tight" id="inside" aria-labelledby="inside-h">
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="inside-h">
              Inside every report.
            </h2>
            <p className="lead">Not a wall of numbers: a score you can follow, every page checked, and fixes you can tick off.</p>
          </div>
          <div data-r style={{ ["--d" as string]: 1 }}>
            <ReportBento />
          </div>
        </div>
      </section>

      {/* 2c. WCAG 2.2 CHECKLIST: new in every report */}
      <WcagSection onGo={goAnalyse} />
      <CodeSection onGo={goAnalyse} />

      {/* 3. THE BOTTLE PANEL */}
      <section className="sec tight" aria-label="From numbers to answers">
        <div className="container" data-r>
          <Funnel />
        </div>
      </section>

      {/* 3a. WHAT PAGELYT CHECKS: vertical tabs, one per feature */}
      <section className="sec" id="checks" aria-labelledby="checks-h">
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="checks-h">
              What Pagelyt checks.
            </h2>
            <p className="lead">Pick an area to see exactly what goes into your report.</p>
          </div>
          <div data-r style={{ ["--d" as string]: 1 }}>
            <HomeChecks />
          </div>
        </div>
      </section>

      {/* 3b. GOOGLE DATA */}
      <GoogleSection />

      {/* 3b2. GOOGLE RANKINGS */}
      <RankSection />

      {/* 3c. AI APPS (MCP) */}
      <AiAppsSection onGo={goAnalyse} />

      {/* 5. FREE TOOLS */}
      <section className="sec" id="tools" aria-labelledby="tools-h">
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="tools-h">
              Free SEO and AI search tools.
            </h2>
            <p className="lead">See what AI assistants and search engines see, then fix it in minutes. Every tool is free with a Pagelyt account.</p>
          </div>
          <ToolGrid />
        </div>
      </section>

      {/* 6. US VS THEM */}
      <section className="sec ice" id="compare" aria-labelledby="cmp-h">
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="cmp-h">
              Why owners choose Pagelyt.
            </h2>
            <p className="lead">The depth of an agency audit, the speed of a tool, and none of the jargon.</p>
          </div>
          <Compare onGo={goAnalyse} />
        </div>
      </section>

      {/* 7. TYPICAL OUTCOMES (illustrative cases, no customer names or quotes) */}
      <section className="sec" id="reviews" aria-labelledby="rv-h">
        <div className="container">
          <div className="head-center" data-r>
            <h2 className="title" id="rv-h">
              What a clear report changes.
            </h2>
            <p className="lead">Three typical problems Pagelyt finds, and what fixing them can do for your scores.</p>
          </div>
          <Stories />
        </div>
      </section>

      {/* 8. GUIDES */}
      {guides.length > 0 && (
        <section className="sec ice" id="guides" aria-labelledby="gd-h">
          <div className="container">
            <div className="head-center" data-r>
              <h2 className="title" id="gd-h">
                Learn as you fix.
              </h2>
              <p className="lead">Plain-English guides to SEO, AI search and site health, written for owners rather than developers.</p>
            </div>
            <GuidesCarousel guides={guides} />
          </div>
        </section>
      )}

      <TrustRow />
      <SiteFooter />
      <StickyCta onGo={goAnalyse} />
      <BeaconHome onScan={beaconScan} />
    </main>
  );
}
