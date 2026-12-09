# "96% of websites fail this test" (WCAG reel, 8 Dec 2026)

Feature: the new WCAG 2.2 checklist in every report (main: `web/lib/scan/wcag.ts`, `web/app/home-wcag.tsx`, page `/features/wcag-checklist`): all 55 Level A (31) and AA (24) criteria, each failing / check by hand / no issues found.

Facts:
- 95.9% of the top 1,000,000 home pages had detectable WCAG 2 A/AA failures; low-contrast text is the most common ([WebAIM Million](https://webaim.org/projects/million/), 2026 report). Shown as "96%".
- 1 in 6 people live with a significant disability (WHO, about 1.3 billion, 16%).
- EU: the European Accessibility Act has applied since 28 June 2025 (LinkedIn caption only, no legal claim beyond that).
- Never "compliant" or "conforms": automated checks prove failures, not passes (same rule as the homepage copy).

One `reel.html`, two variants:
- Instagram, hook A: "96% of websites fail this test. Yours probably does too." Voice in `voice/`.
- LinkedIn (`?li`): "Is yours turning customers away?" Voice in `voice-li/`, 25.8 s.

Files:
- `reel-silent.mp4` (21.7 s): Instagram silent cut for a trending song
- `reel-voice.mp4` (36.4 s): Instagram with Neerja voice (`post.json`)
- `reel-linkedin.mp4` (25.8 s): LinkedIn, voice and word captions
- `reel-captions.mp4`: Instagram voice cut with captions, used inside `peerlist-16x9.mp4` (36.4 s, frame `peerlist-frame.html`)
- `cover.png`, `cover-linkedin.png`

Scenes: 96 counts up and a FAIL stamp slams in → Low vision / Screen reader / Keyboard only cards flip up (1 in 6, WHO) → faint text shakes at 1.8:1 ✕, then snaps dark to 12.6:1 ✓ → alt = ? and an unlabelled field get fixed as you watch → NEW · WCAG 2.2 CHECKLIST, 55 counts up, A and AA rings fill → example checklist rows (✕ / ? / ✓) slide in → end card "Open to everyone." + Free WCAG 2.2 check pill.
The checklist rings and rows are an **example** in the style of the homepage section (sample numbers, labelled), because pagelyt.dev isn't reachable from the cloud session for a real screenshot.

Peerlist composite: `ffmpeg -loop 1 -t DUR -i peerlist-frame.png -i reel-captions.mp4 -loop 1 -t DUR -i mask.png` (562×999 rounded-rect mask) → `alphamerge`, `overlay=1308:40`. The `-t DUR` on the looped inputs is needed, or ffmpeg never stops.

## Instagram: when someone comments ACCESS

1. Reply publicly (vary it): "Sent you a DM 📩" / "Check your inbox ✅"
2. DM:
   "Hey! 👋 Here's the free WCAG 2.2 check: https://pagelyt.dev/features/wcag-checklist?utm_source=instagram&utm_medium=dm&utm_campaign=wcag
   Enter your website and you'll see which accessibility rules fail, how to fix each one, and what to check by hand. What's your site? Happy to tell you what to fix first 🙂"

## Reply templates

- "Does this make my site compliant?": "No tool can promise that. Automated checks prove what fails; some rules (captions, keyboard use, error messages) need a person. Pagelyt lists those for you."
- "What's WCAG?": "The Web Content Accessibility Guidelines: the standard rules for making websites usable by everyone, including people with disabilities."
- "Quick fix?": "Start with contrast: dark text on a light background, at least 4.5:1. It's the most common fail."

## Critic pass (8 Dec)

`check-reel.mjs`: all ✓, one ! (Instagram voice cut 36.4 s vs 35 s; the 21.7 s silent cut is the main post). −14.3/−14.4 LUFS, true peak −1.5.
- Layout: centred blocks, logo on every scene. Fixed: FAIL stamp covering the %, small titles, side-by-side image/form cards cutting off the alt text (now stacked), 3-line title on scene 6, source line unreadable over the ribbons (now on a pill).
- Truth: 96% and 1 in 6 sourced on screen; checklist labelled "Example report · sample numbers"; no "compliant".
- CTA: ACCESS on the end card, caption and first comment.

## Revision (9 Dec): new house system

- Kinetic hook: "of websites fail this test. Yours probably does too." slams in word by word after the 96% count-up (frame 0 still shows the whole hook).
- Sound effects on the Instagram voice cut: thud as 96% lands, sting on FAIL, sting + ding on the contrast fail and fix, pop on the NEW badge, ding on the end card. LinkedIn and Peerlist are rendered with `?nosfx`.
- `reel-voice.mp4` now has word captions (2–3 words at a time, bigger) and is the main Instagram post; `reel-silent.mp4` is the backup for trending audio. No music yet (none in `marketing/media/music/`).
- Caption: 5 hashtags from the accessibility set, a long-tail question ("Is my website accessible?"), `altText` and `keywords` added; X post in `post.json`.
