# Animation library

Proven reel animations, grouped by the story beat they suit. Every new reel picks from here, following the motion rules in `brand.md` ("Motion"). All of them are built on `marketing/tools/reel-base.js`:
- Easing: `ramp`, `out`, `back`, `ease`, `lerp`, `clamp`.
- Helpers: `pop`, `popScale`, `Reel.words`/`Reel.slam`, `Reel.count`, `R.sfx`.

Animate with `transform` and `opacity` only, so the centred layout never jumps. Inside a scene handler `R.on(id, (u, len) => …)`, `u` is the time since the scene started. Scale beat times with `k = len / (silent length + .2)` so they follow the voice.

## How to choose

- **The structure is the same for every reel:** hook → the problem → why it matters → the check or fix → one Pagelyt scene → end card.
- **One main animation per scene.** Plus at most one small accent: a pulse, a shake or a sound effect.
- **Mix it up.** Don't reuse the previous reel's hook animation, and repeat at most 2 animations from it. Note which ones you used in the post's `notes.md` ("Animations: …") so the next reel can vary.
- **Match the beat.** Bad news gets a shake, a stamp or a sting. A fix gets a snap to green, a tick or a ding.
- **Frame 0 is the cover.** Every hook animation must show the full hook at `u === 0` (check `thumb = u === 0`).

## 1. Hook (first 1–2 s)

| Animation | What it looks like | Good for | Where to copy it from | Sound |
|---|---|---|---|---|
| **Kinetic words** | Hook words slam in one by one as Neerja says them | Any hook; the default | `Reel.words` + `Reel.slam` (WCAG sc1) | `thud` on the last word |
| **Count-up + stamp** | A big number counts up, then a tilted stamp ("FAIL") slams on and wobbles | Shock stats | WCAG `sc1` (`#pct`, `#stamp`) | `thud` + `sting` |
| **Slot-flip headline** | The headline flips up like a slot machine to a second line | A question followed by a twist | AI clicks `sc1` (`#h1a`/`#h1b`) | `whoosh` |
| **Chat answer + "you're missing"** | Typing dots, an AI answer lists 3 businesses, then "Your business · not mentioned" shakes in | AI recommendations, "yours wasn't one" | AI deals `sc1` (`#dots`, `#ans`, `#miss`) | `pop`, `sting` |
| **Clicks flying elsewhere** | A glowing orb sends coloured dots into competitor cards, whose counters roll; yours stays at 0 and shakes | Traffic going to competitors | AI clicks `sc1` (`.orb`, `DOTS`) | `tick`s, `sting` |
| **Chart line + stamp** | A ranking line draws, then a "Don't touch anything" stamp slams on and the card shudders | Drops and panic moments | Core update `sc1` (`LINE`, `#stamp`) | `thud` |
| **Slow zoom** | The hook block slowly scales up 3–4% over the scene | A quiet accent under any hook | Black Friday `sc1` (`#hookH`) | — |

## 2. The problem (make it concrete)

| Animation | What it looks like | Good for | Where to copy it from | Sound |
|---|---|---|---|---|
| **Stalling progress bar** | A loading bar fills, then stalls at 72% | Slow or crashing sites | Black Friday `sc2` (`#load`) | `sting` at the stall |
| **Ranking ladder** | "Your site" slides up and down a list of positions | Rankings moving after an update | Core update `sc2` (`#ladder`, `.slot.me`) | `whoosh` |
| **Shake on failure** | A card or element wobbles sideways for half a second | Anything that fails | `wobble(u, at, .5, 10)` (WCAG sc3, AI clicks sc1) | `sting` |
| **Struck-through list** | Rows slide in, then each gets crossed out in red | "Don't do this" lists | Core update `sc3` (`.row.struck`) | `tick` per row |
| **Search result "Not shown"** | Your result sits dashed and faded among real-looking results | Visibility problems | "Less impressions" carousel, slide 1 (as a reel scene) | `sting` |
| **People cards** | Low vision, screen reader and keyboard-only cards flip up one by one | Who the issue affects | WCAG `sc2` (`#who`) | `pop` |
| **Bar splits in two** | One bar splits into two parts (web vs AI) | New data, a share of something | AI clicks `sc2` (`#webBar`, `#aiBar`) | `whoosh` |

## 3. Why it matters (proof)

