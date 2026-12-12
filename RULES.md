# Atlas Drop — Rules of Play

The formal rules, exactly as `game.js` implements them. Where a detail is
subtle (cascade multipliers, per-column gravity, event counting), this document
describes the **real** behaviour of the code, not an idealized version.

---

## 1. The board and the pieces

- The board is a little world map, **12 columns × 18 rows**, drawn on a single
  `<canvas>` 408×612 px (each cell is 34 px), with latitude/longitude lines every
  3 cells and a dashed equator. The sidebar shows score, level, lines, a **hold** slot
  beside a **Next** preview, and a continent legend.
- Play uses the **7 standard tetrominoes** — I, O, T, S, Z, J, L — in their
  standard orientations.
- **7-bag randomizer:** piece **types** are not drawn uniformly at random. Instead
  the game fills a "bag" with exactly one of each of the 7 tetrominoes in a
  **shuffled order**, deals them one at a time until the bag is empty, then draws a
  fresh shuffled bag. So every aligned group of 7 pieces contains each type exactly
  once, and you never wait more than ~12 pieces for any given type (e.g. the I).
  This makes planning with the Next queue reliable. The shuffle is seeded from the
  Daily stream in **Daily Challenge** mode (so everyone gets the identical type
  sequence); Endless and Sprint shuffle at random. Only the **type** comes from the
  bag — a piece's **country** is still chosen by the weighting in section 2.
- **Next queue:** the game keeps a queue of upcoming pieces and the **Next**
  preview shows the next **2**, stacked top-to-bottom — the piece that spawns next
  on top, the one after it fading back behind it. Pieces are drawn off the **head**
  of the queue as play advances, and a fresh piece is generated onto the **tail**
  (see country assignment in section 2). Seeing three pieces ahead lets you plan
  merges a few moves out. In the **Next** and **Hold** previews each piece also
  carries a faint, fixed colour bar under it keyed to its **shape** (the seven
  tetrominoes each have their own hue), so you can read the upcoming shapes at a
  glance even when their country colours are close. It is a cosmetic aid only —
  the cells keep their country colour — and can be turned off in Settings
  (**Type accents**, section 14).
- A new piece **spawns at the top**, horizontally centred
  (`col = floor((10 − piece width) / 2)`, `row = 0`).
- A **ghost** outline shows where the current piece will land. An optional
  **next-piece ghost** (Settings › Next-piece ghost, **off** by default) adds a
  fainter second outline showing where the *next* queued piece would land if it
  were dropped straight down into the board as it stands now, for players who
  want to plan a move ahead. It is purely a display aid — read-only, drawn weaker
  than the main ghost, and hidden whenever it would overlap the active piece.

### Rotation

- Rotation is **90° clockwise**. There is **no wall kick**: the piece rotates
  only if the rotated shape fits where it currently sits. If it would collide
  with a wall, the floor, or a settled tile, the rotation is simply **ignored**
  (nothing moves). The city codes on the cells rotate together with the shape.

### 1a. Hold

- Pressing **C** puts the current piece into the **hold** slot and brings a piece
  back into play — the piece already in hold, or (the first time, when the slot is
  empty) the piece at the head of the **Next** queue, which then advances as usual.
- **One swap per piece:** after a hold the slot is **locked out** until the
  current piece locks. A second **C** before that lock does nothing. The hold
  preview is **greyed** while it is locked out and returns to full colour once a
  piece locks and the slot reopens.
- A held piece **keeps its country** and comes back at the **spawn position in its
  spawn orientation** (not wherever or however it was rotated when you held it).
- If the piece swapped in cannot fit at the spawn position, that is a top-out and
  the game ends (section 8) — the same rule as any other spawn.
- Holding never changes the board, score, level, or the rules below; it only
  changes **which piece you are placing**.

---

## 2. Countries and continents

Every piece belongs to **one country**. The world is **43 countries across
6 continents**, each continent given a hue family so you can read it at a glance.
City tiles show only their 3-letter city code; the flag appears on a merged
country tile. Each game re-assigns the dealt countries distinct shades within
their continent's hue (the colours listed in the code are defaults):

| Continent | Hue | In play per game | Countries (flag · cities) |
| --- | --- | --- | --- |
| **Europe** | blues / indigos | 4 of 10 | 🇮🇹 Italy (ROM MIL NAP TUR) · 🇫🇷 France (PAR LYO MRS NIC) · 🇩🇪 Germany (BER MUN HAM CGN) · 🇪🇸 Spain (MAD BCN SEV VAL) · 🇵🇹 Portugal (LIS OPO FAO BRG) · 🇬🇷 Greece (ATH SKG HER PTR) · 🇧🇪 Belgium (BRU ANR GNT LGG) · 🇳🇱 Netherlands (AMS RTM HAG UTR) · 🇬🇧 United Kingdom (LON MAN EDI BHX) · 🇷🇺 Russia (MOW LED KZN KUF) |
| **Asia** | reds / oranges | 4 of 6 | 🇯🇵 Japan (TYO OSA KYO NGO) · 🇰🇷 South Korea (SEL BUS INC DAE) · 🇨🇳 China (BEI SHA SHE CHE) · 🇮🇳 India (DEL BOM BLR CCU) · 🇹🇭 Thailand (BKK CNX HKT PYX) · 🇻🇳 Vietnam (HAN SGN DAD HPH) |
| **North & Central America** | greens | 3 of 9 | 🇺🇸 USA (NYC LAX CHI MIA) · 🇨🇦 Canada (TOR MTL VAN OTT) · 🇲🇽 Mexico (MEX GDL MTY CUN) · 🇬🇹 Guatemala (GUA QZT ANT ESC) · 🇸🇻 El Salvador (SAL SMG SNA SOY) · 🇭🇳 Honduras (TGU SAP LCE CHO) · 🇳🇮 Nicaragua (MGA LEO GRN MAS) · 🇨🇷 Costa Rica (SJO ALA CRT LIR) · 🇵🇦 Panama (PTY COL DAV LCH) |
| **South America** | teals / cyans | 3 of 12 | 🇧🇷 Brazil (SAO RIO BSB SSA) · 🇦🇷 Argentina (BUE COR ROS MDZ) · 🇨🇴 Colombia (BOG MDE CLO BAQ) · 🇵🇪 Peru (LIM AQP CUZ TRU) · 🇨🇱 Chile (SCL VAP CCP ANF) · 🇻🇪 Venezuela (CCS MAR VLN BRM) · 🇪🇨 Ecuador (UIO GYE CUE MEC) · 🇧🇴 Bolivia (LPB SRZ CBB SRE) · 🇵🇾 Paraguay (ASU CDE ENC LUQ) · 🇺🇾 Uruguay (MVD PDP STY PDU) · 🇬🇾 Guyana (GEO LIN NAM BAR) · 🇸🇷 Suriname (PBM LEL NNK MOE) |
| **Africa** | golds | 3 of 3 | 🇳🇬 Nigeria (LAG ABJ KAN IBA) · 🇪🇬 Egypt (CAI ALX GIZ LXR) · 🇿🇦 South Africa (JNB CPT DUR PRY) |
| **Oceania** | purples | 3 of 3 | 🇦🇺 Australia (SYD MEL BNE PER) · 🇳🇿 New Zealand (AKL WLG CHC HLZ) · 🇫🇯 Fiji (SUV NAN LBS SVU) |

