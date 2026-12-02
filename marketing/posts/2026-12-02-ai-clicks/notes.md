# "Google now shows your AI clicks" (2 Dec 2026)

News: on 1 Dec, Search Console added AI click data (web search vs AI features; AI Overviews and AI Mode are combined, not split), AI query groups and an AI impression share ([Search Engine Land](https://searchengineland.com/google-search-console-adds-ai-click-data-query-groups-impression-share-more-503204)). The Generative AI performance report has existed since 31 Aug, but with impressions only ([Google help](https://support.google.com/webmasters/answer/16984139?hl=en)). Google's stat: nearly a third of clicks from AI features go to sites people hadn't visited from Search in the previous year (via [Unite.AI](https://www.unite.ai/google-adds-favorites-and-ai-search-analytics-for-publishers/)).

One `reel.html`, two variants:
- **Instagram (hook A):** "Google's AI is sending people to websites. Is it sending them to yours?" Voice in `voice/`.
- **LinkedIn (`?li`, hook D):** "Is AI sending your business customers?", written for owners, company teams and agencies. Voice in `voice-li/`.

**Files:**
- `reel-silent.mp4` (22 s): **main Instagram post** (add a trending song by hand)
- `reel-voice.mp4` (37 s): Instagram with Neerja voice (`post.json`)
- `reel-linkedin.mp4` (28.9 s): LinkedIn, voice plus word-by-word captions (kept under 30 s)
- `peerlist-16x9.mp4` (37 s): Peerlist, the Instagram cut with captions inside the branded 16:9 frame (`peerlist-frame.html`)
- `cover.png` (Instagram, the question) and `cover-linkedin.png` (the business-customers question)

**Animations:**
1. The AI orb pulses and shoots click-dots along curves into three sites whose counters roll; yoursite.com stays at 0 and shakes; the headline flips like a slot machine.
2. A red NEW · SEARCH CONSOLE badge slams in, and the "All Google clicks" bar splits into Web search + AI features.
3. A cursor clicks Search Console → Performance → Generative AI report, with ripples (Instagram). On LinkedIn, three cards deal out of a stack.
4. "Nearly 1 in 3" pops; one of three visitors lights up purple as a "new visitor".
5. The gauge needle climbs from red to green as AI bots / llms.txt / schema tick.
6. The real AI bot checker card flips in (3D) and the blocked bot is ringed (Instagram). On LinkedIn, the real GEO readiness card and Fix first table rise in.
7. The end card has a beating pagelyt.dev pill.

**Honesty:** the click chart is labelled "Illustration" (no Google UI or logo). We don't claim Pagelyt shows the new AI click numbers. Its role is checking whether AI can read the site, plus Search Console clicks per page.

## Instagram: when someone comments CLICKS

1. Reply publicly: "Sent! Check your DMs 📩"
2. DM:
   "Hey! Here's our Search Console guide, so you can find your new AI clicks 👉 https://pagelyt.dev/blog/google-search-console-setup-guide?utm_source=instagram&utm_medium=dm&utm_campaign=ai-clicks
   And check that AI can actually read your site (free) 👉 https://pagelyt.dev/tools/ai-bot-checker?utm_source=instagram&utm_medium=dm&utm_campaign=ai-clicks 🙌"
3. DMs closed: "Your DMs look closed, here's the guide: pagelyt.dev/blog/google-search-console-setup-guide"

## Reply templates

- "I can't see it in my Search Console": "It's rolling out now. Look under Performance for the generative AI report. If it's not there yet, give it a few days."
- "Can I see AI Mode separately?": "Not yet. Google combines AI Overviews and AI Mode into one AI number for now."
- "Does Pagelyt show AI clicks?": "Not the new AI number. That's in Search Console. Pagelyt checks whether AI can read your site, and shows your Search Console clicks next to every fix."

## Revision (2 Dec)

- **AI orb recoloured:** from plain purple to the Pagelyt rainbow (a spinning conic ring in purple, pink, orange and teal around a dark centre with white "AI", with a pink and teal glow). The click-dots cycle through the same four colours. Applies to every cut and both covers.
- **LinkedIn under 30 s:** a new, much shorter `voice-li.txt` (26 s of speech) takes it from 46.5 s to 28.9 s. The LinkedIn hook question now stays on screen for all of scene 1 (no flip).

## Critic pass (2 Dec)

`check-reel.mjs`: all ✓ apart from one ! (the Instagram voice cut is 37 s vs the 35 s target; kept because the silent 22 s cut is the main post). −14.1 to −14.2 LUFS.
- Hooks: A on Instagram (question in the thumbnail), D on LinkedIn (its own thumbnail with the business-customers question).
- Layout: centred blocks, logo on every scene. Fixed the gauge label overlapping the needle, the LinkedIn thumbnail showing the second line, and the proof table being too small (now stacked and larger).
- Truth: dates and features match the sources; "1 in 3" is attributed to Google; no promise that Pagelyt raises AI clicks.
- CTA: CLICKS on screen, in the caption, in the pinned comment and in the DM.