| Animation | What it looks like | Good for | Where to copy it from | Sound |
|---|---|---|---|---|
| **Big number alone** | A huge number counts up and holds for about 1.5 s, with the source underneath | Any sourced stat | `Reel.count` (WCAG sc1, Black Friday sc2 `#pct`) | `thud` |
| **People icons, one lights up** | 3 grey figures, one turns purple with a tag ("new visitor") | "1 in 3", "1 in 6" stats | AI clicks `sc4` (`#people`) | `pop` |
| **Rings filling** | Donut rings fill red (fail) and green (pass), with grey left for "check by hand" | Pass/fail shares, checklists | WCAG `sc5` (`.rg`) | `pop` |
| **Gauge needle** | The needle climbs from red to green as checks tick | Readiness, "is it ready?" | AI clicks `sc5` (`#needle`, `#chips`) | `tick` per check, `ding` at green |

## 4. The check or fix

| Animation | What it looks like | Good for | Where to copy it from | Sound |
|---|---|---|---|---|
| **Bad → fixed snap** | Faint text snaps dark; a red "1.8:1 ✕" meter turns green "12.6:1 ✓" | Any before/after fix | WCAG `sc3` (`#demoP`, `#meter`) | `sting` then `ding` |
| **Typing the fix** | The missing value types itself in ("alt = "Chocolate cake""), and the tag turns green | Missing tags, labels, settings | WCAG `sc4` (`#altT`, `#fl`) | `tick` |
| **Code reveal + highlight** | Code lines appear one by one, then the key lines glow | Schema, robots.txt, meta tags | AI deals `sc3` (`CODE`, `.hl`) | `tick` |
| **Cursor path** | A cursor moves and clicks through steps, with a ripple on each click | "Where to find it" (Search Console → …) | AI clicks `sc3` (`#cur3`, `#rip`) | `tick` per click |
| **Type a URL + click** | A URL types into a field, the cursor clicks the button and a ripple spreads | Run a check, try a tool | Black Friday `sc4` (`#typedText`, `#cur4`) | `tick`s, `pop` |
| **Numbered steps → ticks** | Step cards rise in; each number badge turns into a green ✓ | 3-step how-tos | Core update `sc7`, AI deals `sc5` | `tick` per step |
| **Scan checklist** | A scan bar fills while list items tick green one by one | "What gets checked" | Core update `sc5` (`#scanBar`, `#checks`) | `tick`s |
| **Cards dealt from a stack** | Three cards fan out of a pile into a list | Short lists on LinkedIn | AI clicks `sc3L` (`#deck`) | `whoosh` |

## 5. Pagelyt (one scene only)

| Animation | What it looks like | Good for | Where to copy it from | Sound |
|---|---|---|---|---|
| **3D card flip** | A real Pagelyt tool card flips in, then a red ring pulses round the key row | Showing one real result | AI clicks `sc6` (`#bot`, `#ring6`) | `whoosh`, `sting` |
| **Screenshot + ring + tags** | A real report crop slides up, a purple ring pulses on the key line, and tags pop beside it | A real report screen | Black Friday `sc5`, core update `sc6` | `pop` |
| **Checklist rows from alternate sides** | ✕ / ? / ✓ rows slide in from left and right, and failing badges pulse | Report-style summaries | WCAG `sc6` (`#wrows`) | `pop` |

## 6. End card

| Animation | What it looks like | Where to copy it from | Sound |
|---|---|---|---|
| **Logo bounce → headline words → beating pill** | The logo scales in, headline words rise one by one, then the pagelyt.dev pill pops and gently beats | Every reel's last scene (`#endBrand`, `#endH`, `#pill`) | `ding` on the pill |

Keep the end card the same in every reel. It's the brand signature. Only the headline and the one CTA line change.

## 7. The fixed frame (for list reels)

Borrowed from the carousel frame in `brand.md`, for reels that go through a list ("5 things that stop AI from recommending you"):
- **Counter pill, top-right** (inside the safe area, y ≈ 260): `01 / 05` ticks to `02 / 05` with a quick flip each time a new item starts.
- **`@pagelyt` pill, top-left:** fixed, never animated.
- **Same layout for every item:** the item title slams in, its one visual animates (pick from sections 2–4), then everything cross-fades to the next item. Viewers learn the frame once and just follow the middle.
- **Sound:** one `tick` when the counter changes; the usual `sting`/`ding` on the item's beat.
- Keep the counter and pills out of the caption area and the platform UI (stay inside y = 250–1500).

## Always-on accents (use sparingly)

- **Pulse ring:** `box-shadow: 0 0 0 ${8 + 8*Math.sin(u*5)}px` on a highlighted ring or badge.
- **Live dot:** a pink dot breathing on a dark chip ("Black Friday · Fri 27 Nov").
- **Ribbons:** the background ribbons drift slowly. They're handled by reel-base, so there's nothing to add.
- **Edge texture:** a faint dot or ribbon-tail texture on the left and right edges (10–15% opacity), matching the carousel frame. Static, behind everything.