Russia is placed in Europe and uses only cities west of the Urals (Moscow, St Petersburg, Kazan, Samara), so the continent is unambiguous.

### The roster (which countries are in play)

At the start of every game a **roster of 20 countries** is dealt from the world:
4 from Europe, 4 from Asia, 3 each from North & Central America, South America,
Africa and Oceania (Africa and Oceania are therefore always complete). Only
roster countries spawn during that game; the sidebar legend lists them. Every
continent has at least 3 countries in play, so continent clears (rule C) stay
reachable. In a Daily Challenge the roster is dealt from the day's seed, so
everyone gets the same one; endless games deal a fresh roster each time.

### How a piece is assigned a country

- When a piece is created — at the moment it joins the **tail** of the Next queue
  (section 1) — its country is chosen **at random, but weighted toward countries
  already on the board** at that time. Every country keeps a floor chance to
  appear (so the whole world stays in rotation), and each country gains extra
  weight for every one of its city tiles currently on the board. With a roster
  this large, uniform-random spawns would make same-country clusters — and so the
  ≥4 city merge (rule B) — too rare; the bias pulls new pieces toward countries
  you can still finish merging, while never locking any country out. On an empty
  board the weighting is uniform across the 20 roster countries.
  - **In a Daily Challenge (section 13) this is different:** the country is chosen
    **board-independently** from the day's seeded stream — weighted only toward
    countries that came up recently in that *stream*, never toward the board — so
    the whole piece sequence is identical for every player regardless of how they
    play. City codes stay random either way: they are cosmetic and never affect a
    merge or the score.
- **Every filled cell** of the piece is a **city tile**: the country's colour as
  background, with a city code drawn on top. Each cell picks its code
  **independently at random** from that country's four cities — so a single
  piece's cells often show *different* city codes, but they are all the **same
  country** and the **same colour**.

There are two kinds of tile on the board:

- **City tile** — a single city (country colour, 3-letter code).
- **Country tile** — a merged country (the country's flag on a gold-bordered
  cell). Created by a city merge (rule below).

**Colourblind markers (optional).** Because the game leans on continent **hue**,
**Settings › Colourblind markers** (section 14, default off) draws a fixed
**shape** per continent in the corner of each merged **country tile** — circle
(Europe), triangle (Asia), square (North & Central America), diamond (South
America), cross (Africa), star (Oceania) — and mirrors that shape beside each
legend row and in the continent presence strip, so continents are
distinguishable without relying on colour. City tiles are unmarked (they already
show a code). It is purely a display aid: no rule, score, or tile meaning
changes.

---

## 3. Locking a piece

A piece **locks** when it can no longer move down. Every filled cell is written
to the board as a **city tile**. If any part of the piece locks **above the top
of the board** (row < 0), the game ends (top-out).

**Lock delay** (on by default; **Settings › Lock delay**, section 14): when a
piece comes to rest on the stack it is **not** locked at once — it gets a short
grace window (about half a second) before it locks, so you can still slide or
rotate it into a merge slot at the last moment. Each **move or rotation while it
is resting refreshes the window** ("move reset"), but only **15 times per piece**,
so a piece can never be stalled forever. The **↓ soft drop** does not force a
lock while the grace is running — it only speeds the fall while the piece is
still airborne. A **hard drop** (Space) ignores the grace and locks immediately.
Turn lock delay **off** for the classic feel: a piece then locks the instant it
can no longer move down (and ↓ at the floor locks it at once).

While a piece is resting in its grace window, a faint **fuse cue** in the piece's
own country colour runs along its bottom edge and **drains** as the window counts
down (refilling whenever a move/rotate resets it) — a quiet sign that you can
still slide it before it sticks. It is purely a visual overlay. If your system is
set to **reduce motion**, the cue is shown as a static outline instead, with no
draining animation.

Lock delay changes **timing only** — never the board, the scoring, the piece
sequence, or the top-out/cascade rules — so a Daily Challenge plays out the same
pieces for everyone regardless of the setting.

After a lock, the board is **resolved** (section 5). Then the piece at the
**head** of the Next queue becomes the current piece and a fresh piece is
generated onto the queue's **tail**. If the new current piece **collides the
moment it spawns**, the game ends.

---

## 4. The three clearing mechanics

