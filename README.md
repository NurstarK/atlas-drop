# Atlas Drop

A geography merge puzzle. City districts fall onto a world map: group cities into
countries, group countries into continents, and clear the map geographically.

(Formerly "Tetropolis". Renamed and redesigned in Nov 2026 so the game stands on
its own geography mechanic.)

**Play:** https://nurstark.github.io/atlas-drop/

## How it works

Every falling district (a 3- or 5-cell piece) belongs to **one country** — each of its cells is a city
tile (country colour, a real 3-letter city code). Stack them and three things can
happen:

1. **Trade routes** — fill a full row across the map. Worth `40 × tiles + 60 ×
   distinct countries` on the route, more when several open at once.
2. **City merge** — connect **4 or more** cities of the *same country* and they
   collapse into a single **country tile** (its flag on a gold-bordered cell).
   Worth `250 × group size`.
3. **Continent clear** — connect **3 or more** country tiles of the *same
   continent* and the whole group clears. Worth `1000 × tiles`.

After any clear or merge, gravity pulls tiles down and the rules re-check, so
chains **cascade** — and each cascade step doubles its score (×2, ×4, …). Every
score pops up on the board as a floating callout (`+1000`, `CONTINENT!`,
`WORLD TOUR!`), a **×N CHAIN** banner flashes when a cascade runs two or more steps,
and the sidebar **Chain** counter lights up with how deep the combo went.

**Hard drops land with a thump** — a bright flash along the piece's bottom edge, a
thin shock line that spreads from the impact, and a little dust that rises and
fades, weighted by how far the piece fell. It's pure cosmetic juice drawn over
the board: nothing about scoring or where the piece locks changes.

Piece **types** come from a **7-bag randomizer**: the 7 tetrominoes are dealt in
a shuffled order, one bag at a time, so every seven pieces hold each shape exactly
once and you never wait long for the piece you need — Next-queue planning you can
actually rely on. (A piece's *country* is still chosen by its own board-aware
weighting.)

The sidebar **Next** preview shows the upcoming **3 pieces** stacked (next-up on
top), so you can line up merges a few moves ahead. Each preview piece (in **Next**
and **Hold**) carries a faint colour bar under it keyed to its **shape** — the
seven tetrominoes each have a fixed hue — so you can read the upcoming shapes at a
glance even when their country colours are close. It's cosmetic only (the cells
keep their country colour) and can be switched off in **Settings › Type accents**.
Stuck with the wrong piece?
Press **C** to **hold** it in the sidebar and swap in the piece you had stashed —
one swap per piece, so plan it. The held piece keeps its country and comes back
in its spawn orientation.

For the full, exact rules of play — board, pieces, all three clearing mechanics
with precise scoring, cascade multipliers, gravity, leveling, and controls — see
**[RULES.md](RULES.md)**.

The world is 43 countries across 6 continents, coloured by continent hue:

- **Europe** (blues / indigos): Italy, France, Germany, Spain, Portugal, Greece, Belgium, Netherlands, United Kingdom, Russia (European cities)
- **Asia** (reds / oranges): Japan, South Korea, China, India, Thailand, Vietnam
- **North & Central America** (greens): USA, Canada, Mexico, Guatemala, El Salvador, Honduras, Nicaragua, Costa Rica, Panama
- **South America** (teals / cyans): Brazil, Argentina, Colombia, Peru, Chile, Venezuela, Ecuador, Bolivia, Paraguay, Uruguay, Guyana, Suriname
- **Africa** (golds): Nigeria, Egypt, South Africa
- **Oceania** (purples): Australia, New Zealand, Fiji

**Every game deals a rotating roster of 20 countries** (4 from Europe, 4 from
Asia, 3 from each of the others), shown in the sidebar under *This game's
countries*, so each game has a different map while merges stay as reachable as
ever. The Daily Challenge deals the same roster to everyone. Study mode covers
the whole world. City tiles show only the city code (knowing that ROM is Italy is
the game); a country's flag appears once its cities merge. Each game gives the
countries in play clearly distinct shades of their continent's colour.

New pieces spawn weighted toward countries already on the board, so same-country
merges stay reachable.

Level goes up every 8 clears/merges, and gravity speeds up with it.

## Study the world

Open **Study** from the start screen (or from pause / game over) to learn the
geography behind the tiles. Browse every continent, country, and city — each
3-letter code expanded to its real city name (`ROM` → Rome) — or flip on
**Quiz** mode: a shuffled grid of bare codes you click to reveal the city,
country, and continent. The roster is generated from the game's own dataset, so
it always matches what you're playing. Study never touches your game — close it
with **Back** or **Esc** and a paused game resumes exactly where you left it.

## Daily Challenge

