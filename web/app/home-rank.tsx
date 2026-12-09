import Link from "next/link";

/* Homepage "Where do you rank on Google?" section: a demo card that loops through the four live-Google tools
   (your rank for a search, keyword ideas with difficulty, a rewritten title, a page that isn't on Google yet),
   4 seconds each, once the section scrolls into view (data-r adds .in); the first scene stays still under reduced
   motion. Sample data, not a real site. `RankDemo` is also the illustration on /features/google-rankings
   (features/feature-card.tsx MOCKS). On phones the card sits under the copy. */

const RESULTS = [
  { pos: 3, host: "brightsmile.example", title: "Teeth Whitening Pune | Bright Smile Dental" },
  { pos: 4, host: "yourwebsite.com", title: "Teeth Whitening in Pune – Same-Day Results", me: true },
  { pos: 5, host: "citydental.example", title: "Professional Teeth Whitening Near You" },
];
const KEYWORDS: { k: string; d: "Easy" | "Medium" | "Hard" }[] = [
  { k: "teeth whitening cost pune", d: "Easy" },
  { k: "best teeth whitening clinic", d: "Medium" },
  { k: "teeth whitening at home", d: "Hard" },
];

function Bar({ q }: { q: string }) {
  return (
    <span className="hrk-bar">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <span>{q}</span>
    </span>
  );
}

export function RankDemo() {
  return (
    <figure className="hrk-viz" aria-label="Example: for the search teeth whitening pune, yourwebsite.com ranks number 4 on Google. Keyword ideas are marked easy, medium or hard. Google rewrote the page title using its main heading. A new blog post isn't on Google yet.">
      <div className="hrk-top" aria-hidden="true">
        <span className="hrk-dots"><i /><i /><i /></span>
        <span className="hrk-steps">
          {["Rank", "Keywords", "Title", "On Google?"].map((s, i) => <span key={s} className="hrk-step" style={{ ["--s" as string]: i }}>{s}</span>)}
        </span>
      </div>
      <div className="hrk-stage" aria-hidden="true">
        <div className="hrk-scene" style={{ ["--s" as string]: 0 }}>
          <Bar q="teeth whitening pune" />
          <ol className="hrk-res">
            {RESULTS.map((r) => (
              <li key={r.pos} className={r.me ? "me" : undefined}>
                <span className="hrk-pos">{r.pos}</span>
                <span className="hrk-hit"><small>{r.host}</small><b>{r.title}</b></span>
              </li>
            ))}
          </ol>
          <span className="hrk-badge ok">You&apos;re #4 on Google</span>
        </div>
        <div className="hrk-scene" style={{ ["--s" as string]: 1 }}>
          <Bar q="teeth whitening" />
          <ul className="hrk-kw">
            {KEYWORDS.map((k) => (
              <li key={k.k}><span>{k.k}</span><em className={`d-${k.d.toLowerCase()}`}>{k.d}</em></li>
            ))}
          </ul>
          <span className="hrk-badge">80 keyword ideas · 3 blog posts</span>
        </div>
        <div className="hrk-scene" style={{ ["--s" as string]: 2 }}>
          <div className="hrk-cmp">
            <span className="hrk-k">Google shows</span>
            <b className="hrk-gtitle">Teeth whitening that lasts – Smile Clinic</b>
            <span className="hrk-k">Your title tag</span>
            <s>Home | Smile Clinic | Dentist | Pune | Whitening</s>
          </div>
          <span className="hrk-badge bad">Rewritten from your H1</span>
        </div>
        <div className="hrk-scene" style={{ ["--s" as string]: 3 }}>
          <ul className="hrk-idx">
            <li className="ok"><span>/services/whitening</span><em>On Google</em></li>
            <li className="bad"><span>/blog/whitening-myths</span><em>Not yet</em></li>
          </ul>
          <ul className="hrk-checks">
            <li className="ok">Loads</li>
            <li className="ok">No noindex</li>
            <li className="warn">Not in sitemap</li>
          </ul>
          <span className="hrk-badge warn">Add it to your sitemap</span>
        </div>
      </div>
      <figcaption className="hrk-cap">Sample results. Live Google data, checked for your site in the country you pick.</figcaption>
    </figure>
  );
}

const POINTS: { t: string; s: string; href: string; d: string }[] = [
  { t: "Google rank checker", s: "Type any search and see your position in the top 30, and what the sites above you do better.", href: "/tools/google-rank-checker", d: "M4 19h16M7 16V9M12 16V5M17 16v-4" },
  { t: "Keyword research", s: "What people search around your topic, how hard page one is, and AI blog ideas to win it.", href: "/tools/keyword-research", d: "M4 6h10M4 12h16M4 18h7M18 4l2 2-2 2" },
  { t: "Title & snippet checker", s: "The title and description Google really shows, and whether it rewrote yours.", href: "/tools/google-title-checker", d: "M4 5h16v14H4zM8 10h8M8 14h5" },
  { t: "Is my page on Google?", s: "Check a page is on Google, and what's keeping it out if not.", href: "/tools/google-index-checker", d: "M6 3h8l4 4v14H6zM9 14l2 2 4-4" },
];

export function RankSection() {
  return (
    <section className="sec hrk-sec" id="google-rankings" aria-labelledby="hrk-h">
      <div className="container">
        <div className="hrk-wrap" data-r>
          <div className="hrk-copy">
            <p className="hcs-eyebrow hrk-eyebrow"><span className="hcs-new">New</span>Google rankings</p>
            <h2 className="title" id="hrk-h">Where do you rank on Google?</h2>
            <p className="lead">
              Type the search your customers use and see your position on live Google. Then find the keywords worth
              chasing and check what Google shows for your pages. Free on every plan.
            </p>
            <ul className="hcs-points hrk-points">
              {POINTS.map((p, i) => (
                <li key={p.t} style={{ ["--i" as string]: i }}>
                  <span className="hcs-pi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.d} /></svg></span>
                  <span>
                    <Link href={p.href} className="hrk-link"><b>{p.t}</b></Link>
                    <small>{p.s}</small>
                  </span>
                </li>
              ))}
            </ul>
            <div className="hcs-act">
              <Link href="/tools/google-rank-checker" className="btn">Check my rank <span aria-hidden="true">→</span></Link>
              <Link href="/features/google-rankings" className="hcs-more">See how it works <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <RankDemo />
        </div>
      </div>
    </section>
  );
}