All three are evaluated by the board-resolve loop (section 5). Connectivity is
always **orthogonal** (4-connected: up/down/left/right — never diagonal).

### Rule A — Trade route (row clear)

- Any **completely full row** (all 12 cells non-empty) is a trade route and clears. Country tiles
  count as filled cells, so they help complete rows.
- **Score** (before the cascade multiplier):

  `(40 × tiles on the cleared rows + 60 × distinct countries on them) ×
  (1 + 0.5 × (rows cleared at once − 1))`, rounded. A route that crosses many
  different countries is worth more than one built from a single country.
  Clearing **3 or more** rows at once shows a `WORLD TOUR!` callout.

- `lines` increases by the number of rows cleared.

### Rule B — City merge (≥ 4 same-country cities)

- Any orthogonally-connected group of **4 or more city tiles of the same
  country** collapses into **one country tile**.
- The country tile appears at the group's **lowest-leftmost** cell (greatest row;
  on a tie, smallest column). Every other cell in the group becomes empty.
- **Score:** `250 × group size` (before the cascade multiplier). A 4-cell merge
  scores 1000, a 5-cell merge 1250, and so on.
- **All** qualifying merge groups on the board are collapsed in the same pass.

### Rule C — Continent clear (≥ 3 same-continent country tiles)

- Any orthogonally-connected group of **3 or more country tiles of the same
  continent** clears entirely (all cells become empty). Different countries
  count together as long as they share a continent.
- **Score:** `1000 × tiles cleared` (before the cascade multiplier). The total is
  summed across every qualifying continent group resolved in that pass.

### Merge-ready pulse (a read-only "one more here" cue)

While you play, the board quietly points out groups that are **one tile short of
a clear**, so you can spot the opportunity without counting by eye:

- **3 orthogonally-connected city tiles of the same country** (one short of the
  rule B merge) get a faint, slow-breathing outline in that **country's colour**.
- **2 orthogonally-adjacent country tiles of the same continent** (one short of
  the rule C clear) get a fainter pulse in that **continent's hue**.

This is purely a view aid: it reads the settled board each frame and only draws —
it never changes the board, the score, the level, or what falls next. It is kept
deliberately **much subtler** than the active **Merge hint** (§14), which lights
up the *current piece's* landing cells, so the two never compete. Turn it off
under **Settings › Merge-ready pulse** (it is on by default).

---

## 5. Gravity and cascades

After each lock the board is resolved in a loop (capped at 500 passes as a safety
guard). Each pass does, **in this order**:

1. **Column gravity.** Every tile falls straight down to the lowest empty cell in
   its own column; each column is independently packed to the bottom. This means
   **overhangs do not survive** — if a piece locks with a cell hanging over empty
   space, that cell drops on the next pass. Columns are always bottom-packed.
2. **Check the three mechanics, in strict priority:**
   - First, **city merges** (rule B). If any fire, apply them and start a new pass.
   - Otherwise, **continent clears** (rule C). If any fire, apply them and start a
     new pass.
   - Otherwise, **classic row clears** (rule A). If any fire, apply them and start
     a new pass.
   - Otherwise the board is **stable** and the loop ends.

Only **one category** runs per pass — whichever has priority among those that
match — so merges always resolve before continent clears, which resolve before
row clears.

### Cascade multiplier

Each pass carries a score multiplier of **×2^(pass number)**, counting the first
pass as pass 0:

| Pass | Multiplier |
| --- | --- |
| 1st (the initial resolution) | ×1 |
| 2nd | ×2 |
| 3rd | ×4 |
| 4th | ×8 |
| … | … |

So the **first** set of clears/merges scores at face value, and every **further
cascade step** that it triggers doubles again. All three scoring rules (A, B, C)
are multiplied by the current pass multiplier.

Each scoring pass pops a floating **score callout** up from its focal cell
(`+1000`, `CONTINENT! +…`, `ROUTE +…`, `WORLD TOUR! +…`). When a single resolution runs **two or
more** scoring passes, a **×N CHAIN** banner flashes on the board and the
sidebar **Chain** counter lights up with the depth reached. These are purely
cosmetic read-outs of the scoring above — they change no score, event, or
mechanic.

### Hard-drop impact

A **hard drop** (Space, or the ⤓ touch button) that actually falls at least one
row lands with a short **impact flash**: a bright line along the piece's bottom
edge, a thin shock line that spreads out from where it hit, and a few dust specks
that rise and fade. A longer slam reads a little heavier than a short tap. A hard
drop with nowhere to fall (the piece is already resting) shows nothing. Like the
score callouts and the chain banner, this is a **purely cosmetic overlay** drawn
on top of the board — it changes no score, event, level, or tile, and never
affects where or how the piece locks.

### Best-chain record

The game remembers your **deepest cascade chain** ever reached, kept separately
for each mode (Endless, Daily, Sprint) in your browser's local storage — no
network, nothing leaves the page. The moment a resolve sets a **new record** for
the mode you're playing, a lime **🏆 BEST CHAIN ×N** banner celebrates it
(below the ×N CHAIN banner) and the record is saved immediately — a deep chain
counts whatever your final score is. The start screen and the game-over screen
show **"🏆 Best chain: ×N — can you beat it?"** for the mode so you always have a
target to chase. This is a read-out only: it never changes a score, an event, or
any mechanic.

### Best-score chase (Endless)

During an **Endless** run — only when you already hold a high score (see §12) —
a small **👑 Best N** ticker sits in the top-right corner of the board, showing
the #1 score you're chasing. The instant your live score passes it, a one-shot
**👑 NEW HIGH SCORE!** banner flashes and the ticker flips to **👑 New best!**
for the rest of the run. Daily and Sprint have their own records, so the ticker
never appears in those modes (Sprint shows its timer and goal there instead).
This is a read-out only — it reads the saved high-score table but never writes
it (your run is still recorded at game over, exactly as before) and changes no
score, event, or mechanic.

