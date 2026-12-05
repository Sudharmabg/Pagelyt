import type { Metadata } from "next";
import Link from "next/link";
import { FOUNDER, ORG_ID, PRICING_ON, SITE_URL } from "../site-config";
import { JsonLd, crumbLd, founderLd, orgRef } from "../json-ld";
import { CtaBand } from "../page-shell";
import { Arcs } from "../art";
import { SiteFooter, SiteNav } from "../site-chrome";
import { AREA_COUNT, TOOL_COUNT } from "../counts";
import { CountUp, Timeline } from "./about-motion";
import "./about.css";

export const metadata: Metadata = {
  title: "About Pagelyt: Website Intelligence in Plain English",
  description:
    "Pagelyt turns a single URL into a scored website report with clear, prioritised fixes. Meet the founder, see what we believe and how we work.",
  alternates: { canonical: "/about" },
};

const H1 = "We help every website tell its story.";

const ICONS = {
  answer: (
    <path d="M4 5h16v10H9l-5 4V5Zm5 5h6M9 7.5h4" />
  ),
  clear: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M8.5 12.5l2.3 2.3 4.7-5" />
    </>
  ),
  honest: (
    <>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
      <path d="M12 9v4M12 16h.01" />
    </>
  ),
  owner: (
    <>
      <path d="M3 10l9-6 9 6v10H3V10Z" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  agency: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 5.5 2 6 5" />
    </>
  ),
  dev: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />,
};

function Icon({ k }: { k: keyof typeof ICONS }) {
  return (
    <span className="ab-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[k]}
      </svg>
    </span>
  );
}

const BELIEFS: [keyof typeof ICONS, string, string][] = [
  ["answer", "Answers, not just numbers", "A score only helps if it tells you what to do next. Every finding comes with a plain-English fix, ranked by impact."],
  ["clear", "Clear for everyone", "You should not need a technical background to understand your website. We explain issues the way a good colleague would."],
  ["honest", "Honest about limits", "We show what we measured and how. Where a check needs your access or a third-party tool, we say so."],
];

const STATS: { n: number; suffix?: string; label: string }[] = [
  { n: AREA_COUNT, label: "areas checked in every scan" },
  { n: TOOL_COUNT, label: "free website tools" },
  { n: 6, suffix: "+", label: "years building production software" },
  { n: 1, label: "founder who reads every message" },
];

const JOURNEY: { when: string; org: string; role: string; text: string; wins: string[]; now?: boolean }[] = [
  {
    when: "2020 to 2025",
    org: "Altisource",
    role: "Software Engineer · Bengaluru",
    text: "Five years on enterprise real-estate and mortgage platforms, including the Hubzu online auction marketplace: distributed Java services, secure document workflows and React screens built to convert.",
    wins: ["35% faster SQL queries", "20% more throughput", "7% higher conversion"],
  },
  {
    when: "2026",
    org: "Hatchlab Innovations",
    role: "Senior Software Consultant · Remote",
    text: "Took an AI learning platform from a proof of concept to its first full release, and built and leads a team of ten engineers along the way.",
    wins: ["RAG chatbot at ~95% accuracy", "APIs 30 to 40% faster with Redis", "Dashboards under 2 seconds"],
  },
  {
    when: "Now",
    org: "Pagelyt",
    role: "Founder",
    text: "Everything learned about fast, secure, findable software, turned into one website report anyone can act on: one URL in, one score out, and the fixes in the order that helps most.",
    wins: [`${AREA_COUNT} areas in every scan`, "Fixes ranked by impact", "Plain English throughout"],
    now: true,
  },
];

const STACK = [
  "Next.js",
  "React",
  "Supabase",
  "Cloudflare",
  "Puppeteer",
  "Lighthouse",
  "OpenAI",
  "RAG",
  "Java",
  "Spring Boot",
  "Redis",
  "PostgreSQL",
  "Kafka",
  "Docker",
  "AWS",
  "Tailwind CSS",
];

const BUILDS: { name: string; tag: string; text: string; stack: string[]; links: [string, string][] }[] = [
  {
    name: "Causeline",
    tag: "Open source",
    text: "Follows one user action from the React click through Spring controllers and transactions down to every SQL statement it ran. No account, no agent.",
    stack: ["React", "Next.js", "Spring Boot", "JDBC / R2DBC"],
    links: [
      ["causeline.dev", "https://causeline.dev"],
      ["GitHub", "https://github.com/causeline/causeline"],
    ],
  },
  {
    name: "Spring AI Firewall",
    tag: "Engineering build",
    text: "A Spring Boot starter that puts a smart firewall in front of your APIs: Redis rate limiting, bot detection, risk scoring, per-path rules, audit logs and optional AI anomaly checks.",
    stack: ["Java", "Spring Boot", "Redis", "OpenAI API"],
    links: [["GitHub", "https://github.com/Sudharmabg/spring-ai-firewall"]],
  },
];