Hit **Daily** on the start screen for a deterministic run that's the **same for
everyone** on a given calendar day — the identical sequence of piece types and
countries falls for every player, so the day's scores are comparable. The seed is
just today's local date (`YYYY-MM-DD`): no network, no account, nothing leaves the
page, and a new day is a new puzzle. The piece stream is board-independent (so
your moves can't change what you're dealt) but still favours recent countries so
merges stay reachable; the city labels are cosmetic and stay random. Your best for
the day is kept separately from the endless leaderboard and shown on the start
screen. Endless play stays the default — switch between the two from the start or
game-over screen.

Keep coming back and you build a **🔥 streak** — the number of consecutive days
you've played a Daily, shown on the start screen and when a Daily ends (any run
counts; miss a day and it restarts). When a Daily ends, a **Share result** button
copies a spoiler-free card to your clipboard — the date, your score and level, a
little row of continent-hue squares for the continents you leaned on, and your
streak — ready to paste to a friend. It's clipboard-only (no network), and works
even from a `file://` page.

## Sprint

Hit **Sprint** for a race: reach **10,000 points** as fast as you can. A timer
runs on the board next to your score-vs-goal progress, counting only active play
(paused and backgrounded time don't count). Reach the goal and the run ends with
your finishing time; top out short of it and it's a did-not-finish with no time
recorded. Your **best time** is kept locally, separate from the endless
leaderboard and the Daily record — lower is better. Like the Daily, Sprint always
starts at level 1 so times stay comparable, and like every mode it's switchable
from the start or game-over screen (no mode is a dead end).

## Settings

A **⚙** gear button next to **Study** on the overlays opens a small **Settings**
panel. Toggle the **ghost piece** (the landing-position outline), the
**next-piece ghost** (a fainter second outline showing where the *next* queued
piece would land, **off** by default — a plan-ahead aid), the **merge
hint** (see below), the **merge-ready pulse** (see below), the **grid lines**, the **continent strip** (see below),
the **colourblind markers** (see below), the **new-player hints** (see below),
the **type accents** (the per-shape
colour bars under the Hold / Next preview pieces), the **level-up effects**
(see below), the **resume countdown** (a "3 · 2 · 1" pre-roll over a frozen
board when you unpause, on by default — see below), and the **lock delay**
(a short grace window before a resting piece locks, with a capped move-reset, so
you can still slide or rotate it into a merge slot at the last moment — on by
default; see below), and **key repeat** (hold ← / → to auto-shift and ↓ for a
steady soft drop, a smooth clock-driven DAS/ARR — on by default; see below)
on or off, pick a **board theme** (see below), and set a **starting level (1–10)**
for endless play so veterans can skip the slow open — it takes effect on your next
game, and the Daily Challenge always starts at level 1 so its scores stay
comparable. Every choice is remembered locally (no account, no network); the
toggles only change what's drawn and the starting level only changes where an
endless game begins — nothing about the rules or scoring. Close it with **Back**
or **Esc**.

The **merge-ready pulse** (**on** by default) is a quiet, always-on board cue:
it faintly, slowly outlines any **settled** group that is one tile short of a
clear — 3 orthogonally connected same-country city tiles (in the country's
colour), or 2 adjacent same-continent country tiles (in the continent's hue) —
so "one more here" reads at a glance. Where the *merge hint* lights up the
current piece's landing cells, this watches the board you've already built; it
is drawn much more subtly than the merge hint (thinner, fainter, a smaller glow,
no fill) so the two never compete. It only reads the board each frame and draws —
it never touches the board, score, level, or what falls next. Turn it off here if
you'd rather read the board unaided.

The **continent strip** (desktop only, **off** by default) adds a thin panel
under the country legend that lists, for each continent with merged **country
tiles** on the board, its hue dot and a live count of those tiles — so you can
see at a glance which continent is closest to a three-tile continent clear
(a continent at three tiles is highlighted). It only reads the board and never
touches the score, level, or play; it is hidden on phones, where the one-screen
layout has no room for it.

**Colourblind markers** (**off** by default) help when continent hues are hard
to tell apart: each continent also gets a fixed **shape** — circle (Europe),
triangle (Asia), square (North & Central America), diamond (South America), cross
(Africa), star (Oceania) — drawn in the corner of every merged **country tile**
and mirrored beside each legend row and in the presence strip. The shapes are
plain canvas / SVG primitives (no emoji or font glyphs), city tiles stay
unmarked, and nothing about the rules or scoring changes — it is purely a display
aid so continents read without relying on colour.

The **board theme** picks the board's colour scheme — **Indigo** (default),
**Midnight** (near-black), or **Contrast** (brighter, with stronger grid lines).
It re-tints only the board background, grid lines, and the surrounding panels; the
**continent hues and country colours that do the gameplay colour work never
change**, so tiles, the legend, and the board frame look identical across themes.
The switch is instant (no reload) and purely cosmetic — no rule or scoring changes.

The **level-up effects** (on by default) mark each new level with a one-shot
**LEVEL N** banner, a brief glowing board-edge flash, and a short rising chime
(which follows the music mute, M). They fire only on a real in-run level increase —
never when you begin an endless game at a chosen starting level — and are purely
cosmetic: turn them off here for a quieter climb.

The **merge hint** glows a piece's landing cells whenever hard-dropping it right
now would pay off: a soft glow in the **country's colour** if the drop completes a
four-plus city merge, or in the **continent's hue** if that merge would cascade
into a continent clear. It is a pure look-ahead — the game drops a copy of the
board and runs the same merge/continent checks the real resolve loop uses, so it
never nudges the board, the piece, or your score. Strong help, so it's on by
default; turn it off here for a cleaner challenge. When the glow turns to the
**continent** signal, a short, quiet rising chime plays once — a nudge to look.
It fires only when that opportunity first appears (never every frame, never for
the plain country glow) and follows the music mute (M); switching the merge hint
off silences it with the glow.

The **new-player hints** are two small bubbles that appear the very first time you
start a game, pointing at the **Hold** slot and the **Next** queue. They clear on
your first hold or after about eight seconds and never return once dismissed. They
only point at existing UI — no effect on play — and can be switched off here.

## High scores

End an **endless** run and, if it cracks the **top 10**, you're asked for a name —
your score joins a local leaderboard that greets you on the start screen (and shows
again on game over, your fresh entry highlighted). Scores, levels, and names live
only in your own browser via `localStorage`: no account, no network, nothing leaves
the page. Clear your browser storage and the board of champions starts fresh.
(Daily Challenge and Sprint runs keep their own separate records, so each mode's
results stay comparable.)

Once you hold a high score, an endless run shows it live: a **👑 Best N** ticker
sits in the corner of the board, and a one-shot **👑 NEW HIGH SCORE!** banner
flashes the moment your score passes it (the ticker then reads **New best!**).
It's a read-out only — your run is still recorded at game over as usual.

## Run stats

Every game-over screen opens with a **This run** panel summarising how the run
went: time played (paused and backgrounded stretches don't count), how many
merges, continent clears and rows you pulled off, your single **biggest merge**,
the **deepest cascade** you chained, and your **top continent** (the one you
placed the most cities from). It sits above the high-score table (and the Daily
result), so a finished run always feels earned and gives you a number to beat.
The tallies are just read-outs — they're counted as those events already happen
and never affect scoring or play.

Beside the stats, every game-over screen also shows a small **"How it ended"**
board snapshot — the board exactly as the run finished, drawn the same way as the
pause minimap (city tiles in their country colour, merged countries as a
continent-hue dot). If a new piece couldn't fit, it's outlined where it landed; if
the board overflowed or you won a Sprint, you just see the final board. It's a
read-only picture — it changes nothing.

Below those, a tiny **score-over-time sparkline** charts the *shape* of the run —
whether it was a steady climb or a quiet stretch capped by a late cascade spike.
Your score is sampled every couple of seconds of active play (paused time doesn't
count), and the line ends on your final score. Small coloured pips on the line mark
where the big moments hit — **gold** for a continent clear, **orange** for a deep
(×3+) cascade — so you can see *why* the curve jumped, and the chart is labelled with
your final score and total time. A run too short or flat to chart is simply left out.
Like everything on this panel, it's read-only.

## Best-chain record

The game also remembers the **deepest cascade chain** you've ever pulled off, kept
separately for Endless, Daily and Sprint. The instant a run beats its mode's
record, a lime **🏆 BEST CHAIN ×N** banner celebrates it on the board and the new
record is saved on the spot — a deep chain is an achievement whatever your final
score. The start screen and game-over screen show **"🏆 Best chain: ×N — can you
beat it?"** for the mode, so there's always a personal best to chase. It lives in
`localStorage` like everything else: no account, no network.

## Badges

Eight **achievement badges** unlock as you play — your first city merge (🏙️) and
first continent clear (🌍), a ⚡ **×5 cascade chain**, the 🥉🥈🥇 **25K / 50K /
100K** single-run score clubs, 🏁 **clearing a Sprint**, and 🔥 a **7-day Daily
streak**. Each latches the first time you earn it. An earned/locked badge grid
(with a count) greets you on the start screen and every game-over screen, and a
one-shot **🏅** banner flashes on the board the moment you unlock one mid-run.
Badges only watch the events the game already tracks — they never change a rule —
and, like everything here, they're kept in your own browser's `localStorage`: no
account, no network.

## Music

An original upbeat chiptune loop and subtle merge / continent / row cues (plus a
quiet rising chime when a continent-clear merge hint appears), all
synthesised live with the Web Audio API — no audio files, no network. The music
thickens and nudges faster as you level up (capped), pauses with the game, and
starts only after your first input (browser autoplay rules). Toggle it with the
**M** key or the speaker button in the sidebar; the choice is saved locally.

## Controls

| Key | Action |
| --- | --- |
| ← / → | Move |
| ↑ or X | Rotate |
| ↓ | Soft drop |
| Space | Hard drop |
| C | Hold / swap piece |
| P | Pause |
| R | Restart |
| M | Mute music |
| Esc | Close Study / Settings |

Holding **← / →** auto-shifts the piece — one step, then a short delay, then a
fast repeat (DAS/ARR) — and holding **↓** soft-drops at a steady rate. This runs
off the game's own clock for a consistent feel on any machine and only repeats the
same moves the keys already make (no effect on scoring or the piece sequence). Turn
it off in **Settings › Key repeat** for one step per press.

On a phone or tablet, an **on-screen control pad** appears below the board:
**◀ ▶** to move (press and hold to repeat), **⟳** rotate, **▼** soft drop (hold
to keep dropping), **⤓** hard drop, **⤵** hold, and **⏸** pause/resume. Each
button does exactly what its keyboard key does. You can also play by gesture on
the board — **drag** left/right to move, **tap** to rotate, **swipe down** to
drop (a long swipe or fast flick hard-drops). The board scales to fit the
screen, and desktop keyboard play is unchanged (the pad never shows for a mouse).

Phones that support it get a short **vibration** on each big moment — hard drop,
city merge, continent clear, row clear — with a 📳 on/off toggle beside the mute
button (remembered locally, on by default; silently absent where the browser has
no vibration, e.g. iOS Safari). If the tab or app is backgrounded mid-game (a
call, a lock, an app switch) the game **auto-pauses** so nothing is lost.

When you pause, the overlay shows a small **minimap** of the board — city tiles
in their country colour, merged country tiles as continent-hue dots, and the
piece you were dropping outlined where it sat — so you can re-read the board
after a break before resuming. It's a read-only snapshot (it changes nothing)
and only appears on the pause overlay. Just below it, a quiet **"what's close"**
line reads the board back to you — the continent closest to a clear ("N/3 country
tiles") and the country closest to a merge ("N/4 cities"), the single most-advanced
group of each — so you can spot your best move waiting without counting tiles by
eye. It stays blank when nothing is close, and like the snapshot it only reports
the board, never changes it.

Unpausing runs a brief **"3 · 2 · 1" resume countdown** over the frozen board
(holding the piece until "go") so you're not dropped straight back into live
gravity — it counts as paused time, so your run time and the Sprint clock aren't
affected, and it can be switched off in **Settings › Resume countdown**.

**Lock delay.** When a piece comes to rest on the stack it isn't locked at once —
it gets a short grace window (about half a second) before locking, so you can
still **slide or rotate it into a merge slot at the last moment**. Each move or
rotation while it's resting refreshes the window, but only 15 times per piece, so
nothing can be stalled forever; a **hard drop** always locks immediately. While
the window runs, a faint **fuse cue** in the piece's own colour drains along its
bottom edge (and refills on a move-reset) so you can *see* you still have a beat
to slide it — shown as a static outline instead if your system prefers reduced
motion. It's on
by default — turn it off in **Settings › Lock delay** for an instant lock on
landing. Lock delay changes timing only, never the scoring or the piece order, so
a Daily Challenge plays the same pieces for everyone either way. A **soft drop**
now scores **+1 per row** and a **hard drop** **+2 per row**, so decisive drops
pay a little more.

## Layout & accessibility

- The board scales to the window height (classic three-column layout: score, hold and controls on the left; next queue and continent legend on the right). Canvas buffers are resized to the on-screen size × `devicePixelRatio`, so tiles and city codes stay sharp at any size.
- On a phone the whole game fits **one screen with no scrolling**: a slim score bar on top, **Hold** and **Next** flanking the board, and the control pad below it. The board is sized off both the viewport width and height so it keeps its 10×18 shape and always fits; safe-area insets keep the pad clear of the iOS home indicator and URL bar. The tagline, keyboard list, legend and chain read-out move off the play screen (reachable via the start / pause overlay).
- Text colours meet WCAG AA contrast against the panels; labels and controls use larger type.
- The ghost piece is drawn as a dashed outline in the falling piece's own colour, so the landing spot is easy to see. Turn on **Settings › Next-piece ghost** for a fainter second outline showing where the *next* queued piece would land too — a plan-ahead aid for the larger country roster.
- CSS animations respect the OS "reduce motion" setting.

## Running locally

No build step, no dependencies, no network. Just open `index.html` in a browser
(or serve the folder with any static server).

## Tech

Vanilla HTML, CSS, and JavaScript rendered to a single `<canvas>`. No frameworks,
no external fonts, no runtime network requests.

---

Built autonomously by [Aeon](https://aeon.fun).