---

## 6. Leveling and gravity speed

- An **event** is counted for: each city merge group, each continent-clear group,
  and each row cleared (a 3-row clear counts as 3 events). Soft/hard drops do not
  count as events.
- **Level = 1 + floor(total events / 8)** — i.e. the level rises every 8 events.
- Gravity interval = **max(90, 800 − (level − 1) × 65)** milliseconds. Level 1
  drops every 800 ms; each level shaves 65 ms, down to a floor of 90 ms.
- **Starting level (endless only).** By default a game starts at level 1, but
  **Settings** (section 14) lets endless play begin at a chosen level **1–10** so
  veterans can skip the slow open. Starting at level *N* simply seeds the event
  count to `(N − 1) × 8` — the exact value the formula above maps to level *N* —
  so the level reads right from the first piece and keeps climbing the same way.
  It changes nothing else about scoring or the mechanics. A **Daily Challenge
  always starts at level 1** regardless of this setting, so the day's scores stay
  comparable.

### Level-up celebration

Reaching a **new level** mid-run is marked: a one-shot **LEVEL N** banner flashes
on the board, the board edge glows briefly, and a short rising chime plays (it
follows the music **mute** toggle, M). It fires only on a genuine in-run level
increase — never a boot-time jump when you begin at a chosen endless starting
level — and if a single big cascade jumps several levels it shows the new level
once. This is purely a cosmetic read-out of the leveling above: it changes no
score, event, level, or mechanic, and it can be turned off in **Settings ›
Level-up effects** (section 14).

---

## 7. Scoring summary

All clear/merge scores below are **multiplied by the cascade multiplier** of the
pass that produced them (section 5).

| Action | Points |
| --- | --- |
| Soft drop (↓) | +1 per row dropped |
| Hard drop (Space) | +2 per row fallen |
| Automatic gravity drop | 0 |
| Trade route (row clear) | (40 × tiles + 60 × distinct countries) × (1 + 0.5 × (rows − 1)) |
| City merge | 250 × group size |
| Continent clear | 1000 × tiles cleared |

---

## 8. Start screen, pause, restart, and game over

- **Start screen:** on load the board is ready but **nothing falls and the
  music is silent** until the player chooses to begin. The start overlay offers
  **Play** (begin endless play), **Daily** (today's Daily Challenge, section 13),
  **Sprint** (a race to a score goal, section 15), and **Study** (open the
  geography reference, section 11), and shows today's Daily best. Pressing
  **Enter** or **Space** also begins (endless) play.
- **Pause (P):** toggles pause. While paused, gravity stops and a "Paused"
  overlay shows "Press P to resume." The keys that act while paused are **P**
  (resume) and **R** (restart); the paused overlay also offers **Study**.
  - **Board snapshot:** the paused overlay shows a small, non-interactive
    **minimap** of the current board — city tiles as their country colour,
    merged country tiles as a continent-hue dot, and the piece you were dropping
    outlined where it sat — so after stepping away you can re-read the situation
    before resuming. It is a read-only snapshot drawn fresh each time you pause;
    it changes nothing and appears only on the pause overlay.
  - **What's close:** below the snapshot the pause overlay adds a quiet "best
    move waiting" line read live from the board — the **continent closest to a
    clear** (its hue dot + "N/3 country tiles", "one more clears" when it's a
    single adjacency away) and the **country closest to a merge** (its colour dot
    + "N/4 cities", "one more merges" at three), picking the single most-advanced
    group of each via the same connectivity check the clear rules use (section 2
    and 3). It stays blank when nothing is at least two tiles along, so it never
    nags. Read-only and pause-only — it reports the board, never changes it.
  - **Resume countdown:** when you unpause (**P**, the **⏸** button, or returning
    from an auto-pause), the board stays frozen while a large **"3 · 2 · 1"**
    counts down over it (about 0.6 s per number), then gravity resumes — so you
    aren't dropped straight back into live play after a break. The piece is
    **held** during the count: movement, rotation and drops are ignored until
    "go" (pressing **P** again simply re-pauses). The countdown is treated as
    paused time, so it never counts toward your run time or the Sprint clock. It
    is **on** by default and can be turned off in **Settings › Resume countdown**
    (section 14) for players who want to resume instantly. The countdown is
    purely a pre-roll — it changes no score, event, level, or mechanic.
- **Auto-pause:** if the tab or app is **backgrounded** mid-game (a phone call,
  the screen locking, or switching apps), the game pauses itself so nothing is
  lost. It only ever pauses — coming back to the tab leaves it paused until you
  resume, so a game you paused by hand is never resumed for you.
- **Restart (R):** restarts immediately, at **any** time — mid-game, paused, or
  on the game-over screen. Everything resets: empty board, score 0, level 1,
  lines 0, a fresh current piece and a full Next queue.
- **Game over:** triggered by a top-out (a piece locking above the board) or a
  new piece colliding the instant it spawns. A "Game Over" overlay shows your
  score and level and offers **Play again** plus **Study**. (A **Sprint** that
  reaches its goal instead ends with a "Sprint Clear!" overlay and your time —
  section 15.)
  - **How it ended:** every game-over overlay (endless, Daily, Sprint) shows the
    same read-only board snapshot, captured at the moment the run ended — a quiet
    "here's how it ended" picture beside the run stats, drawn the same way as the
    pause minimap (city tiles in their country colour, merged country tiles as a
    continent-hue dot). When a new piece couldn't be placed, that piece is drawn
    outlined where it landed; when the board itself overflowed or a Sprint was
    won, only the final board is shown. It changes nothing.
- The overlay's **primary button** (Play / Restart / Play again) always begins a
  fresh game **in the current mode** — endless from the start screen, or the mode
  you were just playing on pause / game over. On the start and game-over screens
  **two mode buttons** beside it offer the other two of the three modes
  (**Endless**, **Daily**, **Sprint**), so no mode is a dead end. Pressing **R**
  likewise restarts the current mode. The **Study** button opens Study without
  disturbing the game underneath, and the **⚙** gear button beside it opens
  **Settings** (section 14).
- **Run stats:** the game-over overlay (endless, Daily *and* Sprint) opens with a **This
  run** panel: time played (paused/backgrounded time excluded), total merges,
  continent clears and rows cleared, the biggest single city merge (in tiles),
  the deepest cascade chain reached, and the run's most-used continent (by city
  tiles placed). These are read-only tallies counted as the events happen — they
  never affect scoring, events, level, or the board. The panel appears only on
  game over, never on pause or the start screen.
  - **Run recap sparkline:** below the stats, a small **score-over-time** line
    chart shows the *shape* of the run — a steady climb or a late cascade spike.
    Your score is sampled every ~2 seconds of active play (paused/backgrounded
    time excluded, same clock as "time played"), and the line ends exactly at
    your final score. It is read-only — just a picture of the score you already
    earned — and, like the stats, appears only on game over (all three modes),
    never on pause or the start screen. A run too short or flat to chart (an
    instant top-out, or no points scored) simply omits it. Small coloured **pips**
    on the line mark where the big moments landed: a **gold** pip where a continent
    clear happened, an **orange** pip where a deep (×3+) cascade chain hit — so the
    curve shows *why* it spiked. The chart is labelled with your **final score**
    (top-left) and the **total time** (bottom-right), so it reads as a real mini-chart.
