# Cyber Monday reel (30 Nov 2026)

The Black Friday reel (`../2026-11-21-black-friday`, v2 centred layout), re-cut for Cyber Monday.
Changes: chip "Cyber Monday · Mon 30 Nov"; hook "Cyber Monday is today. Will your website survive the rush?"; end card "Check your store **right now.**" (voice lines 1 and 6 regenerated). Everything else, including the 61% stat and its source and the SALE CTA, is unchanged.

**Files:**
- `reel-silent.mp4` (20 s): Instagram with a trending song (post by hand)
- `reel-voice.mp4` (34 s): Instagram with Neerja voice (`post.json`)
- `reel-linkedin.mp4` (34 s): LinkedIn, voice plus word-by-word captions
- `peerlist-16x9.mp4` (34 s, 1920×1080): Peerlist. The captioned reel inside a branded phone frame (`peerlist-frame.html` → `peerlist-frame.png`, composited with ffmpeg)
- `cover.png`: cover

**Post:** today (30 Nov). After today, the hook is stale. The general angle "before the Christmas rush" can carry it through mid-December: change line 1 and the chip.

**Captions:** all three are in `post.json`. Peerlist has no API, so post it by hand (founder voice, builder audience, link in the body).
The Instagram SALE DM and reply templates are the same as in `../2026-11-21-black-friday/notes.md` (use `utm_campaign=cyber-monday`).

## Peerlist composite

`peerlist-frame.png` is rendered with `record.mjs peerlist-frame.html … --width 1920 --height 1080 --times 0`. Then:
`ffmpeg -loop 1 -i peerlist-frame.png -i reel-linkedin.mp4 -filter_complex "[1:v]scale=562:999,…rounded corners…[v];[0:v][v]overlay=1308:40:shortest=1" …` (the full command is in the session history; the reel sits at x 1308, y 40, 562×999).

## Critic pass (30 Nov)

`check-reel.mjs`: all ✓ on all four cuts (Peerlist accepted at 1920×1080). Voice cuts −14.2 to −14.4 LUFS.
- Layout: inherited from the v2 centred base, with the logo on every scene. The Peerlist frame centres its text block vertically, with the phone on the right.
- Truth: same sourced stat. Dates are correct for 30 Nov.
- CTA: SALE on screen, in the Instagram caption and in the pinned comment. LinkedIn and Peerlist use links.