const AUDIENCE: [keyof typeof ICONS, string, string][] = [
  ["owner", "Business owners", "Find out if your website is healthy, and what to fix first, without learning the jargon."],
  ["agency", "Freelancers and agencies", "Audit client sites in minutes and hand over a report they can actually read."],
  ["dev", "Developers", "Get a fast second opinion on speed, SEO, security and accessibility before you ship."],
];

export default function AboutPage() {
  const initials = FOUNDER.fullName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

  return (
    <>
      <JsonLd
        data={crumbLd([
          ["Home", "/"],
          ["About", "/about"],
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          url: `${SITE_URL}/about`,
          name: "About Pagelyt",
          about: { "@id": ORG_ID },
          mainEntity: { ...orgRef(), founder: founderLd() },
        }}
      />
      <SiteNav />
      <main className="ab">
        {/* ---------- hero ---------- */}
        <section className="page-hero ab-hero" aria-labelledby="page-h1">
          <Arcs />
          <span className="ab-glow g1" aria-hidden="true" />
          <span className="ab-glow g2" aria-hidden="true" />
          <div className="container">
            <p className="ab-pill ab-in" style={{ ["--w" as string]: 0 }}>
              <span className="dot" aria-hidden="true" />
              About Pagelyt
            </p>
            <h1 id="page-h1" aria-label={H1}>
              {H1.split(" ").map((w, i) => (
                <span className="ab-word" aria-hidden="true" key={i} style={{ ["--w" as string]: i + 1 }}>
                  {w}{" "}
                </span>
              ))}
            </h1>
            <p className="sub ab-in" style={{ ["--w" as string]: 8 }}>
              Pagelyt is a website analysis and monitoring platform. One URL becomes a clear, scored report on health,
              speed, SEO, AI search readiness, security and accessibility.
            </p>
            <a className="ab-byline ab-in" href="#founder" style={{ ["--w" as string]: 10 }}>
              <span className="ab-mini" aria-hidden="true">
                {initials}
              </span>
              Built by {FOUNDER.fullName} · {FOUNDER.location.split(",")[0]}
            </a>
            {/* stats */}
            <ul className="ab-stats ab-in" aria-label="Pagelyt in numbers" style={{ ["--w" as string]: 12 }}>
              {STATS.map((s) => (
                <li key={s.label}>
                  <b>
                    <CountUp n={s.n} suffix={s.suffix} />
                  </b>
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- what we build + beliefs ---------- */}
        <section className="sec ab-what" aria-labelledby="what-h">
          <div className="container">
            <div className="ab-split" data-r>
              <div>
                <p className="eyebrow">What we build</p>
                <h2 className="title" id="what-h">
                  Most tools hand you charts. Pagelyt does the reading.
                </h2>
              </div>
              <div className="copy">
                <p>
                  Pagelyt checks your site across {AREA_COUNT} areas, gives you one clear score, and lists the fixes in
                  the order that will help most.
                </p>
                <p>
                  After the first report, it keeps watching. Rescans show whether changes worked, monitoring warns you
                  when something breaks, and competitor analysis shows where you stand in your market.
                </p>
                <p>
                  When a report is not enough, you can <Link href="/consultation">book a one-to-one consultation</Link>{" "}
                  and walk through the findings with a person.
                </p>
              </div>
            </div>
            <ul className="ab-cards">
              {BELIEFS.map(([k, t, d], i) => (
                <li className="ab-card" key={t} data-r style={{ ["--d" as string]: i }}>
                  <Icon k={k} />
                  <h3>{t}</h3>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- founder ---------- */}
        <section className="sec ice ab-founder-sec" id="founder" aria-labelledby="founder-h">
          <div className="container">
            <div className="head-center" data-r>
              <p className="eyebrow">Who builds Pagelyt</p>
              <h2 className="title" id="founder-h">
                Meet the founder.
              </h2>
            </div>
            <article className="ab-founder" data-r>
              <div className="ab-avatar" aria-hidden="true">
                <span>{initials}</span>
              </div>
              <div className="ab-founder-body">
                <h3>{FOUNDER.fullName}</h3>
                <p className="ab-role">
                  {FOUNDER.role} · {FOUNDER.title}
                </p>
                <ul className="ab-badges" aria-label="At a glance">
                  <li>{FOUNDER.location}</li>
                  <li>6+ years in production</li>
                  <li>Leads a team of 10</li>
                </ul>
                <p>
                  I&apos;m a full stack and AI engineer with six years of building production software. I spent five
                  years at Altisource on enterprise Java services and React interfaces, and I now lead a team of ten at
                  Hatchlab Innovations, building an AI learning platform.
                </p>
                <p>
                  I started Pagelyt because website reports kept handing people numbers without telling them what to
                  do. I design every check, write the <Link href="/fix">fix guides</Link> and every post on the{" "}
                  <Link href="/blog">blog</Link>, and run the <Link href="/consultation">consultations</Link> myself.
                </p>
                <div className="ab-links">
                  <a className="btn" href={FOUNDER.linkedin} target="_blank" rel="me noopener">
                    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm7 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6.1V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5Z" />
                    </svg>
                    LinkedIn
                  </a>
                  <a className="btn ghost" href={FOUNDER.portfolio} target="_blank" rel="me noopener">
                    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
                    </svg>
                    Portfolio
                  </a>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ---------- journey ---------- */}
        <section className="sec ab-journey" aria-labelledby="journey-h">
          <div className="container">
            <div className="head-center" data-r>
              <p className="eyebrow">The road to Pagelyt</p>
              <h2 className="title" id="journey-h">
                Six years of shipping, in three stops.
              </h2>
            </div>
            <Timeline>
              {JOURNEY.map((j) => (
                <li key={j.org} className={j.now ? "now" : undefined}>
                  <span className="ab-node" aria-hidden="true" />
                  <div className="ab-stop">
                    <p className="ab-when">{j.when}</p>
                    <h3>{j.org}</h3>
                    <p className="ab-role">{j.role}</p>
                    <p>{j.text}</p>
                    <ul className="ab-wins">
                      {j.wins.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </Timeline>
          </div>
        </section>

        {/* ---------- stack ---------- */}
        <section className="sec ab-stack-sec" aria-labelledby="stack-h">
          <div className="container head-center" data-r>
            <p className="eyebrow">Built with</p>
            <h2 className="title" id="stack-h">
              The tools behind the scans.
            </h2>
          </div>
          <div className="ab-marquee" data-r>
            <ul className="ab-track">
              {STACK.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <ul className="ab-track dup" aria-hidden="true">
              {STACK.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- other builds ---------- */}
        <section className="sec ice ab-builds-sec" aria-labelledby="builds-h">
          <div className="container">
            <div className="head-center" data-r>
              <p className="eyebrow">Also by the founder</p>
              <h2 className="title" id="builds-h">
                Other things I&apos;ve built.
              </h2>
            </div>
            <ul className="ab-builds">
              {BUILDS.map((b, i) => (
                <li className="ab-card ab-build" key={b.name} data-r style={{ ["--d" as string]: i }}>
                  <p className="ab-tag">{b.tag}</p>
                  <h3>{b.name}</h3>
                  <p>{b.text}</p>
                  <ul className="ab-chips" aria-label="Built with">
                    {b.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <div className="ab-blinks">
                    {b.links.map(([label, href]) => (
                      <a key={href} href={href} target="_blank" rel="noopener">
                        {label} <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- audience ---------- */}
        <section className="sec" aria-labelledby="who-h">
          <div className="container">
            <div className="head-center" data-r>
              <p className="eyebrow">Who it is for</p>
              <h2 className="title" id="who-h">
                Made for anyone with a website.
              </h2>
            </div>
            <ul className="ab-cards">
              {AUDIENCE.map(([k, t, d], i) => (
                <li className="ab-card" key={t} data-r style={{ ["--d" as string]: i }}>
                  <Icon k={k} />
                  <h3>{t}</h3>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
            <p className="ab-more" data-r>
              Read the <Link href="/use-cases">use cases</Link>, explore the <Link href="/features">features</Link>
              {PRICING_ON && (
                <>
                  , see <Link href="/pricing">pricing</Link>
                </>
              )}
              , or <Link href="/contact">get in touch</Link>. We read every message.
            </p>
          </div>
        </section>

        <CtaBand />
      </main>
      <SiteFooter />
    </>
  );
}