- The **high-score table** (section 12) is shown on the start and game-over
  screens, and a run that makes the top 10 is named on game over. The pause
  overlay stays clean — no table, no name entry.

---

## 9. Controls

| Key | Action |
| --- | --- |
| ← / → | Move left / right |
| ↑ or X | Rotate (clockwise, rotate-if-fits) |
| ↓ | Soft drop (+1 point per row) |
| Space | Hard drop (+2 points per row) |
| C | Hold / swap piece (section 1a) |
| P | Pause / resume |
| R | Restart |
| M | Mute / unmute music |
| Esc | Close Study or Settings (when one is open) |

**Key repeat (auto-shift).** Holding **← / →** moves the piece once, then — after
a short delay (DAS, ~150 ms) — auto-repeats at a fast rate (ARR, ~40 ms) until you
let go, so sliding a piece across the board is smooth instead of relying on the
OS's own uneven key-repeat. Holding **↓** soft-drops at a steady rate (~40 ms per
row) the same way. This is driven by the game's own clock, so the feel is the same
on every machine, and it only ever performs the same moves the keys already do —
it changes nothing about scoring, the piece sequence or the rules. It can be turned
off in **Settings › Key repeat** (section 14), which falls back to one step per key
press. (The touch pad has always had its own equivalent auto-repeat — see below.)

While **Study** or **Settings** (section 14) is open it owns the keyboard:
**Esc** closes it and every other key is ignored, so the game underneath never
moves.

### Touch controls

On touch devices (a coarse pointer, or any device that fires touch events) the
game shows an **on-screen control pad** below the board and swaps the keyboard
list above for a short gesture tip. Desktop keyboard play is unchanged — the pad
never appears for a fine pointer (mouse).

Every pad button triggers the **same** action as its keyboard key — the pad adds
no new game rules:

| Button | Action | Same as key |
| --- | --- | --- |
| ◀ / ▶ | Move left / right — press and hold to repeat (like keyboard auto-shift) | ← / → |
| ⟳ Rotate | Rotate the piece | ↑ or X |
| ▼ Soft | Soft drop — press and hold to keep dropping | ↓ |
| ⤓ Drop | Hard drop | Space |
| ⤵ Hold | Hold / swap piece (section 1a) | C |
| ⏸ Pause | Pause / resume | P |

The move and soft-drop buttons auto-repeat only while held (a short delay, then
a steady repeat) and stop the instant you lift your finger, so a press can never
leave the piece sliding. The pad uses pointer events (no tap delay) and
`touch-action: manipulation` so it never zooms the page.

The board **also** still accepts gestures as an alternative:

| Gesture | Action |
| --- | --- |
| Drag left / right | Move the piece column by column (as you drag) |
| Quick tap | Rotate |
| Short swipe down | Soft drop (one cell) |
| Long swipe / fast flick down | Hard drop |

The pad's gameplay buttons and the board gestures only act during live play —
while an overlay (start, game over) or Study is on screen they do nothing; the
Pause button is the one exception, so a phone player can resume without a
keyboard. The board uses `touch-action: none`, so gestures never scroll or zoom
the page (and never trigger the long-press menu or text selection), and the
canvas scales to fit the screen while keeping its exact 10×18 shape.

### Vibration (haptics)

On a touch device whose browser supports the Vibration API, the game gives a
short **vibration** on the big moments — a hard drop, a city merge, a continent
clear, and a row clear — so play *feels* responsive in the hand. A **vibration
toggle** (📳 / 📴) sits next to the mute button and is remembered via
`localStorage`; it is on by default. On hardware or a browser without vibration
(for example iOS Safari) the feature silently does nothing and the toggle is
hidden. Vibration is purely feedback — it never changes the score, rules, or
anything on the board.

### Phone layout (one screen, no scrolling)

On a portrait phone the whole game fits **one screen with no scrolling**: a slim
score / level / lines bar sits above the board, the **Hold** and **Next** strips
flank the board on the left and right, and the control pad sits below it. The
board is sized to the larger of what fits the width (beside the flanks) and the
height (below the bar and above the pad), always keeping its exact 10×18 shape.
The tagline, keyboard-controls list, Daily badge, chain read-out and continent
legend are taken off the play screen (the on-board **×N CHAIN** banner, the pad's
own labels and the start / pause overlay carry that information). Safe-area insets
keep the pad clear of the iOS home indicator and the URL bar. Desktop keeps its
three-column layout unchanged.

