# Pagelyt social brand brief

The social agent reads this before suggesting ideas or writing a caption. Keep it current: if a post does well or badly, add what we learned under "Learnings".

## What we're selling

- **Pagelyt** (https://pagelyt.dev): a free website audit. You paste a URL and get one score across 8 areas: SEO, speed, AI search (GEO), security, accessibility, domain & email, privacy and site health.
- Every issue is ranked by impact and explained in plain English, often with copy-paste code filled in for your site.
- **Extras:**
  - Google Search Console, GA4 and Google Ads data next to each fix ("fix the page that gets traffic")
  - Ask Pagelyt, an AI assistant that knows your report
  - Competitor compare, shareable and white-label reports, weekly rescans with alerts
  - Consultation booking
- **Free tools** (pagelyt.dev/tools/<slug>):
  - ai-bot-checker, llms-txt-generator
  - robots-txt-tester, robots-txt-generator, raw-vs-rendered-html, hreflang-checker, sitemap-generator
  - serp-preview, schema-markup-generator, bulk-schema-checker
  - security-headers-generator, domain-age-checker, google-review-link-generator
- **Blog guides** (pagelyt.dev/blog/<slug>, see `web/app/blog-data.ts`): GEO, Core Web Vitals, slow websites, the technical SEO checklist, the security checklist, accessibility, Search Console / GA4 / Ads setup, "not showing on Google", AI Overviews, robots.txt for AI crawlers, llms.txt, schema, PageSpeed score, SPF/DKIM/DMARC, image optimisation, title tags.
- **Pricing is hidden** (`PRICING_ON = false`). Always say "free audit" or "free to start". Never quote prices.

## Audiences

1. **Small business owners** (Instagram first): they don't know whether their site works. Talk about lost customers, Google, ChatGPT and spam emails, never jargon.
2. **Freelancers and agencies** (LinkedIn first, the roadmap's wedge customer): audit client sites faster and report professionally (white-label, share links).
3. **Developers and marketers:** technical tips, GEO, schema, Core Web Vitals.

## Content principle: the issue first, Pagelyt last

- **Every asset is about the viewer's problem, not about Pagelyt.** The hook, the story and most of the caption explain an issue (why Google or AI can't see a site, what's slowing it down, what's unsafe) and what to do about it, so the post is useful even to someone who never uses Pagelyt.
- **Pagelyt appears only at the end:** at most one scene ("Pagelyt checks this free") plus the end card, and one line near the end of the caption. The small logo on each scene is a watermark, not a message.
- **Never a product tour.** No "Meet Pagelyt", "How Pagelyt works" or feature lists. A new feature is shown as the answer to an issue (the WCAG reel leads with "96% of websites fail this test", not "New: WCAG checklist").
- **One hook per asset, approved by the user** (process in `hooks.md`), used on every platform.

## Voice

- Plain English, short sentences, confident and friendly. Explain any term in five words or fewer.
- One idea per post. Each one gives a fix people can act on today.
- Honest: never promise rankings or guarantee being recommended by AI. GEO is "readiness", made of measurable signals.
- Spelling: British ("optimise", "colour"), matching the site.
- Instagram uses emoji and numbered 1️⃣ 2️⃣ 3️⃣ lists. LinkedIn uses → arrows, ends with a question, uses fewer emoji and keeps links in the first comment.

## Visual style

- **Default:** the pagelyt.dev homepage look. Peach background `#f8e5d4`, ink `#12303f`, purple `#6a30bd`, rainbow ribbons (`#ba8aff → #fe79a2 → #febc77 → #68cea7`), Archivo for headings and Inter for body text. See `assets/instagram/reel4.html` and `assets/instagram/post3-ai-search.html`.
- **Alternative:** the dark launch carousel style (`assets/instagram/carousel.html`).
- Use real product screenshots (from `npm run dev:mock` in `web/`, or pagelyt.dev). Never use made-up UI.

## Voiceover

- Every reel uses **en-IN-NeerjaExpressiveNeural** (Indian English, female, expressive), made with edge-tts. This is the user's chosen voice, so don't switch it unless asked.
- **Instagram: voice is the default.** The main post is Neerja's voice + sound effects, with **no music and no burned-in captions** (Instagram makes its own captions from the voice). The silent cut stays as a backup. Speed **+7%** (`tts.py` default). Write it the way people talk on reels: short lines of 5–9 words, one idea each ("Five sites. Four blocking AI. By accident.").
- **LinkedIn:** speed **+2%** (automatic for scripts named `voice-li.txt`), fuller sentences, the same hook, **no music, no burned-in captions** (LinkedIn makes its own captions from the voice), no sound effects.
- **Pauses:** put `[pause]` (0.4 s) or `[pause 0.7]` inside a line before a reveal: "Yours wasn't one. [pause] Here's why."
- **Pronunciation:** spell only the words Neerja gets wrong ("Page-light", "page light dot dev", "W C A G two point two") and map them back for captions with `--show`. Don't write ALL CAPS for emphasis; edge voices may spell capitals out letter by letter.
- **No music** on any cut.

## Reel and post design guidelines

The **Black Friday reel** (`marketing/posts/2026-11-21-black-friday/`) is the reference for every new reel and post. Start new reels from its `reel.html`.

**Look**
- Peach `#f8e5d4` background with the faint purple grid, rainbow ribbons as the backdrop, and the Pagelyt logo on the first and last scene.
- Archivo extra-bold headlines (condensed, tight letter-spacing) with **one key phrase in purple** ("Will your website *survive it?*"). Inter for body text.
- Small purple uppercase kicker pills ("THE RISK") above a section when needed, and a dark chip for dates or context ("Black Friday · Fri 27 Nov").
- White rounded cards (radius about 40 px, soft shadow) for lists and screenshots; numbered badges in brand colours (pink, orange, lilac).
- Big stat numbers in purple (about 400 px) that count up, with the source in small muted text underneath.
- Real Pagelyt UI only (homepage on a phone, real report screenshots), zoomed until the key line is readable on a phone.
- End card: logo → headline → purple pill "Free website audit / pagelyt.dev" → comment keyword line.

**Layout: centred, with no extra space**
- **Everything is centred horizontally:** titles, headlines, body text, stats, cards, pills and captions. Cards use equal side margins (60–70 px).
- **Content is centred vertically too.** Each scene's content (title + body + visual) forms one block placed in the middle of the usable area, so there's no big empty gap above or below it.
  - Instagram reels (1080×1920): centre the block in the safe area y = 250–1500 (middle about y = 875). Key content never goes outside it.
  - Posts and carousels (1080×1350) and LinkedIn cuts: centre the block in the frame, inside the margins.
- Space between the title and the content, and between items, stays tight and even (about 30–60 px). There should be no leftover empty band at the top or bottom; if a scene looks short, scale the content up rather than leaving blank space.
- Ribbons and the grid are background only and don't count as content when judging empty space.

**Motion** (pick the animations from `marketing/animations.md`)
- **The hook is kinetic:** the hook words slam in one by one in the first second (`Reel.words` + `Reel.slam`), while Neerja says them. Frame 0 still shows the full hook for the cover.
- **One motion per element, one main animation per scene.** A number counts up, a card slides in, a pill pops, a line turns green. Never fade everything in at once; that's what makes reels look generated.
- **Big numbers stand alone:** a key number ("0", "96%", "200") is at least 200 px and holds on screen for about 1.5 s before anything else joins it (`Reel.count`).
- **Beats:** a short pause after the hook and after the reveal (voice `[pause]` + a held frame). Something changes every 1–2 s otherwise.
- Scenes cross-fade; the end card beats gently.

**Sound design (Instagram voice cut)**
- Effects from `marketing/media/sfx` (generated, no licence needed) with `R.sfx(name, scene, at, vol)`: `thud` when a big number or stamp lands, `sting` on the bad news (0, BLOCKED, FAIL), `ding` when the fix lands, `pop`/`tick` for a pill or a check, `whoosh` on a slide. One effect per beat, 3–6 per reel, under the voice. None on the silent or LinkedIn cuts.

**Captions**
- **Instagram and LinkedIn: no burned-in captions.** Both platforms generate captions from the voice; when uploading, leave auto-captions on (and check the spelling of Pagelyt where the app lets you edit them).
- Because many people watch muted, the **on-screen text and visuals must tell the story on their own**: the hook, the key number and the fix are always written on screen.
- Burned-in word captions (`?captions`: 2–3 words at a time, 78 px, purple pill) are only for platforms without auto-captions: the Peerlist 16:9 cut, and X if needed.

**Carousel frame** (inspired by high-save "checklist" carousels; Pagelyt colours only)
- **The same frame on every slide; only the middle changes.** Four small pills sit in fixed corners and never move:
  - Top-left: `@pagelyt` (white pill, ink text, small logo).
  - Top-right: a counter, `CHECK 03 / 10` or `03 / 05`. It tells people where they are and pulls them to the end.
  - Bottom-left: `SAVE FOR YOUR NEXT AUDIT`.
  - Bottom-right: `SWIPE →`. On the last slide this becomes the CTA pill (`COMMENT SCAN` or `LINK IN BIO`).
  - Pills are white or the ink colour, 14–18 px uppercase Inter with wide letter-spacing, about 40 px from the edges.
- **The middle of each slide is one idea:**
  - A huge 2–3-word title (Archivo, condensed, one word in purple or red).
  - One subtitle line.
  - **One** visual: a white card showing the issue itself (a robots.txt line in red with the fixed line in green, a before/after title, a number).
  - No bullet lists, no paragraphs.
- **Optional bottom bar** above the corner pills for the takeaway or source ("Source: WebAIM Million 2026"), in muted text.
- **Edge texture:** faint brand-colour texture on the left and right edges (a soft dot pattern or ribbon tails at about 10–15% opacity). It makes the peach feel designed, not flat. Keep it out of the text area.
- **Cover slide:**
  - The hook as the huge title.
  - A small topic pill above it (`AI SEARCH`).
  - A `PART 01 →` or `10 CHECKS →` button-pill.
  - The same corner pills.
- **Last slide:** one CTA only, with "Pagelyt checks all of these, free" as the one Pagelyt mention.
- **List carousels** ("10 things that…") can run up to 12 slides (cover + 10 + CTA); others stay 3–8.

## Formats and sizes

| Platform | Format | Size | Notes |
|---|---|---|---|
| Instagram | Reel | 1080×1920, 15–30 s | Hook in the first second. Keep text between y=250 and y=1500 (Instagram's UI covers the rest). Silent version for trending audio. |
| Instagram | Carousel | 1080×1350 (4:5), 3–8 slides (list carousels up to 12) | Slide 1 is the hook, the last slide is the CTA. Use the carousel frame above. |
| LinkedIn | Video | 1080×1350 (4:5) or 1080×1080, 30–60 s | Voice, no burned-in captions (LinkedIn auto-captions); on-screen text carries the story. |
| LinkedIn | Document (PDF carousel) | 1080×1350 pages | Best organic reach. Built with `assets/linkedin/tools/make-pdf.py`. |

## CTAs and tracking

- **Instagram:** "🔗 Free audit at the link in bio", or a comment-keyword → DM loop (used so far: PAGELYT → technical SEO checklist, AI → GEO guide). Pick a new keyword per post and write the DM text in the post's notes.
- **LinkedIn:** links go in the first comment, never in the post body.
- **UTM on every link:** `?utm_source=<instagram|linkedin>&utm_medium=<social|dm>&utm_campaign=<post-slug>`.

## Keywords and hashtags

See `marketing/keywords.md`: keywords written into the caption, one long-tail question, alt text, and **5 hashtags at most** on Instagram (one set per pillar), 3–5 on LinkedIn and Peerlist, 0–2 on X.

## Posting rhythm

- Instagram: 2 posts a week, at least 1 of them a reel.
- LinkedIn: 1–2 posts a week, Tuesday to Thursday, 8–10am in the audience's timezone.
- Don't post two pieces on the same topic back to back on one platform.
- Reply to comments in the first hour.

## Learnings

_(Add what worked and what didn't after each post.)_
