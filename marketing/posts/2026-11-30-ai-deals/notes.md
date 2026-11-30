# Cyber Monday reel: "Is your website in the AI answer?" (30 Nov 2026)

A new topic (not a recut of Black Friday): why AI assistants skip a store, and the free Pagelyt tools that check each reason.

**Story:** hook (an AI assistant answers "Best Cyber Monday deal on running shoes?" and lists 3 stores; *yoursite.com* is not mentioned) → Reason 1, AI bots blocked (real AI bot checker card, PerplexityBot "Blocked in robots.txt" ringed in red) → Reason 2, no product schema (Product JSON-LD types itself out, price and availability highlighted) → Reason 3, deal hidden in JavaScript (raw HTML shows no price, the browser shows ₹999) → "Check all 3, free on Pagelyt" (bot checker, bulk schema checker, raw vs rendered HTML, each ticking to ✓) → "Be in the answer." pagelyt.dev, comment AI.

**Files:**
- `reel-silent.mp4` (20 s): Instagram with a trending song
- `reel-voice.mp4` (32 s): Instagram with Neerja voice (`post.json`)
- `reel-linkedin.mp4` (32 s): LinkedIn, voice plus word-by-word captions
- `peerlist-16x9.mp4` (32 s, 1920×1080): Peerlist (`peerlist-frame.html` → `.png`, with the reel composited in a phone frame)
- `cover.png`: the AI answer with "yourstore.com not mentioned"

**Timing:** made for Cyber Monday (the chat question says "Cyber Monday"). The topic works all through the holiday season. To reuse it after today, change the question in `reel.html` to "Best deal on running shoes for Christmas?" and line 1 of `voice.txt` to "today's best deal" → "the best holiday deal", then re-run tts and re-render.

## Instagram: when someone comments AI

1. Reply publicly: "Sent! Check your DMs 📩"
2. DM:
   "Hey! Here's our guide to how AI assistants choose which sites to recommend 👉 https://pagelyt.dev/blog/what-is-geo-generative-engine-optimisation?utm_source=instagram&utm_medium=dm&utm_campaign=ai-deals
   Check if AI bots can read your website right now (free) 👉 https://pagelyt.dev/tools/ai-bot-checker?utm_source=instagram&utm_medium=dm&utm_campaign=ai-deals 🙌"
3. DMs closed: "Your DMs look closed, here's the guide: pagelyt.dev/blog/what-is-geo-generative-engine-optimisation"

## Reply templates

- "Should I block AI bots?": "Only if you don't want AI tools to use or mention your content. To be recommended, allow at least the search and answer bots (OAI-SearchBot, PerplexityBot, Claude-SearchBot)."
- "My robots.txt allows everything but the checker says blocked?": "That's usually a CDN or firewall rule (some have a one-click 'block AI bots' setting). The checker requests your page as each bot, so it catches what robots.txt doesn't show."
- "Which schema do I need?": "For products: Product with an Offer (price, priceCurrency, availability). The bulk schema checker shows which pages are missing required fields."
- "Does this guarantee AI will recommend me?": "No, nobody can promise that. These checks make sure AI tools *can* read your store, which comes first."

## Revision (30 Nov)

Retitled "Is your store in the AI answer?" → **"Is your website in the AI answer?"** (hook headline, voice line 1, the missing domain is now yoursite.com, Peerlist frame, all captions and the LinkedIn title).

## Critic pass (30 Nov)

`check-reel.mjs`: all ✓ on all four cuts, no warnings. Voice cuts 31.8 s at −14.2 LUFS; silent 19.8 s.
- Different from Black Friday: new topic (AI search, not speed), new visuals (AI chat, real bot checker card, JSON-LD code, raw vs browser comparison), new CTA (AI).
- Layout: the centred base with the logo on every scene. Fixed the hook block jumping when the answer appeared (space is now reserved), and a blank code card (the code font is preloaded).
- Truth: no unsourced stats. Tool claims match `web/app/tools/catalog.ts` (14 crawlers, robots.txt plus firewall; bulk schema checker finds missing fields; raw vs rendered). The schema *generator* isn't claimed for products. The chat is a generic "AI assistant" with no brand.
- CTA: "Comment AI" on screen, in the caption, in the pinned comment and in the DM. LinkedIn and Peerlist use links.