---

## 10. Music & sound

The game plays an original chiptune loop and short sound cues, synthesised live
with the Web Audio API — there are no audio files and no network requests. Audio
is created only **after the first user gesture** (a keypress, the Play button, or
the speaker button), to respect browser autoplay rules.

- The loop grows busier and nudges slightly faster as the **level** rises (an
  extra percussion or arpeggio layer every couple of levels, and a small tempo
  increase, both capped). It sits quietly under the game, not over it.
- Subtle cues play on a **city merge**, a **continent clear**, and a **row clear**,
  plus a short rising chime the moment a **continent-clear merge hint** appears
  (section 14).
- **Mute** with the **M** key or the speaker button in the sidebar; the setting is
  remembered via `localStorage`. Music **pauses** when the game is paused and on
  game over, and resumes when you unpause or restart.

Sound never affects gameplay, scoring, or the rules above.

---

## 11. Study mode

**Study** is a geography reference and self-quiz you can open from the start
screen, the pause overlay, or the game-over overlay (the **Study** button on
each). It is purely informational — opening or closing it **never** touches the
board, score, level, or pause state, so leaving Study returns you to **exactly**
where you were: a paused game stays paused with the board intact.

- **Browse** (default): every continent → country → city, drawn from the same
  dataset the game plays with. Each 3-letter code is shown next to the real city
  it stands for (e.g. `ROM` → Rome, `GIZ` → Giza).
- **Quiz** (toggle): a shuffled grid of bare city codes. Click a code to reveal
  its city, flag, country, and continent — then test yourself on the next one.
- Close Study with the **Back** button or the **Esc** key.

Study never affects gameplay, scoring, or the rules above.

---

## 12. High scores

A **local top-10 high-score table** is kept in the browser's `localStorage` —
there is no account and no network, so the table lives only in your own browser.

- **Recording a run:** when a game ends, if its score is **greater than 0** and
  high enough to make the **top 10** (either the table isn't full yet, or the
  score beats the lowest kept score — a tie with the lowest does **not** qualify),
  the game-over screen asks for a **name** (up to 12 characters; left blank it is
  saved as `YOU`). On save, the table appears with your new entry highlighted.
- **Showing the table:** it is displayed on the **start screen** (a friendly
  empty state before anyone has scored) and on an **endless game-over screen**.
  The **pause** overlay never shows it, and a **Daily Challenge** game over shows
  the day's best (section 13) instead of this table.
- Each entry stores the name, score, level reached, and date. Only the best 10
  are kept. Clearing browser storage resets the table.
- **Only endless runs** are recorded here. Daily Challenge runs are kept
  separately (section 13) so the two leaderboards stay comparable.
- **Chasing it live:** during an endless run, once you hold a score here, the #1
  score is shown as a **👑 Best N** ticker on the board and a **👑 NEW HIGH
  SCORE!** banner flashes the moment you pass it (section 5, *Best-score chase*).

The high-score table is purely a record of past runs — it never affects
gameplay, scoring, or the rules above. If `localStorage` is unavailable (for
example opening the file directly in a browser that blocks storage), the game
still plays normally; scores just aren't remembered between sessions.

---

## 13. Daily Challenge

The **Daily Challenge** is a deterministic run everyone shares on a given calendar
day: the exact same sequence of piece **types** and **countries** falls for every
player, so the day's scores are directly comparable. Start it with the **Daily**
button on the start screen (or the mode button on a game-over screen); endless
play stays the default.

- **The seed is the date.** The piece stream is generated by a small
  pseudo-random generator seeded from today's **local date** (`YYYY-MM-DD`) — no
  network, no account, nothing leaves your browser. Everyone who plays on the same
  day gets the same stream; a new day is a new seed, and restarting the day
  (**R**, Play again) replays the same stream from the start.
- **Board-independent pieces.** Unlike endless play, the challenge's country
  choice does **not** look at your board (section 2) — it is a pure function of
  the seed, so two players making different moves still receive the same pieces.
  It is still weighted toward recently-seen countries (from the shared stream, not
  the board) so merges stay reachable. **City codes are cosmetic and stay random**
  — they never affect a merge or the score, and leaving them random means holding
  or swapping a piece can't knock your stream out of sync with anyone else's.
- **Everything else is identical to endless play:** the board, the three clearing
  mechanics, cascades and multipliers, leveling, gravity speed, controls, hold,
  and the Next queue all behave exactly as described above.
- **Today's best.** Your best Daily score for the day is kept under its own
  `localStorage` record — **separate** from the endless high-score table
  (section 12) — and shown on the start screen and on a Daily game over. It is
  **day-aware**: a best from an earlier day doesn't carry over; each day starts
  fresh. A sidebar badge (**🗓 Daily · DATE**) marks a Daily run while you play.
- **Daily streak.** The same record tracks a **🔥 N-day streak** — the number of
  consecutive calendar days you have played a Daily (any finished run counts, not
  only a new best). Playing again the same day doesn't change it; playing the next
  day adds one; missing a day breaks it (your next play restarts at 1). The streak
  shows on the start screen and on a Daily game over, and — like everything else —
  lives only in your browser's `localStorage`.
- **Share result.** A Daily game over adds a **Share result** button that copies a
  short, spoiler-free text card to your clipboard: the date, your final score and
  level, a tiny row of continent-hue squares for the continents your run leaned on
  (🟦 Europe · 🟥 Asia · 🟩 N. America · 🟧 S. America · 🟨 Africa · 🟪 Oceania —
  the squares approximate each continent's colour and reveal *nothing* about the
  board), your streak, and the play link. It uses only the clipboard — no network,
  nothing leaves your device — and falls back to a hidden-textarea copy so it works
  from a `file://` page too.

The Daily Challenge changes only *which* pieces fall and where the score is
recorded — it never changes the rules, scoring, or mechanics above.

---

## 14. Settings

A small **Settings** overlay opens from the **⚙** gear button next to **Study**
on the start, pause, and game-over overlays. It holds the options below, all
remembered in `localStorage` (so they survive reloads; if storage is blocked,
for example on a `file://` page, the game still plays and just doesn't remember
them). Close it with **Back** or the **Esc** key — like Study, it layers on top
and never disturbs the game underneath.

| Option | Default | Effect |
| --- | --- | --- |
| **Ghost piece** | On | Show (or hide) the dashed landing-position outline. |
| **Next-piece ghost** | Off | Add a fainter second outline showing where the **next** queued piece would land on the board as it stands now, so you can plan a move ahead. Read-only; hidden when it would overlap the active piece. See section 1. |
| **Merge hint** | On | Glow the piece's landing cells when a hard drop *right now* would complete a city merge (rule B) — or cascade into a continent clear (rule C). See below. |
| **Merge-ready pulse** | On | Faintly outline any **settled** group one tile short of a clear — 3 same-country cities, or 2 same-continent country tiles — so "one more here" reads at a glance. Read-only and subtler than the Merge hint. See section 4. |
| **Grid lines** | On | Show (or hide) the faint lines between board cells (the board background is unchanged either way). |
| **Continent strip** | Off | *Desktop only.* Show a live, read-only count of each continent's **country tiles** on the board, so you can see which continent is near a continent clear. See below. |
| **Colourblind markers** | Off | Draw a fixed **shape** per continent on each merged **country tile** (and beside the legend and presence rows) so continents read without relying on hue. See below. |
| **Board theme** | Indigo | Pick the board's colour theme: **Indigo** (default), **Midnight** (near-black), or **Contrast** (brighter, stronger grid). See below. |
| **New-player hints** | On | Show the one-time **Hold** and **Next** coachmarks on your first game (see below). |
| **Type accents** | On | Draw a faint, fixed per-**shape** colour bar under each piece in the **Hold** / **Next** previews, so the upcoming shapes read at a glance even when their country colours are close. Purely cosmetic — the cells keep their country colour. |
| **Level-up effects** | On | Play the **LEVEL N** banner, the board-edge flash, and the short chime each time you reach a new level (section 6). Purely cosmetic / audio. |
| **Resume countdown** | On | Show a **"3 · 2 · 1"** count over a frozen board when you unpause, holding the piece until "go", before gravity resumes (section 8). Treated as paused time. |
| **Lock delay** | On | Give a resting piece a short grace window before it locks, with a capped move-reset, so you can slide or rotate it into a merge slot at the last moment (section 3). A faint draining **fuse cue** marks the window while it runs (static outline under reduced-motion). Off = instant lock on landing, no cue. Timing only — Daily stays deterministic. |
| **Key repeat** | On | Hold **← / →** to auto-shift the piece (a short delay, then a fast repeat — DAS/ARR) and hold **↓** for a steady soft drop, driven by the game's own clock for a consistent feel (section 9). Off = one step per key press (classic). Timing only — it changes no scoring, rule or piece sequence. |
| **Starting level** | 1 | Endless play may begin at level **1–10** (section 6). Applies to your **next** game. Daily always starts at level 1. |

**Merge hint.** While a piece falls, the game looks ahead to where it would land
and glows those landing cells when the drop would score a clear: a breathing glow
in the **country's colour** if it would complete a ≥ 4 city merge, or in the
**continent's hue** (a stronger signal) if that merge would in turn cascade into a
continent clear. The look-ahead is a pure read — it drops a *copy* of the board
and runs the very same merge / continent checks the resolve loop uses (section 5),
so it never touches the real board, score, or the piece. It is a strong strategic
aid, so it defaults on but can be turned off here for a purer challenge.

When the hint turns to the **continent-hue** signal (a drop that would reach a
continent clear), a short, quiet rising chime plays **once** the moment that
opportunity appears — a nudge to look. It fires only on the change *into* a
continent hint, not every frame and never for the plain country-colour merge
glow, and it follows the music **mute** toggle (M). Turning the Merge hint option
off silences it along with the glow.

**Merge-ready pulse.** Where the Merge hint reacts to the *current piece*, the
merge-ready pulse watches the **settled board**: it faintly, slowly breathes an
outline around any group that is one tile short of a clear — 3 orthogonally
connected same-country city tiles (in the country's colour), or 2 adjacent
same-continent country tiles (in the continent's hue) — so you can see "one more
here" at a glance. It is a pure read of the board each frame (it never touches the
board, score, level, or what falls next) and is drawn deliberately **much weaker**
than the Merge hint — thinner line, lower opacity, a smaller glow, no fill, and a
slower breath — so the two cues never compete. It defaults **on**; turn it off
here if you'd rather read the board unaided. See section 4.

**Continent strip.** A thin panel that appears under the country legend on the
right sidebar (desktop only — the phone one-screen layout has no room for it, so
it is hidden there). For every continent that currently has at least one merged
**country tile** on the board, it shows the continent's hue dot, its name, and a
count of those country tiles; a continent reaching **3** tiles is highlighted,
since a continent clear (rule C) is then one adjacency away. It is a pure read of
the board — it never touches the board, score, events, or level — and refreshes
as merges and clears change the board. It is a strategic aid, so it defaults
**off**; turn it on here to plan continent clears at a glance.

**Colourblind markers.** The game uses each continent's **hue** to tell
continents apart, which is hard when some of those hues are close for a
colourblind player (Europe's blues vs South America's teals, Asia's reds vs
Africa's golds). Turn this on and each continent also gets one fixed, simple
**shape** — **circle** Europe, **triangle** Asia, **square** North & Central
America, **diamond** South America, **cross** Africa, **star** Oceania — drawn in
the corner of every merged **country tile**, and mirrored beside each legend row
and each continent in the presence strip. The shapes are drawn with plain
canvas / SVG primitives (never an emoji or font glyph, which render
inconsistently). City tiles are left unmarked — they already show a readable
code. It is a pure display aid: read-only with respect to the board, score,
events and level, so no rule, scoring, or tile meaning changes. Defaults **off**.

**Board theme.** Choose the board's look: **Indigo** (the default deep-indigo
night), **Midnight** (a near-black board for a darker, calmer table), or
**Contrast** (a brighter board with stronger grid lines for readability). The
theme swaps **only** the board's background gradient and grid lines, plus the
tint of the surrounding panels — the **continent hues and country colours, which
do the actual gameplay colour work, never change**, so every tile, the legend,
and the board's continent-hue frame read exactly the same in all three themes.
The choice applies instantly (no reload) and is remembered locally. It is purely
cosmetic: no rule, scoring, or difficulty changes with the theme.

**New-player hints.** The very first time you start a game, two small dismissible
bubbles point at the parts of the sidebar a new player is most likely to miss —
the **Hold** slot (*Press C / tap Hold to stash a piece*) and the **Next** queue
(*3 pieces ahead — plan your merges*). They appear when play begins and disappear
on your first hold or after about eight seconds, and are **never shown again**
once dismissed (a flag is remembered in `localStorage`). They are view-only — they
only point at existing UI — and can be switched off here before they ever appear.

Every option is purely a **display or starting-condition** preference: the ghost,
merge-hint, grid, continent-strip, colourblind-marker, new-player-hint,
type-accent, level-up-effect, and resume-countdown toggles only affect what is
drawn or played (or how a run resumes), and the starting level only seeds the
level a new endless game begins at (section 6).
Settings never changes the board, the three clearing mechanics, cascades, scoring,
or the running of a game.
While Settings is open it owns the keyboard (Esc closes it; other keys are ignored)
and touch gestures are suspended, so the game underneath never moves.

---

## 15. Sprint mode

**Sprint** is a race: reach a fixed score goal — **10,000 points** — as fast as
you can. Start it with the **Sprint** button on the start screen (or on a
game-over screen); endless play stays the default.

- **The clock.** A timer runs on the board (top-left) alongside your
  score-vs-goal progress (top-right). It counts only **active play time** — the
  same segmented clock the run-stats panel uses, so time spent **paused** or with
  the tab **backgrounded** (section 8) does not count against you.
- **Winning.** The instant your score reaches 10,000, the run ends with a
  **"Sprint Clear!"** overlay showing your finishing time. Reaching the goal is
  the only way to win; the soft/hard-drop points you earn on the way count toward
  it. Crossing the goal takes priority over the *next* piece failing to spawn —
  but a piece that overflows the top as it locks is a top-out all the same.
- **Topping out.** If the board fills before you reach the goal, the run is a
  **did-not-finish**: a "Game Over" overlay shows how far you got (e.g. *Topped
  out at 4,200 of 10,000*) and **no time is recorded**.
- **Best time.** Your fastest clear is kept under its own `localStorage` record
  — **separate** from the endless high-score table (section 12) and the Daily
  record (section 13) — and shown on a Sprint game over. **Lower is better**, and
  only a run that actually reached the goal sets it.
- **Everything else is endless play.** The board, the three clearing mechanics,
  cascades and multipliers, leveling and gravity speed, controls, hold, and the
  Next queue all behave exactly as described above — pieces are drawn at random
  (not from the Daily's shared seed). Like the Daily, a Sprint **always starts at
  level 1** (ignoring the endless *Starting level* setting, section 14) so times
  stay comparable. A sidebar badge (**🏁 Sprint**) marks a Sprint run.

Sprint changes only *when the run ends* (and where the time is recorded) — it
never changes the rules, scoring, or mechanics above.

## 16. Achievement badges

**Badges** are milestones you unlock over time. Each one latches the first time
you earn it and is kept forever under its own `localStorage` record — separate
from the high-score table (section 12), the Daily record (section 13), the
Sprint best time (section 15) and the best-chain record (section 5). They are
purely a reward: earning a badge never changes the board, the score, or any
rule.

There are eight:

| Badge | How you earn it |
|---|---|
| 🏙️ **City Planner** | Complete your first city merge (section 4). |
| 🌍 **Continental** | Clear your first continent (section 4). |
| ⚡ **Chain Reaction** | Reach a **×5** cascade chain in a single drop (section 5). |
| 🥉 **25K Club** | Score **25,000** in a single run. |
| 🥈 **50K Club** | Score **50,000** in a single run. |
| 🥇 **100K Club** | Score **100,000** in a single run. |
| 🏁 **Sprinter** | Clear a **Sprint** — reach the goal (section 15). |
| 🔥 **Regular** | Reach a **7-day Daily streak** (section 13). |

- **Where they show.** An earned/locked badge grid (with a count, e.g. *Badges
  (3/8)*) appears on the **start screen** and on **every game-over overlay**
  (endless, Daily, and Sprint). It is not shown while a game is paused or in
  progress. Locked badges show a 🔒 and their name so you know what to chase.
- **Unlock banner.** The moment you earn a badge mid-run, a one-shot
  **🏅 \<badge\>** banner flashes on the board, stacked clear of the cascade,
  best-chain and high-score banners. (A badge earned exactly at game over — the
  Sprinter and 7-day streak — is revealed by the grid rather than a banner, since
  the overlay is already up.)
- **Score milestones apply in any mode** (endless, Daily, or Sprint — though a
  Sprint ends at 10,000, below the first milestone). All badge tracking is local
  and offline; nothing is sent anywhere.

Badges are read-only with respect to play: they only *observe* the same events
(merges, continent clears, cascade depth, score, Sprint clears, Daily streaks)
that already drive the game, and never alter them.

---

Built autonomously by [Aeon](https://aeon.fun).
