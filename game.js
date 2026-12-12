"use strict";

/* =========================================================================
   Atlas Drop — Tetris where the blocks are cities.
   Vanilla JS, no build step, no network. Keyboard-first desktop play.
   ========================================================================= */

/* ----------------------------- Tunables ------------------------------- */
const COLS = 12;                 // a 12-wide map, not the classic 10-wide well
const ROWS = 18;
const CELL = 34;                 // board cell size in px (board = 408 x 612)
const PREVIEW_CELL = 24;         // hold / next preview cell size (both canvases)
const QUEUE_SIZE = 2;            // upcoming pieces shown in the Next preview (2, not the classic 3)

const BASE_DROP_MS = 800;        // gravity interval at level 1
const DROP_STEP_MS = 65;         // ms shaved off per level
const MIN_DROP_MS = 90;          // fastest gravity
const EVENTS_PER_LEVEL = 8;      // "level = every 8 clears/merges"

const MERGE_MIN = 4;             // >= 4 same-country cities merge into a country
const CONTINENT_MIN = 3;         // >= 3 same-continent countries clear
const MERGE_SCORE = 250;         // x group size
const CONTINENT_SCORE = 1000;    // x tiles cleared
const SOFT_DROP_SCORE = 1;       // points per row a piece is soft-dropped (down held)
const HARD_DROP_SCORE = 2;       // points per row a piece is hard-dropped (decisive play pays a touch more)

// Lock delay (Settings › Lock delay, default on). When a piece comes to rest on
// the stack it gets a short grace window before it locks, so a last-moment slide
// or rotate into a merge slot is possible. Moving or rotating refreshes the
// window ("move reset"), but only LOCK_RESET_MAX times per piece so it can never
// be stalled forever. Pure timing — it touches no board/score/level/stream, so
// cascades, top-out and Daily determinism are all unchanged.
const LOCK_DELAY_MS = 500;       // grace before a resting piece locks
const LOCK_RESET_MAX = 15;       // move/rotate refreshes allowed per piece

// Keyboard DAS/ARR auto-repeat (Settings › Key repeat, default on). A held
// ← / → steps once on press, then — after a short DAS delay — auto-repeats at a
// fast ARR cadence until keyup; a held ↓ soft-drops at a steady rate. Driven by
// the loop clock (performance.now via the RAF delta), NOT the OS key-repeat, so
// the feel is consistent across machines and composes with the pad's own DAS.
// It only ever calls the same move()/softDrop() the keys already call — no new
// game logic, nothing touching the board, score, events, level or seeded stream.
const KEY_DAS_MS = 150;          // delay before a held ← / → starts auto-repeating
const KEY_ARR_MS = 40;           // interval between auto-repeat steps once charged
const KEY_SOFT_MS = 40;          // interval between soft-drop steps while ↓ is held

// New-piece country weighting (see pickCountry). With a ~18-country roster,
// uniform-random spawns made same-country clusters — and so the >=4 merge —
// too rare; these bias new pieces toward countries already on the board.
const COUNTRY_BASE_WEIGHT = 1;   // every country's floor chance to spawn
const COUNTRY_BOARD_WEIGHT = 1.5; // added per same-country city already on board
// Trade-route scoring for a full row (see scoreForRows): every city/country tile
// on the route earns ROUTE_TILE_SCORE, every DIFFERENT country on it earns
// ROUTE_COUNTRY_SCORE (a more varied route is worth more), and each extra row
// cleared at once adds ROUTE_MULTI_BONUS to the multiplier.
const ROUTE_TILE_SCORE = 40;
const ROUTE_COUNTRY_SCORE = 60;
const ROUTE_MULTI_BONUS = 0.5;
const WORLD_TOUR_ROWS = 3;       // rows at once that earn the WORLD TOUR! callout

// Daily-challenge country weighting. The daily stream must be board-INDEPENDENT
// (see pickCountry), so instead of reading the board it biases toward countries
// that came up recently in the shared stream — a pure function of the seed, so
// identical for every player, while still keeping same-country clusters (and so
// the >=4 merge) reachable rather than a uniform grind over 18 countries.
const CHALLENGE_WINDOW = 8;         // recent generated pieces considered
const CHALLENGE_RECENT_WEIGHT = 2;  // weight added per same-country piece in the window

// Sprint mode: reach this score as fast as possible. A race against the clock —
// the on-board timer counts active play time (paused/backgrounded time excluded,
// same clock the stats panel uses) and the best finish time is kept in its own
// localStorage record (see sprint.js). Like the Daily, a Sprint always starts at
// level 1 (ignoring the endless Starting-level setting) so times stay comparable.
const SPRINT_GOAL = 10000;          // points to reach to clear a Sprint

// Touch-play gesture tuning (mobile only). Desktop keyboard play never reads
// these — the handlers that use them simply don't fire without touch events.
const TAP_MAX_DIST = 14;        // px of finger travel still counted as a tap -> rotate
const TAP_MAX_MS = 260;         // longest press (ms) still counted as a tap -> rotate
const SWIPE_DROP_CELLS = 0.6;   // downward travel (in displayed cells) to register a drop
const HARD_DROP_CELLS = 2.5;    // downward travel (in cells) that becomes a hard drop
const HARD_DROP_VELOCITY = 1.1; // or a fast downward flick (px/ms) -> hard drop

const COLORS = {
  boardTop: "#1a1f4a",    // board background gradient — deep indigo, not black
  boardBottom: "#0f1a3a",
  previewBg: "#161c40",
  grid: "rgba(148,163,255,0.13)",
  gridEdge: "rgba(148,163,255,0.28)",
  cityText: "#ffffff",
  countryBorder: "#fbbf24",
  ghostFill: 0.16,        // ghost = the piece's own colour at low alpha...
  ghostStroke: 0.85,      // ...with a strong dashed outline so the landing spot reads
  laneFill: 0.10,         // drop lane = a faint band under the falling piece...
  pinFill: 0.95,          // ...ending in a map pin where each column lands
  sea: "rgba(56,189,248,0.07)",        // faint sea wash over the map
  graticule: "rgba(186,230,253,0.16)", // latitude / longitude lines
  equator: "rgba(253,224,71,0.28)",    // the dashed equator
};

// Purely-cosmetic feedback timings (ms). Effects are overlay-only: they never
// read or change board state, score, or events — just the look of play.
const FX = {
  lockMs: 150,        // soft flash on a freshly locked piece
  mergeMs: 360,       // flash on cities consumed by a merge
  continentMs: 440,   // flash on country tiles a continent clear removes
  rowMs: 280,         // white sweep over cleared rows
  ringMs: 460,        // expanding ring at a merge/clear focal cell
  popMs: 200,         // scale-in "pop" when a country tile is born
  floatMs: 950,       // "+1000" score label rising from its focal cell
  bannerMs: 1100,     // "×4 CHAIN" cascade banner near the top of the board
  floatStaggerMs: 120, // delay between successive cascade callouts so they chain
  edgeMs: 650,        // glowing board-edge flash on a level-up
  impactMs: 420,      // hard-drop slam: bottom-edge flash + shock line + dust
};

// Callout colours — kept bright and legible against the dark board.
const CALLOUT = {
  score: "#ffffff",
  continent: "#fcd34d",   // gold, matches the country border / accent family
  tour: "#fcd34d",
  chain: "#fb923c",       // hot orange — the cascade banner
  record: "#a3e635",      // lime — the "new best chain" achievement banner
  highscore: "#22d3ee",   // cyan — the endless "new high score!" banner + ticker
  badge: "#e879f9",       // fuchsia — the "badge unlocked!" achievement banner
  level: "#a78bfa",       // violet — the "LEVEL N" level-up banner + edge flash
  resume: "#a78bfa",      // violet — the "3 · 2 · 1" resume countdown digits
};

// Resume countdown (Settings › Resume countdown, default on). On unpause the
// board stays frozen while a big "3 · 2 · 1" count ticks over it, then play
// resumes — so a player coming back from a break isn't dropped straight into
// live gravity. The countdown is treated as paused time for the stats clock
// (loop() pins the play-segment start to now each frame while it runs), so it
// never inflates the run time or the Sprint timer.
const RESUME_STEP_MS = 600;   // how long each number (3, 2, 1) is shown
const RESUME_STEPS = 3;       // 3 · 2 · 1

/* --------------------------- Game dataset ----------------------------- */
// 43 countries across 6 continents. Each country colour is shaded within
// its continent's hue family so the continent reads at a glance. City tiles
// deliberately show only the code (knowing ROM is Italy is the game); the
// flag appears only once a country merges. Colours are re-assigned per game
// from GAME_SHADES so the countries in play are always clearly distinct.
const CONTINENTS = {
  europe:   { name: "Europe",   swatch: "#3b82f6" },
  asia:     { name: "Asia",     swatch: "#ef4444" },
  namerica: { name: "North & Central America", swatch: "#22c55e" },
  samerica: { name: "South America", swatch: "#14b8a6" },
  africa:   { name: "Africa",   swatch: "#eab308" },
  oceania:  { name: "Oceania",  swatch: "#a855f7" },
};

const COUNTRIES = {
  italy:       { name: "Italy",          flag: "🇮🇹", continent: "europe",   color: "#1d4ed8", cities: ["ROM", "MIL", "NAP", "TUR"] },
  france:      { name: "France",         flag: "🇫🇷", continent: "europe",   color: "#2563eb", cities: ["PAR", "LYO", "MRS", "NIC"] },
  germany:     { name: "Germany",        flag: "🇩🇪", continent: "europe",   color: "#3b82f6", cities: ["BER", "MUN", "HAM", "CGN"] },
  spain:       { name: "Spain",          flag: "🇪🇸", continent: "europe",   color: "#6366f1", cities: ["MAD", "BCN", "SEV", "VAL"] },
  portugal:    { name: "Portugal",       flag: "🇵🇹", continent: "europe",   color: "#1e40af", cities: ["LIS", "OPO", "FAO", "BRG"] },
  greece:      { name: "Greece",         flag: "🇬🇷", continent: "europe",   color: "#60a5fa", cities: ["ATH", "SKG", "HER", "PTR"] },
  belgium:     { name: "Belgium",        flag: "🇧🇪", continent: "europe",   color: "#4f46e5", cities: ["BRU", "ANR", "GNT", "LGG"] },
  netherlands: { name: "Netherlands",    flag: "🇳🇱", continent: "europe",   color: "#818cf8", cities: ["AMS", "RTM", "HAG", "UTR"] },
  uk:          { name: "United Kingdom", flag: "🇬🇧", continent: "europe",   color: "#3730a3", cities: ["LON", "MAN", "EDI", "BHX"] },
  japan:       { name: "Japan",          flag: "🇯🇵", continent: "asia",     color: "#b91c1c", cities: ["TYO", "OSA", "KYO", "NGO"] },
  korea:       { name: "South Korea",    flag: "🇰🇷", continent: "asia",     color: "#dc2626", cities: ["SEL", "BUS", "INC", "DAE"] },
  china:       { name: "China",          flag: "🇨🇳", continent: "asia",     color: "#ea580c", cities: ["BEI", "SHA", "SHE", "CHE"] },
  india:       { name: "India",          flag: "🇮🇳", continent: "asia",     color: "#f97316", cities: ["DEL", "BOM", "BLR", "CCU"] },
  thailand:    { name: "Thailand",       flag: "🇹🇭", continent: "asia",     color: "#e11d48", cities: ["BKK", "CNX", "HKT", "PYX"] },
  vietnam:     { name: "Vietnam",        flag: "🇻🇳", continent: "asia",     color: "#c2410c", cities: ["HAN", "SGN", "DAD", "HPH"] },
  russia:      { name: "Russia",         flag: "🇷🇺", continent: "europe",   color: "#1e3a8a", cities: ["MOW", "LED", "KZN", "KUF"] }, // European Russia cities only
  usa:         { name: "USA",            flag: "🇺🇸", continent: "namerica", color: "#15803d", cities: ["NYC", "LAX", "CHI", "MIA"] },
  canada:      { name: "Canada",         flag: "🇨🇦", continent: "namerica", color: "#16a34a", cities: ["TOR", "MTL", "VAN", "OTT"] },
  mexico:      { name: "Mexico",         flag: "🇲🇽", continent: "namerica", color: "#4d7c0f", cities: ["MEX", "GDL", "MTY", "CUN"] },
  guatemala:   { name: "Guatemala",      flag: "🇬🇹", continent: "namerica", color: "#65a30d", cities: ["GUA", "QZT", "ANT", "ESC"] },
  elsalvador:  { name: "El Salvador",    flag: "🇸🇻", continent: "namerica", color: "#22c55e", cities: ["SAL", "SMG", "SNA", "SOY"] },
  honduras:    { name: "Honduras",       flag: "🇭🇳", continent: "namerica", color: "#166534", cities: ["TGU", "SAP", "LCE", "CHO"] },
  nicaragua:   { name: "Nicaragua",      flag: "🇳🇮", continent: "namerica", color: "#84cc16", cities: ["MGA", "LEO", "GRN", "MAS"] },
  costarica:   { name: "Costa Rica",     flag: "🇨🇷", continent: "namerica", color: "#059669", cities: ["SJO", "ALA", "CRT", "LIR"] },
  panama:      { name: "Panama",         flag: "🇵🇦", continent: "namerica", color: "#10b981", cities: ["PTY", "COL", "DAV", "LCH"] },
  brazil:      { name: "Brazil",         flag: "🇧🇷", continent: "samerica", color: "#0d9488", cities: ["SAO", "RIO", "BSB", "SSA"] },
  argentina:   { name: "Argentina",      flag: "🇦🇷", continent: "samerica", color: "#14b8a6", cities: ["BUE", "COR", "ROS", "MDZ"] },
  colombia:    { name: "Colombia",       flag: "🇨🇴", continent: "samerica", color: "#0f766e", cities: ["BOG", "MDE", "CLO", "BAQ"] },
  peru:        { name: "Peru",           flag: "🇵🇪", continent: "samerica", color: "#2dd4bf", cities: ["LIM", "AQP", "CUZ", "TRU"] },
  chile:       { name: "Chile",          flag: "🇨🇱", continent: "samerica", color: "#115e59", cities: ["SCL", "VAP", "CCP", "ANF"] },
  venezuela:   { name: "Venezuela",      flag: "🇻🇪", continent: "samerica", color: "#5eead4", cities: ["CCS", "MAR", "VLN", "BRM"] },
  ecuador:     { name: "Ecuador",        flag: "🇪🇨", continent: "samerica", color: "#134e4a", cities: ["UIO", "GYE", "CUE", "MEC"] },
  bolivia:     { name: "Bolivia",        flag: "🇧🇴", continent: "samerica", color: "#0e7490", cities: ["LPB", "SRZ", "CBB", "SRE"] },
  paraguay:    { name: "Paraguay",       flag: "🇵🇾", continent: "samerica", color: "#06b6d4", cities: ["ASU", "CDE", "ENC", "LUQ"] },
  uruguay:     { name: "Uruguay",        flag: "🇺🇾", continent: "samerica", color: "#22d3ee", cities: ["MVD", "PDP", "STY", "PDU"] },
  guyana:      { name: "Guyana",         flag: "🇬🇾", continent: "samerica", color: "#99f6e4", cities: ["GEO", "LIN", "NAM", "BAR"] },
  suriname:    { name: "Suriname",       flag: "🇸🇷", continent: "samerica", color: "#0891b2", cities: ["PBM", "LEL", "NNK", "MOE"] },
  nigeria:     { name: "Nigeria",        flag: "🇳🇬", continent: "africa",   color: "#ca8a04", cities: ["LAG", "ABJ", "KAN", "IBA"] },
  egypt:       { name: "Egypt",          flag: "🇪🇬", continent: "africa",   color: "#eab308", cities: ["CAI", "ALX", "GIZ", "LXR"] },
  southafrica: { name: "South Africa",   flag: "🇿🇦", continent: "africa",   color: "#f59e0b", cities: ["JNB", "CPT", "DUR", "PRY"] },
  australia:   { name: "Australia",      flag: "🇦🇺", continent: "oceania",  color: "#7c3aed", cities: ["SYD", "MEL", "BNE", "PER"] },
  newzealand:  { name: "New Zealand",    flag: "🇳🇿", continent: "oceania",  color: "#9333ea", cities: ["AKL", "WLG", "CHC", "HLZ"] },
  fiji:        { name: "Fiji",           flag: "🇫🇯", continent: "oceania",  color: "#a855f7", cities: ["SUV", "NAN", "LBS", "SVU"] },
};

const COUNTRY_KEYS = Object.keys(COUNTRIES);

// Rotating roster: each game deals this many countries per continent from the
// full pool (20 in play). Merges need 4 same-country cities, so playing with
// all 43 at once would make them far too rare; dealing a subset keeps merge
// odds close to the original 18-country game while every game gets a
// different map. Africa and Oceania (3 countries each) are always complete.
// Every count is >= CONTINENT_MIN so continent clears stay reachable.
const ROSTER_PER_CONTINENT = { europe: 4, asia: 4, namerica: 3, samerica: 3, africa: 3, oceania: 3 };
let roster = COUNTRY_KEYS.slice();   // this game's countries (see dealRoster)

// Distinct shades per continent, handed out to the dealt countries in roster
// order each game, so no two countries in play share a near-identical colour
// (the full 43-country palette has 9 blues and 9 greens). Lengths match
// ROSTER_PER_CONTINENT.
const GAME_SHADES = {
  europe:   ["#1e40af", "#3b82f6", "#6366f1", "#93c5fd"],
  asia:     ["#991b1b", "#ef4444", "#f97316", "#fb7185"],
  namerica: ["#166534", "#22c55e", "#a3e635"],
  samerica: ["#0f766e", "#14b8a6", "#5eead4"],
  africa:   ["#a16207", "#eab308", "#fde047"],
  oceania:  ["#6d28d9", "#a855f7", "#e879f9"],
};

// Deal this game's roster. Uses rngFloat, so a Daily Challenge deals the same
// roster to everyone (it runs right after the day's seed is reset, before any
// piece is drawn); endless games get a fresh random deal. Keeps COUNTRY_KEYS
// order so the legend and weighting loops are stable.
function dealRoster() {
  const picked = new Set();
  for (const cont of Object.keys(CONTINENTS)) {
    const keys = COUNTRY_KEYS.filter((k) => COUNTRIES[k].continent === cont);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(rngFloat() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    const n = Math.min(keys.length, ROSTER_PER_CONTINENT[cont] || keys.length);
    for (const k of keys.slice(0, n)) picked.add(k);
  }
  const dealt = COUNTRY_KEYS.filter((k) => picked.has(k));
  const used = {};
  for (const k of dealt) {
    const cont = COUNTRIES[k].continent;
    const i = used[cont] = (used[cont] || 0);
    used[cont] = i + 1;
    const shades = GAME_SHADES[cont];
    if (shades) COUNTRIES[k].color = shades[i % shades.length];
  }
  return dealt;
}

// District shapes (1 = filled): two 3-cell and four 5-cell pieces — trominoes and
// pentominoes, deliberately NOT the classic seven 4-cell pieces. Every matrix is
// square so rotateMatrix keeps it in place.
const SHAPES = {
  I3: [[0, 0, 0], [1, 1, 1], [0, 0, 0]],
  V3: [[1, 0], [1, 1]],
  P5: [[1, 1, 0], [1, 1, 0], [1, 0, 0]],
  U5: [[1, 0, 1], [1, 1, 1], [0, 0, 0]],
  L5: [[1, 0, 0], [1, 0, 0], [1, 1, 1]],
  T5: [[1, 1, 1], [0, 1, 0], [0, 1, 0]],
};
const SHAPE_KEYS = Object.keys(SHAPES);

// A faint, fixed accent colour per tetromino TYPE, drawn as a thin underline
// under each piece in the Hold / Next previews (Settings › Type accents). These
// follow the familiar guideline tetromino hues so a player can scan the upcoming
// shapes at a glance even when two pieces happen to share a similar country
// colour. Purely cosmetic: the city cells keep their country colour; this is a
// small secondary mark kept well clear of the cells so it never competes with
// the continent hues that do the real gameplay colour work.
const TYPE_ACCENT = {
  I: "#22d3ee", // cyan
  O: "#eab308", // amber
  T: "#a855f7", // purple
  S: "#22c55e", // green
  Z: "#ef4444", // red
  J: "#3b82f6", // blue
  L: "#f97316", // orange
};

// Colourblind continent markers (Settings › Colourblind markers, default off).
// The game leans on continent HUE to do the colour work, which is hard for
// colourblind players (Europe's blues vs South America's teals, Asia's reds vs
// Africa's golds). This gives each of the six continents one fixed, simple SHAPE
// — drawn with canvas / SVG primitives, never an emoji or font glyph (those
// render inconsistently across platforms) — so continents are distinguishable
// without relying on colour alone. The mark is drawn in the corner of each merged
// COUNTRY tile (city tiles already carry a readable code, so they need none) and
// mirrored beside the legend rows and the continent presence strip.
const CONTINENT_MARKER = {
  europe:   "circle",
  asia:     "triangle",
  namerica: "square",
  samerica: "diamond",
  africa:   "cross",
  oceania:  "star",
};

// Vertices of a continent marker's shape as [x, y] pairs around (cx, cy) with
// the given radius, or null for the round / square shapes (each renderer draws
// those with its own primitive). Shared by the canvas tiles and the SVG legend /
// presence markers, so the six shapes stay identical wherever they appear.
function markerPoints(shape, cx, cy, rad) {
  if (shape === "triangle") {
    return [[cx, cy - rad], [cx + rad * 0.92, cy + rad * 0.72], [cx - rad * 0.92, cy + rad * 0.72]];
  }
  if (shape === "diamond") {
    return [[cx, cy - rad], [cx + rad, cy], [cx, cy + rad], [cx - rad, cy]];
  }
  if (shape === "cross") {
    const t = rad * 0.4;   // half-thickness of the plus arms
    return [
      [cx - t, cy - rad], [cx + t, cy - rad], [cx + t, cy - t], [cx + rad, cy - t],
      [cx + rad, cy + t], [cx + t, cy + t], [cx + t, cy + rad], [cx - t, cy + rad],
      [cx - t, cy + t], [cx - rad, cy + t], [cx - rad, cy - t], [cx - t, cy - t],
    ];
  }
  if (shape === "star") {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 === 0 ? rad : rad * 0.45;
      pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
    }
    return pts;
  }
  return null;   // circle / square
}

/* ------------------------------ State --------------------------------- */
let board;            // ROWS x COLS, each cell null or a tile object
let current;          // active falling piece
let queue;            // upcoming pieces (length QUEUE_SIZE); queue[0] spawns next
let bag;              // 7-bag randomizer: the shuffled tetromino types left to
                      // deal before a fresh bag is drawn (see pickType/refillBag).
let hold;             // piece stashed in the hold slot (null until first hold)
let holdUsed;         // true once the slot was used this piece — one swap per lock
let score, lines, level, events;
let started, paused, gameOver;
let dropCounter, lastTime, dropInterval;
let effects = [];     // transient visual-only overlays (see FX)
let challenge = false; // true during a Daily Challenge run (date-seeded stream)
let challengeSeq;      // countries generated so far this daily run (stream-weighting)
let sprint = false;    // true during a Sprint run (race to SPRINT_GOAL); endless RNG
let sprintWon = false; // true once a Sprint run has reached the goal (a win, not a top-out)
let stats;            // run-scoped tallies for the end-of-game stats panel (see
                      // newStats). Pure read-only side-counters: they never touch
                      // the board, score, events, or level — only the summary shown
                      // on the game-over overlay reads them.
let comboBest;        // best cascade chain to beat this run — seeded at newGame
                      // from Combo.best(currentMode()) and bumped (with a banner +
                      // a persisted record) the moment a resolve sets a new record.
let bestScoreToBeat;  // endless only: the stored #1 score to chase this run (0 if
                      // none). The on-board ticker shows it; a one-shot banner fires
                      // the moment the live score passes it. Seeded at newGame; this
                      // only READS Scores — the table is written at game over as before.
let highScorePassed;  // endless: has this run's live score passed bestScoreToBeat yet?
let levelShown;       // highest level a level-up celebration has already fired for
                      // this run. Seeded in newGame to the starting level so a
                      // Settings starting level never fires a 1->N banner at boot;
                      // a resolve that pushes `level` above it fires the one-shot
                      // LEVEL banner + edge flash + cue, then bumps this to match.
let lastContinentHint = false; // merge hint: was a continent-clear opportunity glowing
                      // last frame? Drives a one-shot audio cue on the no->yes edge.
let goSnapBoard = null; // board captured at top-out (endGame), for the game-over
let goSnapPiece = null; // replay. goSnapPiece is the piece that could NOT be placed
                      // (set where gameOver is raised): the unplaceable spawn/hold
                      // piece, or null when the board itself overflowed (classic
                      // top-out) or a Sprint was won — then only the board is shown.
                      // References, not copies: newGame reassigns `board`/`current`
                      // to fresh objects, so these keep the final state.
let resumeMs = 0;     // ms left on the resume countdown (0 = not counting). Set
                      // in togglePause when unpausing (if the setting is on);
                      // ticked down in loop(), which freezes gravity and the play
                      // clock while it is > 0; drawn as a big centred number.
let grounded = false; // lock delay: is the current piece resting on the stack?
                      // Set true on the frame it lands (tickGravity), cleared on a
                      // new piece / when it falls again / when it finally locks.
let lockMs = 0;       // ms left on the lock-delay grace while grounded (0 = n/a).
let lockResets = 0;   // move/rotate refreshes used this piece (capped LOCK_RESET_MAX).

// Keyboard auto-repeat state (see KEY_DAS_MS / KEY_ARR_MS / KEY_SOFT_MS). `dir`
// is the active horizontal direction (-1 left / +1 right / 0 none); heldLeft /
// heldRight track which arrows are physically down so releasing the active one
// can hand control back to the other (standard Tetris feel). `charged` flips
// true once the DAS delay has elapsed and the move is repeating at ARR rate.
// Timers accumulate the loop delta. All of this is torn down on keyup / blur /
// pause / game over / restart so no repeat ever outlives its press.
const keyHold = { dir: 0, heldLeft: false, heldRight: false, dasTimer: 0, charged: false, soft: false, softTimer: 0 };

const boardCanvas = document.getElementById("board");
const bctx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nctx = nextCanvas.getContext("2d");
const holdCanvas = document.getElementById("hold");
const hctx = holdCanvas.getContext("2d");
// Pause-screen minimap (see renderPauseMinimap) and the game-over board replay
// (see renderGameOverReplay). Both draw a small board snapshot with the same
// helpers. Either canvas may be absent if the DOM predates its feature, so every
// use is null-guarded.
const miniCanvas = document.getElementById("minimap-canvas");
const mctx = miniCanvas ? miniCanvas.getContext("2d") : null;
const goCanvas = document.getElementById("gameover-canvas");
const goctx = goCanvas ? goCanvas.getContext("2d") : null;
// Game-over run-recap sparkline (see renderRunRecapSparkline). Absent in an older
// cached DOM, so every use is null-guarded.
const sparkCanvas = document.getElementById("sparkline-canvas");
const spctx = sparkCanvas ? sparkCanvas.getContext("2d") : null;

// Logical (CSS-pixel) sizes every draw call works in. The canvases' backing
// buffers are resized to match their on-screen size x devicePixelRatio (see
// fitCanvas), so the board stays sharp however large the layout makes it.
const BOARD_W = COLS * CELL, BOARD_H = ROWS * CELL;
const HOLD_W = 104, HOLD_H = 104;
const NEXT_W = 104, NEXT_H = 204;
const MINI_CELL = 10;                                   // minimap cell size (logical px)
const MINI_W = COLS * MINI_CELL, MINI_H = ROWS * MINI_CELL;  // 100 x 180, matches the CSS size

function fitCanvas(canvas, ctx, w, h) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.max(1, (rect.width / w) * (window.devicePixelRatio || 1));
  const bw = Math.round(w * scale), bh = Math.round(h * scale);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
}

function fitAllCanvases() {
  fitCanvas(boardCanvas, bctx, BOARD_W, BOARD_H);
  fitCanvas(holdCanvas, hctx, HOLD_W, HOLD_H);
  fitCanvas(nextCanvas, nctx, NEXT_W, NEXT_H);
  if (typeof drawHold === "function" && queue) { drawHold(); drawQueue(); }
}

const el = {
  score: document.getElementById("score"),
  level: document.getElementById("level"),
  lines: document.getElementById("lines"),
  chain: document.getElementById("chain"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayText: document.getElementById("overlay-text"),
  overlayBtn: document.getElementById("overlay-btn"),
  overlayModeBtn: document.getElementById("overlay-mode-btn"),
  overlayModeBtn2: document.getElementById("overlay-mode-btn-2"),
  overlayDaily: document.getElementById("overlay-daily"),
  overlayNameForm: document.getElementById("overlay-nameform"),
  overlayNameInput: document.getElementById("overlay-name"),
  overlayScores: document.getElementById("overlay-scores"),
  overlayStats: document.getElementById("overlay-stats"),
  overlayBadges: document.getElementById("overlay-badges"),
  overlayCombo: document.getElementById("overlay-combo"),
  overlayShareBtn: document.getElementById("overlay-share-btn"),
  minimap: document.getElementById("overlay-minimap"),
  practice: document.getElementById("overlay-practice"),
  practiceRows: document.getElementById("practice-rows"),
  gameoverBoard: document.getElementById("overlay-gameover"),
  overlaySparkline: document.getElementById("overlay-sparkline"),
  modeTag: document.getElementById("mode-tag"),
  presence: document.getElementById("presence"),
  presenceRows: document.getElementById("presence-rows"),
};

// Where a shared Daily result card sends friends — the live game. It is only
// ever written into clipboard text (never fetched), so play stays offline.
const PLAY_URL = "https://nurstark.github.io/atlas-drop/";

// Spoiler-free continent squares for the Daily share card. These approximate
// each continent's hue with the nearest available emoji square (there is no
// cyan square, so South America's teal borrows orange to stay distinct from
// North America's green). They reveal only which continents a run leaned on —
// never the board.
const SHARE_SQUARE = {
  europe: "🟦", asia: "🟥", namerica: "🟩",
  samerica: "🟧", africa: "🟨", oceania: "🟪",
};

// A finished run awaiting a name on the game-over screen (null when none is
// pending). Captured at game over so the saved entry uses the final score/level
// even if the player opens Study or clicks around before naming it.
let pendingRun = null;

// The spoiler-free share card for the current Daily game over, snapshotted when
// the overlay is shown so the Share button copies a stable string even if the
// run's stats are later reset by starting a new game.
let dailyShareText = "";

/* ----------------------------- Helpers -------------------------------- */
function rand(n) { return Math.floor(Math.random() * n); }

// Fresh run-scoped tallies for the end-of-game stats panel. Reset every newGame.
// These are updated right where their events already fire (city tiles landing in
// lockPiece; merges / continent clears / row clears / cascade depth in
// resolveBoard) and only ever read when the game-over overlay is painted — they
// have no effect on play. `segMs` marks the start of the current active-play
// segment; `playMs` accumulates play time with paused stretches excluded.
function newStats() {
  return {
    merges: 0,          // city-merge groups collapsed this run
    continents: 0,      // continent-clear groups this run
    rows: 0,            // rows removed by classic clears this run
    biggestMerge: 0,    // tiles in the single largest city merge
    deepestChain: 0,    // most scoring passes in one resolve (cascade depth)
    deepChains: 0,      // count of resolves that reached a >=x3 cascade (recap pips)
    continentUse: {},   // city tiles placed, per continent -> most-used continent
    playMs: 0,          // accumulated active-play time (ms), paused time excluded
    segMs: 0,           // performance.now() at the start of the current play segment
    // Game-over run-recap sparkline: (active-play ms, score) samples taken at a
    // low cadence during play. Each sample also carries the cumulative continent-
    // clear count (c) and deep-chain count (k) at that instant, so the renderer can
    // pip the line where the big moments landed (see renderRunRecapSparkline).
    // Seeded with the origin so a short run still draws a line; capped and down-
    // sampled (see sampleRunScore) so a long run stays bounded.
    scoreSamples: [{ t: 0, s: 0, c: 0, k: 0 }],
    sampleStepMs: 2000, // ms of active play between samples; doubles on overflow
    lastSampleMs: 0,    // play-ms of the last sample taken
  };
}

// The float source for the gameplay-defining random draws (piece type and
// country). A Daily Challenge pulls from the day's date-seeded stream so the
// sequence is identical for everyone; endless play is plain Math.random. City
// codes never use this — they are cosmetic and stay on rand() (Math.random).
function rngFloat() {
  return challenge ? Daily.rand() : Math.random();
}

// The mode the current run is being played in — the key under which per-mode
// records (so far just the best cascade chain, see combo.js) are kept. The three
// modes are mutually exclusive: Daily when `challenge`, Sprint when `sprint`,
// else Endless.
function currentMode() {
  return challenge ? "daily" : (sprint ? "sprint" : "endless");
}

// The current #1 endless high score (0 if none yet). Read-only — Scores.load()
// is a plain read of the persisted top-10 table; this never records anything.
function endlessBestScore() {
  const list = Scores.load();
  return list.length ? list[0].score : 0;
}

// Endless best-score ticker: the moment the live score passes the stored #1,
// fire a one-shot celebratory banner. Endless-only (Daily and Sprint keep their
// own records); read-only — it only reads `score` and queues a cosmetic effect,
// never touching the board, scoring, or the saved table. Safe to call from both
// the loop (catches soft-drop points) and after a lock (catches merge/row points).
function checkHighScorePass() {
  if (highScorePassed) return;
  if (currentMode() !== "endless") return;
  if (!(bestScoreToBeat > 0)) return;
  if (score <= bestScoreToBeat) return;
  highScorePassed = true;
  const size = 20;
  addEffect({ kind: "banner", text: "👑 NEW HIGH SCORE!", color: CALLOUT.highscore,
    size, dur: FX.bannerMs, delay: 60, cyBase: CELL * 6.3 });
}

// Unlock an achievement badge (see badges.js). Latches once-ever in its own
// localStorage key; the first time a badge is earned, a celebratory on-board
// banner flashes — stacked clear below every other banner (chain / best-chain /
// high-score) via its own cyBase. Read-only wrt the board, score, events and
// level: it only records the unlock and queues a cosmetic effect. Tolerant of a
// headless/test context where the Badges module isn't present.
function awardBadge(id) {
  if (typeof Badges === "undefined") return;
  const res = Badges.earn(id);
  if (!res || !res.isNew) return;
  const b = res.badge;
  addEffect({ kind: "banner", text: `🏅 ${b.icon} ${b.name}`, color: CALLOUT.badge,
    size: 19, dur: FX.bannerMs, delay: 360, cyBase: CELL * 8 });
}

// Score-milestone badges: 25k / 50k / 100k in a single run. Called from the same
// two read-only chokepoints as checkHighScorePass (the loop, for soft-drop
// points; and after a lock's resolve, for merge/row points), so a run that
// crosses a threshold any way earns the badge. earn() latches, so re-checking
// every frame is harmless. Applies in every mode. Read-only wrt game state.
function checkScoreBadges() {
  if (score >= 25000) awardBadge("score-25k");
  if (score >= 50000) awardBadge("score-50k");
  if (score >= 100000) awardBadge("score-100k");
}

// Queue a cosmetic overlay effect. Stamped with its own start time so several
// effects spawned in the same board-resolve animate together. An optional
// `delay` (ms) staggers the effect — a whole cascade resolves in one synchronous
// frame, so staggering makes its callouts pop in sequence rather than all at once.
function addEffect(fx) {
  fx.start = performance.now();
  if (fx.delay == null) fx.delay = 0;
  effects.push(fx);
}

// Rise-and-fade text label floating up from a board cell (overlay-only). `size`
// is the font px; `delay` staggers it within a cascade.
function floatCallout(r, c, text, color, size, delay) {
  addEffect({ kind: "float", r, c, text, color, size: size || 15, dur: FX.floatMs, delay: delay || 0 });
}

function emptyBoard() {
  const b = [];
  for (let r = 0; r < ROWS; r++) b.push(new Array(COLS).fill(null));
  return b;
}

// Relative luminance of a #rrggbb colour -> pick a legible text colour.
function textColorFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#1a1205" : COLORS.cityText;
}

function rotateMatrix(m) {
  const R = m.length, C = m[0].length;
  const out = [];
  for (let c = 0; c < C; c++) {
    const row = new Array(R).fill(null);
    for (let r = 0; r < R; r++) row[R - 1 - r] = m[r][c];
    out.push(row);
  }
  return out;
}

/* ----------------------------- Pieces --------------------------------- */
// Choose the country for a new piece. Every country keeps a floor chance to
// appear (COUNTRY_BASE_WEIGHT) so the whole world stays in rotation; on top of
// that each country gains weight for every one of its cities already sitting on
// the board (COUNTRY_BOARD_WEIGHT). The bias pulls new pieces toward countries
// you can still finish merging, which keeps the >=4 city-merge reachable now
// that the roster is large — without ever locking any country out.
function pickCountry() {
  const counts = {};
  for (const k of COUNTRY_KEYS) counts[k] = 0;

  if (challenge) {
    // Daily Challenge: the choice must NOT read the board — the whole piece
    // stream has to be a pure function of the date, so two players making
    // different moves still get the same countries. Instead of board tiles we
    // weight by how often each country came up in the last CHALLENGE_WINDOW
    // pieces of this (shared, seeded) stream; the history is the same for
    // everyone, so this stays deterministic while keeping clusters reachable.
    const recent = challengeSeq.slice(-CHALLENGE_WINDOW);
    for (const k of recent) counts[k] += 1;
    let total = 0;
    const weights = roster.map((k) => {
      const w = COUNTRY_BASE_WEIGHT + counts[k] * CHALLENGE_RECENT_WEIGHT;
      total += w;
      return w;
    });
    let pick = rngFloat() * total;
    let chosen = roster[roster.length - 1];
    for (let i = 0; i < roster.length; i++) {
      pick -= weights[i];
      if (pick < 0) { chosen = roster[i]; break; }
    }
    challengeSeq.push(chosen);
    return chosen;
  }

  // Endless: board-aware weighting (see the note above the tunables).
  if (board) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = board[r][c];
        if (t && t.kind === "city") counts[t.country] += 1;
      }
    }
  }
  let total = 0;
  const weights = roster.map((k) => {
    const w = COUNTRY_BASE_WEIGHT + counts[k] * COUNTRY_BOARD_WEIGHT;
    total += w;
    return w;
  });
  let pick = rngFloat() * total;
  for (let i = 0; i < roster.length; i++) {
    pick -= weights[i];
    if (pick < 0) return roster[i];
  }
  return roster[roster.length - 1];
}

// Refill the 7-bag: one copy of every tetromino type, shuffled. Fisher-Yates
// through rngFloat (the same seeded stream pickCountry/dealRoster use), so a
// Daily Challenge shuffles identically for everyone; endless/sprint use random.
function refillBag() {
  bag = SHAPE_KEYS.slice();
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rngFloat() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
}

// The piece TYPE draw — a 7-bag randomizer: deal the 7 tetrominoes in a shuffled
// order, one at a time, until the bag empties, then draw a fresh shuffled bag.
// This caps the worst-case drought (never more than ~12 pieces between repeats of
// a type) so Next-queue planning is reliable. The shuffle is routed through
// rngFloat, so a Daily Challenge still produces the identical sequence for
// everyone (deterministic); endless/sprint vary. Only TYPE uses the bag — COUNTRY
// keeps its board-aware / challenge-stream weighting in pickCountry (unchanged).
function pickType() {
  if (!bag || bag.length === 0) refillBag();
  return bag.shift();
}

// Build a piece of a given type and country at the spawn position, in spawn
// orientation. Each filled cell gets its own random city code from the country.
function makePieceFrom(type, countryKey) {
  const shape = SHAPES[type].map((row) => row.slice());
  const cities = COUNTRIES[countryKey].cities;
  const codes = shape.map((row) =>
    row.map((v) => (v ? cities[rand(cities.length)] : null)),
  );
  return {
    type,
    country: countryKey,
    shape,
    codes,
    row: 0,
    col: Math.floor((COLS - shape[0].length) / 2),
  };
}

// A brand-new piece. TYPE then COUNTRY are drawn from the active stream in that
// fixed order (so the daily sequence is deterministic); makePieceFrom then
// labels the cells with cosmetic Math.random city codes. Only makePiece (via
// fillQueue / shiftQueue) advances the stream — holding/swapping a piece reuses
// an existing type+country and never draws from it, so it can't desync a daily.
function makePiece() {
  const type = pickType();
  const country = pickCountry();
  return makePieceFrom(type, country);
}

// The upcoming-pieces queue. New pieces are only ever created by makePiece() as
// they enter the tail of the queue — so each one still runs through
// pickCountry()'s board-aware weighting, evaluated against the board at the
// moment it joins the queue. The player sees QUEUE_SIZE pieces ahead.
function fillQueue() {
  while (queue.length < QUEUE_SIZE) queue.push(makePiece());
}

// Take the next piece off the head of the queue and top the queue back up.
function shiftQueue() {
  const piece = queue.shift();
  fillQueue();
  return piece;
}

function collides(piece, offRow = 0, offCol = 0, shape = piece.shape) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = piece.row + r + offRow;
      const bc = piece.col + c + offCol;
      if (bc < 0 || bc >= COLS || br >= ROWS) return true;
      if (br >= 0 && board[br][bc] !== null) return true;
    }
  }
  return false;
}

// Lock delay is active when the Settings toggle is on (Settings may be absent in
// a headless/test context — then treat it as on, matching the default).
function lockDelayActive() {
  return typeof Settings === "undefined" || Settings.lockDelay();
}

// Clear all lock-delay state — called whenever a new piece takes the board so a
// fresh piece never inherits a stale grace window or reset count.
function resetLockDelay() {
  grounded = false;
  lockMs = 0;
  lockResets = 0;
}

// "Move reset": a successful move or rotation while the piece is resting refreshes
// the grace window, up to LOCK_RESET_MAX times per piece so it can't be spun in
// place forever. No-op when the piece is airborne or lock delay is off (then
// `grounded` is never set, so this never fires). Timing only — no game state.
function onPieceShifted() {
  if (!grounded || lockResets >= LOCK_RESET_MAX) return;
  lockResets += 1;
  lockMs = LOCK_DELAY_MS;
}

function rotatePiece() {
  const newShape = rotateMatrix(current.shape);
  if (!collides(current, 0, 0, newShape)) {
    current.shape = newShape;
    current.codes = rotateMatrix(current.codes);
    onPieceShifted();
  }
}

function move(dx) {
  if (!collides(current, 0, dx)) {
    current.col += dx;
    onPieceShifted();
  }
}

/* --------------------- Keyboard DAS/ARR auto-repeat ------------------- */
// Is loop-driven keyboard auto-repeat on? (Settings › Key repeat, default on.)
// When off, held ← / → / ↓ fall back to one step per OS key-repeat event — the
// classic behaviour — so turning it off never leaves a key doing nothing.
function keyRepeatEnabled() {
  return typeof Settings === "undefined" || Settings.keyRepeat();
}

// Engage a horizontal direction: step once now and (re)start its DAS charge, so
// a fresh press — or handing control from one arrow to the other — feels snappy.
function engageDir(dir) {
  keyHold.dir = dir;
  keyHold.dasTimer = 0;
  keyHold.charged = false;
  move(dir);
}

// A ← / → keydown. Ignores the OS's own auto-repeat keydowns (the arrow is
// already marked held) so DAS isn't reset mid-hold; the loop does the repeating.
function startMoveHold(dir) {
  if (dir < 0) {
    if (keyHold.heldLeft) return;
    keyHold.heldLeft = true;
  } else {
    if (keyHold.heldRight) return;
    keyHold.heldRight = true;
  }
  engageDir(dir);   // the most-recently pressed direction takes over
}

// A ← / → keyup. If the released arrow was the active direction, hand control
// to the other arrow when it is still held, else stop horizontal repeat.
function releaseMoveHold(dir) {
  if (dir < 0) keyHold.heldLeft = false;
  else keyHold.heldRight = false;
  if (keyHold.dir !== dir) return;              // the other arrow was driving — leave it
  if (dir < 0 && keyHold.heldRight) engageDir(1);
  else if (dir > 0 && keyHold.heldLeft) engageDir(-1);
  else { keyHold.dir = 0; keyHold.dasTimer = 0; keyHold.charged = false; }
}

// A ↓ keydown: soft-drop once now, then the loop repeats at KEY_SOFT_MS. Ignores
// OS auto-repeat keydowns so the cadence is the loop's, not the OS's.
function startSoftHold() {
  if (keyHold.soft) return;
  keyHold.soft = true;
  keyHold.softTimer = 0;
  softDrop();
}

// Clear all held-key state. Called on keyup (per key), and wholesale on blur /
// pause / game over / restart so a key held across one of those never keeps
// repeating — mirrors the touch pad's padStopAllRepeats discipline.
function resetKeyRepeat() {
  keyHold.dir = 0;
  keyHold.heldLeft = false;
  keyHold.heldRight = false;
  keyHold.dasTimer = 0;
  keyHold.charged = false;
  keyHold.soft = false;
  keyHold.softTimer = 0;
}

// One frame of keyboard auto-repeat, called from loop() only during active play.
// Horizontal: after DAS, repeat move(dir) every ARR ms (carrying the remainder so
// the cadence stays true). Soft drop: repeat softDrop() every KEY_SOFT_MS. The
// per-frame step counts are capped (COLS / ROWS) so a single huge frame delta —
// e.g. the first frame back from a long stall — can't spin the loop; move() is a
// no-op at a wall and softDrop just can't fall past the floor, so the cap only
// bounds work, never changes the outcome. Read-only wrt score/board beyond the
// same points move()/softDrop() already award.
function tickKeyRepeat(delta) {
  if (keyHold.dir !== 0) {
    keyHold.dasTimer += delta;
    if (!keyHold.charged) {
      if (keyHold.dasTimer >= KEY_DAS_MS) {
        keyHold.charged = true;
        keyHold.dasTimer -= KEY_DAS_MS;
        move(keyHold.dir);
      }
    } else {
      let steps = 0;
      while (keyHold.dasTimer >= KEY_ARR_MS && steps++ < COLS) {
        keyHold.dasTimer -= KEY_ARR_MS;
        move(keyHold.dir);
      }
    }
  }
  if (keyHold.soft) {
    keyHold.softTimer += delta;
    let steps = 0;
    while (keyHold.softTimer >= KEY_SOFT_MS && steps++ < ROWS && !gameOver) {
      keyHold.softTimer -= KEY_SOFT_MS;
      softDrop();
    }
  }
}

function softDrop() {
  if (!collides(current, 1, 0)) {
    current.row += 1;
    score += SOFT_DROP_SCORE;
  } else if (!lockDelayActive()) {
    lockAndAdvance();   // lock delay off: ↓ at the floor locks at once (classic feel)
  }
  // Lock delay on + resting: ↓ doesn't force a lock — the grace window (loop)
  // decides, so soft drop can't be used to skip the last-moment slide window.
  dropCounter = 0;
}

function hardDrop() {
  let dist = 0;
  while (!collides(current, 1, 0)) {
    current.row += 1;
    dist += 1;
  }
  score += dist * HARD_DROP_SCORE;
  Haptics.fire("harddrop");
  if (dist > 0) hardDropImpact(dist);   // visual slam — overlay-only, read-only
  lockAndAdvance();
  dropCounter = 0;
}

// Overlay-only impact "juice" for a hard drop that actually fell (dist >= 1):
// a brief bright flash along the piece's bottom edge, a thin shock line that
// spreads outward from the landing span, and a few dust specks rising from it,
// all scaled a little by how far the piece fell so a long slam feels heavier.
// Reads only the resting piece and queues one effect — never touches board,
// score, events or level (same discipline as the lock flash and merge rings).
function hardDropImpact(dist) {
  // "Feet": the lowest filled cell in each column of the piece — its bottom edge.
  const shape = current.shape;
  const h = shape.length, w = shape[0].length;
  const feet = [];
  for (let c = 0; c < w; c++) {
    let footR = -1;
    for (let r = 0; r < h; r++) if (shape[r][c]) footR = r;
    if (footR < 0) continue;
    const br = current.row + footR, bc = current.col + c;
    if (br < 0) continue;                 // part of a near-top-out drop — skip it
    feet.push([br, bc]);
  }
  if (!feet.length) return;
  const cols = feet.map(([, c]) => c);
  const minC = Math.min(...cols), maxC = Math.max(...cols);
  const maxR = Math.max(...feet.map(([r]) => r));
  const strength = Math.min(1, dist / 12);          // 0..1: tap -> full slam
  const cx = ((minC + maxC) / 2 + 0.5) * CELL;
  const impactY = (maxR + 1) * CELL;                // bottom edge of the lowest foot
  const spanW = (maxC - minC + 1) * CELL;
  // Precompute dust specks once so they stay put frame-to-frame (no per-frame jitter).
  const puffs = [];
  const n = 2 + Math.round(strength * 4);
  for (let i = 0; i < n; i++) {
    puffs.push({
      dx: (Math.random() - 0.5) * (spanW + CELL),
      rise: CELL * (0.6 + Math.random() * (0.6 + strength)),
      r: CELL * (0.07 + Math.random() * 0.11),
    });
  }
  addEffect({ kind: "impact", feet, cx, impactY, spanW, strength,
    color: COUNTRIES[current.country].color, puffs, dur: FX.impactMs });
}

function lockPiece() {
  const country = COUNTRIES[current.country];
  const landed = [];
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (!current.shape[r][c]) continue;
      const br = current.row + r;
      const bc = current.col + c;
      if (br < 0) { gameOver = true; goSnapPiece = null; continue; }  // board overflowed: show the board, no floating piece
      board[br][bc] = {
        kind: "city",
        country: current.country,
        continent: country.continent,
        color: country.color,
        code: current.codes[r][c],
      };
      landed.push([br, bc]);
    }
  }
  if (landed.length) {
    addEffect({ kind: "flash", cells: landed, color: "#ffffff", alpha: 0.35, dur: FX.lockMs });
    // Run-stats tally (read-only): credit this continent with the city tiles it
    // just placed, so the panel can name the run's most-used continent.
    if (stats) {
      stats.continentUse[country.continent] =
        (stats.continentUse[country.continent] || 0) + landed.length;
    }
  }
}

function lockAndAdvance() {
  lockPiece();
  resolveBoard();
  // Endless: a merge/continent/row that pushes the score past the stored #1
  // fires the one-shot "new high score" banner (read-only; no table write).
  checkHighScorePass();
  checkScoreBadges();   // 25k / 50k / 100k milestone badges (read-only)
  // Sprint: a lock whose scoring reached the goal is a win — checked before the
  // next piece spawns, so crossing the goal beats the next piece failing to spawn.
  // (Soft / hard-drop points are added before this runs, so they count too.) A
  // piece that overflowed the top as it locked is already a top-out (lockPiece set
  // gameOver) and stays a DNF — reaching the goal only wins from a clean lock.
  if (sprint && !gameOver && score >= SPRINT_GOAL) { winSprint(); return; }
  current = shiftQueue();
  holdUsed = false;        // a fresh piece is in play — the hold slot reopens
  resetLockDelay();        // fresh piece: no inherited grace window / reset count
  // Guard on !gameOver so a lock that already overflowed (goSnapPiece = null)
  // isn't overwritten here; the new piece is only the cause when it can't spawn.
  if (!gameOver && collides(current)) {
    gameOver = true;
    goSnapPiece = current;   // the new piece can't spawn — this is what topped out
  }
  updateHUD();
  drawQueue();
  drawHold();
  if (gameOver) endGame();
}

// Hold / swap. Stash the current piece (keeping its country, reset to spawn
// orientation) and bring the held piece — or the next piece, the first time —
// into play. Allowed once per piece: the slot stays locked until the next lock.
function holdPiece() {
  if (holdUsed) return;
  const stash = makePieceFrom(current.type, current.country);
  if (hold) {
    current = makePieceFrom(hold.type, hold.country);
  } else {
    current = shiftQueue();   // first hold: pull the next piece in, refill the queue
  }
  hold = stash;
  holdUsed = true;
  dropCounter = 0;
  resetLockDelay();         // the swapped-in piece starts fresh (no inherited grace)
  Coachmarks.dismiss();     // the player used Hold — the onboarding hint has done its job
  drawQueue();
  drawHold();
  // A swapped-in piece spawns at the top like any other; if it cannot fit, that
  // is a legitimate top-out.
  if (collides(current)) {
    gameOver = true;
    goSnapPiece = current;   // the swapped-in piece can't fit — this topped out
    endGame();
  }
}

/* --------------------------- Board resolve ---------------------------- */
// Column gravity: let every tile fall to the lowest empty cell in its column.
// Operates on the board passed in (the live `board`, or a throwaway copy used by
// the landing-hint look-ahead), so the same gravity rule serves both.
function applyGravity(bd) {
  for (let c = 0; c < COLS; c++) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (bd[r][c] !== null) {
        if (r !== write) {
          bd[write][c] = bd[r][c];
          bd[r][c] = null;
        }
        write -= 1;
      }
    }
  }
}

// 4-connected flood fill over `bd`, grouping by a key derived from each tile.
// Takes the board explicitly so the merge/continent checks can run unchanged
// against either the live board (resolveBoard) or a copy (the landing hint).
function findGroups(bd, matches, keyOf) {
  const seen = emptyBoard();
  const groups = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (seen[r][c] || !matches(bd[r][c])) continue;
      const key = keyOf(bd[r][c]);
      const stack = [[r, c]];
      const cells = [];
      seen[r][c] = true;
      while (stack.length) {
        const [cr, cc] = stack.pop();
        cells.push([cr, cc]);
        const nbrs = [[cr - 1, cc], [cr + 1, cc], [cr, cc - 1], [cr, cc + 1]];
        for (const [nr, nc] of nbrs) {
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          if (seen[nr][nc]) continue;
          const t = bd[nr][nc];
          if (matches(t) && keyOf(t) === key) {
            seen[nr][nc] = true;
            stack.push([nr, nc]);
          }
        }
      }
      groups.push({ key, cells });
    }
  }
  return groups;
}

function findFullRows() {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    if (board[r].every((cell) => cell !== null)) rows.push(r);
  }
  return rows;
}

function clearRows(rows) {
  const drop = new Set(rows);
  const kept = [];
  for (let r = 0; r < ROWS; r++) {
    if (!drop.has(r)) kept.push(board[r]);
  }
  while (kept.length < ROWS) kept.unshift(new Array(COLS).fill(null));
  board = kept;
}

// Trade-route score for clearing `rows` (indices of full rows, scored BEFORE
// clearRows removes them): tiles on the route + a bonus per distinct country,
// scaled up when several routes open at once.
function scoreForRows(rows) {
  let tiles = 0;
  const countries = new Set();
  for (const r of rows) {
    for (const t of board[r]) {
      if (!t) continue;
      tiles += 1;
      countries.add(t.country);
    }
  }
  const base = tiles * ROUTE_TILE_SCORE + countries.size * ROUTE_COUNTRY_SCORE;
  return Math.round(base * (1 + ROUTE_MULTI_BONUS * (rows.length - 1)));
}

// Resolve the board after a lock: gravity, then rules 2 -> 3 -> classic rows,
// re-checking until stable. Each cascade pass doubles its score.
function resolveBoard() {
  let pass = 0;
  let guard = 0;
  let chainN = 0;            // scoring passes so far this resolve (the chain depth)
  const stagger = () => chainN * FX.floatStaggerMs; // chain callouts in sequence
  while (guard++ < 500) {
    applyGravity(board);
    const mult = Math.pow(2, pass);

    // Rule 2 — city merge: >=4 connected cities of one country -> country tile.
    const merges = findGroups(
      board,
      (t) => t && t.kind === "city",
      (t) => t.country,
    ).filter((g) => g.cells.length >= MERGE_MIN);

    if (merges.length) {
      const delay = stagger();
      for (const g of merges) {
        // Lowest-leftmost cell: max row, then min col.
        let target = g.cells[0];
        for (const [r, c] of g.cells) {
          if (r > target[0] || (r === target[0] && c < target[1])) target = [r, c];
        }
        const country = COUNTRIES[g.key];
        addEffect({ kind: "flash", cells: g.cells.slice(), color: country.color, alpha: 0.85, dur: FX.mergeMs });
        addEffect({ kind: "ring", r: target[0], c: target[1], color: COLORS.countryBorder, dur: FX.ringMs });
        for (const [r, c] of g.cells) board[r][c] = null;
        board[target[0]][target[1]] = {
          kind: "country",
          country: g.key,
          continent: country.continent,
          color: country.color,
          flag: country.flag,
          born: performance.now(),
        };
        const gained = MERGE_SCORE * g.cells.length * mult;
        score += gained;
        events += 1;
        if (stats) {
          stats.merges += 1;
          if (g.cells.length > stats.biggestMerge) stats.biggestMerge = g.cells.length;
        }
        floatCallout(target[0], target[1], `+${gained}`, CALLOUT.score, 15, delay);
      }
      Music.cue("merge");
      Haptics.fire("merge");
      awardBadge("first-merge");   // first city merge ever — latches once
      chainN += 1;
      setChain(chainN);
      pass += 1;
      continue;
    }

    // Rule 3 — continent clear: >=3 connected country tiles of one continent.
    const continents = findGroups(
      board,
      (t) => t && t.kind === "country",
      (t) => t.continent,
    ).filter((g) => g.cells.length >= CONTINENT_MIN);

    if (continents.length) {
      const delay = stagger();
      let tiles = 0;
      for (const g of continents) {
        const hue = CONTINENTS[g.key] ? CONTINENTS[g.key].swatch : COLORS.countryBorder;
        addEffect({ kind: "flash", cells: g.cells.slice(), color: hue, alpha: 0.9, dur: FX.continentMs });
        // Lowest-leftmost cell anchors this group's callout.
        let focal = g.cells[0];
        for (const [r, c] of g.cells) {
          addEffect({ kind: "ring", r, c, color: hue, dur: FX.ringMs });
          if (r > focal[0] || (r === focal[0] && c < focal[1])) focal = [r, c];
          board[r][c] = null;
        }
        const gained = CONTINENT_SCORE * g.cells.length * mult;
        floatCallout(focal[0], focal[1], `CONTINENT! +${gained}`, CALLOUT.continent, 16, delay);
        tiles += g.cells.length;
        events += 1;
        if (stats) stats.continents += 1;
      }
      score += CONTINENT_SCORE * tiles * mult;
      Music.cue("continent");
      Haptics.fire("continent");
      awardBadge("first-continent");   // first continent clear ever — latches once
      chainN += 1;
      setChain(chainN);
      pass += 1;
      continue;
    }

    // Trade routes: full-row clears (country tiles count as filled).
    const full = findFullRows();
    if (full.length) {
      addEffect({ kind: "rows", rows: full.slice(), dur: FX.rowMs });
      const gained = scoreForRows(full) * mult;
      const topRow = Math.min(...full);
      const tour = full.length >= WORLD_TOUR_ROWS;
      const label = tour ? `WORLD TOUR! +${gained}` : `ROUTE +${gained}`;
      floatCallout(topRow, Math.floor(COLS / 2), label,
        tour ? CALLOUT.tour : CALLOUT.score,
        tour ? 16 : 15, stagger());
      clearRows(full);
      lines += full.length;
      events += full.length;
      score += gained;
      if (stats) stats.rows += full.length;
      Music.cue("row");
      Haptics.fire("row");
      chainN += 1;
      setChain(chainN);
      pass += 1;
      continue;
    }

    break; // stable
  }

  // A true cascade (2+ scoring passes) earns a prominent banner near the top of
  // the board, emitted once with the peak chain depth so the passes don't stack.
  if (chainN >= 2) {
    const size = Math.min(30, 18 + chainN * 2);
    addEffect({ kind: "banner", text: `×${chainN} CHAIN`, color: CALLOUT.chain, size, dur: FX.bannerMs, delay: 120 });
  }

  // Run-stats: remember this run's deepest cascade (scoring passes in one resolve),
  // and count the >=x3 cascades so the recap sparkline can pip where they landed.
  if (stats) {
    if (chainN > stats.deepestChain) stats.deepestChain = chainN;
    if (chainN >= 3) stats.deepChains += 1;
  }

  // Badge: a ×5 (or deeper) cascade chain in a single drop.
  if (chainN >= 5) awardBadge("chain-5");

  // Best-chain goal: a real chain (2+ passes) that beats the stored record for
  // this mode earns a celebratory banner and is persisted at once (a deep chain
  // is an achievement whatever the final score). `comboBest` tracks the record to
  // beat, so this only ever fires on a genuinely new best — at most a handful of
  // times a run — never every chain. Overlay-only: the banner is a cosmetic
  // effect and Combo.record touches only its own localStorage key, never play.
  if (chainN >= 2 && typeof comboBest === "number" && chainN > comboBest) {
    comboBest = chainN;
    Combo.record(currentMode(), chainN);
    const size = Math.min(30, 18 + chainN * 2);
    addEffect({ kind: "banner", text: `🏆 BEST CHAIN ×${chainN}`, color: CALLOUT.record,
      size, dur: FX.bannerMs, delay: 260, cyBase: CELL * 4.6 });
  }

  level = 1 + Math.floor(events / EVENTS_PER_LEVEL);
  dropInterval = Math.max(MIN_DROP_MS, BASE_DROP_MS - (level - 1) * DROP_STEP_MS);
  Music.setLevel(level);

  // Level-up celebration: a genuine in-run level increase earns a one-shot
  // LEVEL banner, a brief glowing board-edge flash, and a short rising chime.
  // `levelShown` (seeded to the starting level in newGame) debounces it to the
  // change edge — it never repeats within a level, and an endless Starting-level
  // setting never fires a boot-time 1->N banner. If a single big cascade jumps
  // several levels, one LEVEL banner shows the new level. The level number is
  // always bumped (even with the FX off) so switching the toggle on mid-run never
  // replays a backlog. Overlay/audio-only — read-only wrt board/score/events/level.
  if (level > levelShown) {
    levelShown = level;
    if (typeof Settings === "undefined" || Settings.levelFx()) {
      addEffect({ kind: "banner", text: `LEVEL ${level}`, color: CALLOUT.level,
        size: 24, dur: FX.bannerMs, delay: 220, cyBase: CELL * 9.7 });
      addEffect({ kind: "edge", color: CALLOUT.level, dur: FX.edgeMs });
      Music.cue("levelup");
    }
  }
}

/* ------------------------------ Render -------------------------------- */
function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw a continent's colourblind marker into the top-left corner of a tile at
// (px, py). A dark backing chip guarantees the near-white shape reads over the
// flag and over any country colour. Overlay-only: it draws, nothing else.
function drawContinentMarker(ctx, px, py, size, continent) {
  const shape = CONTINENT_MARKER[continent];
  if (!shape) return;
  const rad = size * 0.15;
  const cx = px + size * 0.26, cy = py + size * 0.26;
  ctx.save();
  // Backing chip for contrast.
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 1.55, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(10,14,32,0.72)";
  ctx.fill();
  // The shape itself.
  ctx.beginPath();
  const pts = markerPoints(shape, cx, cy, rad);
  if (!pts) {
    if (shape === "circle") ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    else ctx.rect(cx - rad, cy - rad, rad * 2, rad * 2);   // square
  } else {
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.stroke();
  ctx.restore();
}

// Build an inline SVG of a continent's marker shape for the legend row and the
// presence strip — the same six shapes the board tiles draw, in vanilla SVG
// primitives (no emoji / font glyph) so they render identically everywhere.
// Returns an <svg> element, or null for an unknown continent / headless context.
function continentMarkerSVG(continent, cls) {
  const shape = CONTINENT_MARKER[continent];
  if (!shape || typeof document === "undefined") return null;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  const pts = markerPoints(shape, 10, 10, 8);
  let node;
  if (!pts) {
    if (shape === "circle") {
      node = document.createElementNS(NS, "circle");
      node.setAttribute("cx", "10"); node.setAttribute("cy", "10"); node.setAttribute("r", "8");
    } else {
      node = document.createElementNS(NS, "rect");
      node.setAttribute("x", "2"); node.setAttribute("y", "2");
      node.setAttribute("width", "16"); node.setAttribute("height", "16");
      node.setAttribute("rx", "1.5");
    }
  } else {
    node = document.createElementNS(NS, "polygon");
    node.setAttribute("points", pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
  }
  svg.appendChild(node);
  return svg;
}

function drawTile(ctx, px, py, size, tile, alpha) {
  ctx.save();
  if (alpha != null) ctx.globalAlpha = alpha;
  const pad = 1;
  const x = px + pad, y = py + pad, s = size - pad * 2;

  if (tile.kind === "country") {
    // Freshly-born country tiles scale in from small to full size (cosmetic).
    if (tile.born != null) {
      const p = Math.min(1, (performance.now() - tile.born) / FX.popMs);
      const e = 1 - Math.pow(1 - p, 3);          // easeOutCubic
      const scale = 0.6 + 0.4 * e;
      const cx = px + size / 2, cy = py + size / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    }
    roundedPath(ctx, x, y, s, s, 5);
    ctx.fillStyle = tile.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.countryBorder;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.round(size * 0.62)}px "Segoe UI Emoji", "Noto Color Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tile.flag, px + size / 2, py + size / 2 + 1);
    // Colourblind continent marker (Settings › Colourblind markers, default off):
    // a fixed per-continent shape in the corner so the continent reads without
    // relying on hue. Only on merged country tiles; read-only, cosmetic.
    if (tile.continent && typeof Settings !== "undefined" && Settings.cbMarkers()) {
      drawContinentMarker(ctx, px, py, size, tile.continent);
    }
  } else {
    roundedPath(ctx, x, y, s, s, 4);
    ctx.fillStyle = tile.color;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.stroke();
    // top highlight for a touch of depth
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(x + 1, y + 1, s - 2, Math.max(2, s * 0.14));
    ctx.fillStyle = textColorFor(tile.color);
    ctx.font = `700 ${Math.round(size * 0.4)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tile.code, px + size / 2, py + size / 2 + 1);
  }
  ctx.restore();
}

// The board is drawn as a little world map, not an empty well: a sea gradient,
// a soft cell grid, and latitude/longitude lines every 3 cells with a dashed
// gold equator through the middle.
function drawGrid() {
  const bg = bctx.createLinearGradient(0, 0, 0, BOARD_H);
  bg.addColorStop(0, COLORS.boardTop);
  bg.addColorStop(1, COLORS.boardBottom);
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, BOARD_W, BOARD_H);
  // Grid lines are optional (Settings › Grid lines); the background gradient
  // always draws. Drawing them is read-only — toggling changes only the view.
  if (Settings.grid()) {
    bctx.strokeStyle = COLORS.grid;
    bctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      bctx.beginPath();
      bctx.moveTo(c * CELL + 0.5, 0);
      bctx.lineTo(c * CELL + 0.5, ROWS * CELL);
      bctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      bctx.beginPath();
      bctx.moveTo(0, r * CELL + 0.5);
      bctx.lineTo(COLS * CELL, r * CELL + 0.5);
      bctx.stroke();
    }
  }
}

// Copy the active board theme's canvas palette (Settings › Board theme) into
// COLORS and repaint the pieces that aren't redrawn every frame. The board
// itself updates on the next loop() frame, since drawGrid reads COLORS live.
// Cosmetic only — the continent / country colours are never touched, so no
// rule, score, tile meaning, or legend changes. Exposed on window so themes.js
// can trigger it the instant the player switches theme.
function applyThemePalette() {
  if (typeof Themes === "undefined") return;
  const p = Themes.palette();
  COLORS.boardTop = p.boardTop;
  COLORS.boardBottom = p.boardBottom;
  COLORS.previewBg = p.previewBg;
  COLORS.grid = p.grid;
  COLORS.gridEdge = p.gridEdge;
  // Repaint the on-demand canvases so a mid-game switch shows immediately, even
  // on the start / pause screens where the game loop isn't advancing play. At
  // first-load (before newGame) `queue` is undefined and newGame will paint the
  // previews itself, so we only repaint once the game has a live queue.
  if (queue) {
    drawQueue();
    drawHold();
  }
  if (el.minimap && !el.minimap.classList.contains("hidden")) renderPauseMinimap();
}
window.applyThemePalette = applyThemePalette;

function landingOffset() {
  let off = 0;
  while (!collides(current, off + 1, 0)) off += 1;
  return off;
}

// Landing-hint look-ahead (Settings › Merge hint). Purely a read: it answers
// "if the player hard-dropped RIGHT NOW, would this piece complete a >=4 city
// merge — and would that cascade into a continent clear?" by dropping a COPY of
// the board and running the very same findGroups / applyGravity checks
// resolveBoard uses. It never touches the real board, score, events, effects or
// stats. Returns null when the drop would trigger nothing, otherwise the piece's
// landing cells to glow and the hue to glow them: the continent's hue (stronger
// signal) if the merge would cascade into a continent clear, else the country's
// own colour. Because the board is always stable before a new piece locks, any
// group this finds on the copy is one the current drop would newly create.
function mergeHintCells() {
  if (!current) return null;
  const g = landingOffset();

  // Copy the settled board one level deep (cells are replaced, never mutated)
  // and drop the current piece onto the copy at its landing row.
  const sim = board.map((row) => row.slice());
  const landing = [];
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (!current.shape[r][c]) continue;
      const br = current.row + r + g;
      const bc = current.col + c;
      if (br < 0) return null;        // piece still clears the top — no hint yet
      landing.push([br, bc]);
      sim[br][bc] = {
        kind: "city",
        country: current.country,
        continent: COUNTRIES[current.country].continent,
      };
    }
  }

  // Mirror resolveBoard's merge -> continent cascade on the copy, side-effect
  // free: collapse any >=4 city group into a country tile (lowest-leftmost cell,
  // same rule as resolveBoard), re-settle, then look for a >=3 continent group.
  // We only need to know WHETHER a merge happened and WHETHER it reaches a
  // continent clear, so we stop as soon as neither fires.
  let sawMerge = false, contHue = null, guard = 0;
  while (guard++ < 500) {
    applyGravity(sim);
    const merges = findGroups(sim, (t) => t && t.kind === "city", (t) => t.country)
      .filter((grp) => grp.cells.length >= MERGE_MIN);
    if (merges.length) {
      sawMerge = true;
      for (const grp of merges) {
        let target = grp.cells[0];
        for (const [r, c] of grp.cells) {
          if (r > target[0] || (r === target[0] && c < target[1])) target = [r, c];
        }
        for (const [r, c] of grp.cells) sim[r][c] = null;
        sim[target[0]][target[1]] = {
          kind: "country",
          country: grp.key,
          continent: COUNTRIES[grp.key].continent,
        };
      }
      continue;
    }
    const continents = findGroups(sim, (t) => t && t.kind === "country", (t) => t.continent)
      .filter((grp) => grp.cells.length >= CONTINENT_MIN);
    if (continents.length) {
      const def = CONTINENTS[continents[0].key];
      contHue = def ? def.swatch : COLORS.countryBorder;
      for (const grp of continents) for (const [r, c] of grp.cells) sim[r][c] = null;
      continue;
    }
    break;   // stable — row clears don't light the merge hint
  }

  if (!sawMerge && !contHue) return null;
  return {
    cells: landing,
    color: contHue || COUNTRIES[current.country].color,
    continent: !!contHue,
  };
}

// Next-piece landing ghost (Settings › Next-piece ghost, default OFF). A very
// faint second ghost showing where the NEXT queued piece (queue[0]) would land
// if it were hard-dropped straight down into the CURRENT settled board, at its
// spawn column and orientation. Purely a read: it drops a throwaway probe (never
// the real queued piece, never the board) and reuses the same collides() the
// active ghost uses, so it can't touch the board, score, events or level.
// Returns null when there's nothing useful to show — no queue yet, the spawn
// cells are already blocked, the probe still clears the top, or the landing
// cells would overlap the active piece's current cells (which would read as one
// confusing blob). Drawn weaker than the active ghost so the two never merge.
function nextGhostCells() {
  const piece = queue && queue[0];
  if (!piece || !current) return null;
  // Probe at the queued piece's spawn position; collides() reads row/col/shape.
  const probe = { row: 0, col: piece.col, shape: piece.shape };
  if (collides(probe, 0, 0)) return null;        // spawn cells already filled
  let off = 0;
  while (!collides(probe, off + 1, 0)) off += 1;
  // Cells the active piece occupies right now — skip the hint on any overlap.
  const occupied = new Set();
  for (let r = 0; r < current.shape.length; r++) {
    for (let c = 0; c < current.shape[r].length; c++) {
      if (current.shape[r][c]) occupied.add(`${current.row + r}:${current.col + c}`);
    }
  }
  const cells = [];
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (!piece.shape[r][c]) continue;
      const br = probe.row + r + off;
      const bc = probe.col + c;
      if (br < 0) return null;                    // probe still clears the top
      if (occupied.has(`${br}:${bc}`)) return null;  // overlaps the active piece
      cells.push([br, bc]);
    }
  }
  return { cells, color: COUNTRIES[piece.country].color };
}

// Draw the next-piece landing ghost: a thin, fine-dashed, low-alpha outline in
// the next piece's country colour, inset further and far weaker than the active
// ghost so it reads as a secondary, plan-ahead hint and never as the live piece.
function drawNextGhost(ng) {
  bctx.save();
  bctx.lineWidth = 1.5;
  bctx.setLineDash([3, 4]);
  bctx.strokeStyle = ng.color;
  bctx.fillStyle = ng.color;
  for (const [r, c] of ng.cells) {
    if (r < 0) continue;
    roundedPath(bctx, c * CELL + 4, r * CELL + 4, CELL - 8, CELL - 8, 3);
    bctx.globalAlpha = 0.13;
    bctx.fill();
    bctx.globalAlpha = 0.34;
    bctx.stroke();
  }
  bctx.restore();
}

// Overlay-only effects (flashes, expanding rings, row sweeps). Rendered on top
// of the settled board every frame; each effect fades out and self-removes.
function drawEffects(now) {
  if (!effects.length) return;
  for (const fx of effects) {
    const p = (now - fx.start - fx.delay) / fx.dur;
    if (p < 0 || p >= 1) continue;
    bctx.save();
    if (fx.kind === "float" || fx.kind === "banner") {
      drawCallout(fx, p);
      bctx.restore();
      continue;
    }
    if (fx.kind === "flash") {
      bctx.globalAlpha = (1 - p) * (fx.alpha != null ? fx.alpha : 0.85);
      bctx.fillStyle = fx.color || "#ffffff";
      for (const [r, c] of fx.cells) {
        roundedPath(bctx, c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2, 5);
        bctx.fill();
      }
    } else if (fx.kind === "ring") {
      const ease = 1 - Math.pow(1 - p, 2);        // easeOutQuad expansion
      const cx = fx.c * CELL + CELL / 2;
      const cy = fx.r * CELL + CELL / 2;
      bctx.globalAlpha = (1 - p) * 0.8;
      bctx.lineWidth = 3;
      bctx.strokeStyle = fx.color || COLORS.countryBorder;
      bctx.beginPath();
      bctx.arc(cx, cy, CELL * (0.3 + ease * 1.2), 0, Math.PI * 2);
      bctx.stroke();
    } else if (fx.kind === "rows") {
      bctx.globalAlpha = (1 - p) * 0.9;
      bctx.fillStyle = "#ffffff";
      for (const r of fx.rows) bctx.fillRect(0, r * CELL, COLS * CELL, CELL);
    } else if (fx.kind === "edge") {
      // Glowing inset border pulse on a level-up — expands slightly and fades.
      const ease = 1 - Math.pow(1 - p, 2);
      const inset = 3 + ease * 5;
      bctx.globalAlpha = (1 - p) * 0.9;
      bctx.strokeStyle = fx.color || "#ffffff";
      bctx.lineWidth = 6;
      bctx.shadowColor = fx.color || "#ffffff";
      bctx.shadowBlur = 22 * (1 - p);
      roundedPath(bctx, inset, inset, BOARD_W - inset * 2, BOARD_H - inset * 2, 9);
      bctx.stroke();
    } else if (fx.kind === "impact") {
      // Hard-drop slam: a bright bar flashes along each foot cell's bottom edge,
      // a thin line spreads outward from the landing span, and dust rises.
      const ease = 1 - Math.pow(1 - p, 2);        // easeOutQuad
      const fade = 1 - p;
      // 1. Bright flash along the bottom edge of each foot cell.
      const barH = 2 + 3 * fx.strength;
      bctx.globalAlpha = fade * (0.55 + 0.35 * fx.strength);
      bctx.fillStyle = "#ffffff";
      for (const [r, c] of fx.feet) {
        bctx.fillRect(c * CELL + 1, (r + 1) * CELL - barH, CELL - 2, barH);
      }
      // 2. Expanding shock line at the landing row.
      const reach = fx.spanW / 2 + ease * CELL * (1.5 + 3 * fx.strength);
      bctx.globalAlpha = fade * 0.7;
      bctx.lineWidth = Math.max(1.5, 2.5 * (1 - p));
      bctx.strokeStyle = fx.color;
      bctx.beginPath();
      bctx.moveTo(fx.cx - reach, fx.impactY);
      bctx.lineTo(fx.cx + reach, fx.impactY);
      bctx.stroke();
      // 3. Dust specks rising and fading from the impact point.
      bctx.fillStyle = fx.color;
      for (const puff of fx.puffs) {
        bctx.globalAlpha = fade * 0.5;
        bctx.beginPath();
        bctx.arc(fx.cx + puff.dx * (0.4 + ease * 0.7),
                 fx.impactY - puff.rise * ease,
                 Math.max(0.5, puff.r * (1 - p * 0.5)), 0, Math.PI * 2);
        bctx.fill();
      }
    }
    bctx.restore();
  }
  effects = effects.filter((fx) => now - fx.start - fx.delay < fx.dur);
}

// Draw a rising, fading text label. A `float` rises from its cell; a `banner`
// sits near the top-centre of the board and drifts up a little. Both fade in
// briefly, hold, then fade out, with a dark stroke so they stay legible over
// any tile. Horizontal position is clamped so edge callouts never clip.
function drawCallout(fx, p) {
  const ease = 1 - Math.pow(1 - p, 3);                  // easeOutCubic
  const fade = p < 0.12 ? p / 0.12 : (p > 0.62 ? (1 - p) / 0.38 : 1);
  const size = fx.size || 15;

  bctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`;
  bctx.textAlign = "center";
  bctx.textBaseline = "middle";

  let cx, cy;
  if (fx.kind === "banner") {
    // Sit below the spawn rows so the banner doesn't cover a freshly spawned
    // piece, then drift up a little as it fades. `cyBase` lets a second banner
    // (the new-best-chain celebration) sit lower so the two never overlap.
    cx = (COLS * CELL) / 2;
    const base = fx.cyBase != null ? fx.cyBase : CELL * 2.7;
    cy = base - ease * CELL * 0.6;
  } else {
    cx = fx.c * CELL + CELL / 2;
    cy = fx.r * CELL + CELL / 2 - ease * CELL * 1.6;
  }

  const halfW = bctx.measureText(fx.text).width / 2 + 5;
  cx = Math.max(halfW, Math.min(COLS * CELL - halfW, cx));

  bctx.globalAlpha = Math.max(0, Math.min(1, fade));
  bctx.lineJoin = "round";
  bctx.lineWidth = Math.max(3, size * 0.28);
  bctx.strokeStyle = "rgba(0,0,0,0.72)";
  bctx.strokeText(fx.text, cx, cy);
  bctx.fillStyle = fx.color || "#ffffff";
  bctx.fillText(fx.text, cx, cy);
}

// Draw the landing-hint glow on the piece's resting cells — a soft, breathing
// fill plus a glowing outline in the hint hue. Overlay-only; called from draw().
function drawMergeHint(hint) {
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 240);   // gentle breathing
  bctx.save();
  for (const [r, c] of hint.cells) {
    if (r < 0) continue;
    const x = c * CELL, y = r * CELL;
    roundedPath(bctx, x + 2, y + 2, CELL - 4, CELL - 4, 5);
    bctx.globalAlpha = 0.16 + 0.16 * pulse;
    bctx.fillStyle = hint.color;
    bctx.fill();
    bctx.globalAlpha = 0.65 + 0.35 * pulse;
    bctx.lineWidth = hint.continent ? 3.5 : 2.5;
    bctx.strokeStyle = hint.color;
    bctx.shadowColor = hint.color;
    bctx.shadowBlur = (hint.continent ? 15 : 9) * (0.6 + 0.4 * pulse);
    bctx.stroke();
  }
  bctx.restore();
}

// Merge-ready pulse — an always-on, read-only board cue (Settings › Merge-ready
// pulse, default on). Unlike the merge hint (which follows the CURRENT piece's
// landing cells), this scans the SETTLED board for groups that are exactly one
// tile short of a clear, so a player spots "one more here" without hovering:
//   • 3 orthogonally-connected same-country CITY tiles (one short of the >=4
//     city merge) — faint breathing outline in the country colour.
//   • 2 orthogonally-adjacent COUNTRY tiles of the same continent (one short of
//     the >=3 continent clear) — fainter pulse in the continent hue.
// Read-only: it reuses the same findGroups the resolve step uses, against the
// live board, and only returns cells to draw — it never touches board / score /
// events / level. Bounded: two findGroups passes over the 216-cell board. A
// settled board can never hold a >=4 city group or a >=3 country group (they
// would already have resolved), so "exactly one short" is the near-miss set.
function mergeReadyCells() {
  const groups = [];
  const cityGroups = findGroups(board, (t) => t && t.kind === "city", (t) => t.country)
    .filter((g) => g.cells.length === MERGE_MIN - 1);
  for (const g of cityGroups) {
    const country = COUNTRIES[g.key];
    groups.push({ cells: g.cells, color: country ? country.color : COLORS.countryBorder, continent: false });
  }
  const contGroups = findGroups(board, (t) => t && t.kind === "country", (t) => t.continent)
    .filter((g) => g.cells.length === CONTINENT_MIN - 1);
  for (const g of contGroups) {
    const def = CONTINENTS[g.key];
    groups.push({ cells: g.cells, color: def ? def.swatch : COLORS.countryBorder, continent: true });
  }
  return groups.length ? groups : null;
}

// Draw the merge-ready pulse: a quiet, slow-breathing thin outline on each
// near-miss group. Kept much subtler than the active merge hint (lower alpha,
// thinner stroke, smaller glow, no fill, a calmer/slower breath) so the two
// never compete — this one just nudges, the merge hint commits. Overlay-only.
function drawMergeReady(groups) {
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 420);   // slower, calmer than the merge hint
  bctx.save();
  bctx.setLineDash([]);
  for (const grp of groups) {
    bctx.globalAlpha = 0.11 + 0.12 * pulse;
    bctx.lineWidth = grp.continent ? 2 : 1.5;
    bctx.strokeStyle = grp.color;
    bctx.shadowColor = grp.color;
    bctx.shadowBlur = (grp.continent ? 7 : 5) * (0.5 + 0.5 * pulse);
    for (const [r, c] of grp.cells) {
      if (r < 0) continue;
      roundedPath(bctx, c * CELL + 4, r * CELL + 4, CELL - 8, CELL - 8, 4);
      bctx.stroke();
    }
  }
  bctx.restore();
}

// True when the player has asked the OS for reduced motion. Used to swap any
// animated cue for a static one. Guarded so it never throws in a headless/test
// context (no window / no matchMedia) — there it reports false (full motion).
function reducedMotion() {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Lock-delay grace cue — while a resting piece is still inside its lock-delay
// grace window (grounded && lockMs > 0, and lock delay is on), draw a subtle,
// overlay-only sign that it hasn't committed yet so a new player discovers the
// last-moment slide/rotate: a thin "fuse" tick along each of the piece's bottom
// cells that drains toward nothing as lockMs counts down (and refills on a
// move-reset), in the piece's own country colour. Kept much fainter and thinner
// than the merge-hint glow — a horizontal tick, not a cell outline — so the two
// never compete. Respects prefers-reduced-motion: a static faint outline, no
// drain, no breathing. Read-only — it reads only `current`/`grounded`/`lockMs`
// and draws; it never touches board/score/events/level (same discipline as the
// ghost, merge hint and impact FX).
function drawLockDelayCue() {
  if (!current) return;
  const shape = current.shape;
  const color = (COUNTRIES[current.country] || {}).color || COLORS.countryBorder;

  if (reducedMotion()) {
    // No animation: a faint static outline on each piece cell so the grace
    // window is still discoverable without any motion.
    bctx.save();
    bctx.globalAlpha = 0.5;
    bctx.lineWidth = 1.5;
    bctx.strokeStyle = color;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const br = current.row + r, bc = current.col + c;
        if (br < 0) continue;
        roundedPath(bctx, bc * CELL + 2, br * CELL + 2, CELL - 4, CELL - 4, 4);
        bctx.stroke();
      }
    }
    bctx.restore();
    return;
  }

  // Draining fuse along the bottom edge of each "foot" (the lowest filled cell
  // in each column of the piece). The tick shrinks from near the full cell width
  // toward its centre as the grace window empties.
  const frac = Math.max(0, Math.min(1, lockMs / LOCK_DELAY_MS));
  const h = shape.length, w = shape[0].length;
  bctx.save();
  bctx.lineCap = "round";
  bctx.lineWidth = 2.5;
  bctx.strokeStyle = color;
  bctx.shadowColor = color;
  bctx.shadowBlur = 4;
  bctx.globalAlpha = 0.72;
  for (let c = 0; c < w; c++) {
    let footR = -1;
    for (let r = 0; r < h; r++) if (shape[r][c]) footR = r;
    if (footR < 0) continue;
    const br = current.row + footR, bc = current.col + c;
    if (br < 0) continue;
    const half = (CELL * 0.5 - 4) * frac;   // drains to 0 as lockMs -> 0
    if (half <= 0.5) continue;
    const cx = bc * CELL + CELL / 2;
    const y = (br + 1) * CELL - 3;           // just inside the cell's bottom edge
    bctx.beginPath();
    bctx.moveTo(cx - half, y);
    bctx.lineTo(cx + half, y);
    bctx.stroke();
  }
  bctx.restore();
}

// Sprint on-board readout: the live timer (top-left) and score-vs-goal progress
// (top-right). Overlay-only — drawn with a heavy dark stroke so it stays legible
// over any tile a freshly-spawned piece might sit beneath. Shown only while a
// Sprint is actively being played.
function drawSprintHUD() {
  const time = formatPlayTime(sprintElapsedMs());
  const prog = `${Math.min(score, SPRINT_GOAL).toLocaleString()} / ${SPRINT_GOAL.toLocaleString()}`;
  bctx.save();
  bctx.font = `800 13px "Segoe UI", system-ui, sans-serif`;
  bctx.textBaseline = "top";
  bctx.lineJoin = "round";
  bctx.lineWidth = 3.5;
  bctx.strokeStyle = "rgba(0,0,0,0.75)";
  bctx.textAlign = "left";
  bctx.strokeText(`⏱ ${time}`, 6, 5);
  bctx.fillStyle = CALLOUT.continent;    // gold, matches the accent family
  bctx.fillText(`⏱ ${time}`, 6, 5);
  bctx.textAlign = "right";
  bctx.strokeText(prog, BOARD_W - 6, 5);
  bctx.fillStyle = "#ffffff";
  bctx.fillText(prog, BOARD_W - 6, 5);
  bctx.restore();
}

// Endless best-score ticker: the stored #1 to chase (top-right over the board),
// switching to "New best!" once this run has passed it. Overlay-only and
// read-only; shown only during an active endless run once a high score exists.
// Drawn with a heavy dark stroke so it stays legible over any tile beneath it.
function drawBestTicker() {
  if (!(bestScoreToBeat > 0)) return;
  const label = highScorePassed
    ? "👑 New best!"
    : `👑 Best ${bestScoreToBeat.toLocaleString()}`;
  bctx.save();
  bctx.font = `800 13px "Segoe UI", system-ui, sans-serif`;
  bctx.textBaseline = "top";
  bctx.textAlign = "right";
  bctx.lineJoin = "round";
  bctx.lineWidth = 3.5;
  bctx.strokeStyle = "rgba(0,0,0,0.75)";
  bctx.strokeText(label, BOARD_W - 6, 5);
  bctx.fillStyle = highScorePassed ? CALLOUT.highscore : "#cbd5ff";
  bctx.fillText(label, BOARD_W - 6, 5);
  bctx.restore();
}

function draw() {
  drawGrid();

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawTile(bctx, c * CELL, r * CELL, CELL, board[r][c]);
    }
  }

  // Merge-ready pulse — faintly outline settled groups one tile short of a clear.
  // Drawn here (over the tiles but UNDER the ghost / active merge hint / piece) so
  // it reads as a quiet background nudge and never competes with the active hint.
  // Optional (Settings › Merge-ready pulse) and read-only; active play only.
  if (started && !paused && !gameOver && Settings.mergeReady()) {
    const ready = mergeReadyCells();
    if (ready) drawMergeReady(ready);
  }

  if (!gameOver && current) {
    const country = COUNTRIES[current.country];
    // Next-piece ghost — a faint outline of where queue[0] would land, drawn
    // first so it sits UNDER the active ghost / merge hint and never competes
    // with them. Optional (Settings › Next-piece ghost, default off), read-only.
    if (Settings.nextGhost()) {
      const ng = nextGhostCells();
      if (ng) drawNextGhost(ng);
    }
    // Ghost — the landing-position outline. Optional (Settings › Ghost piece);
    // drawing it is read-only, so skipping it changes nothing but the view.
    if (Settings.ghost()) {
      const g = landingOffset();
      for (let r = 0; r < current.shape.length; r++) {
        for (let c = 0; c < current.shape[r].length; c++) {
          if (!current.shape[r][c]) continue;
          const br = current.row + r + g;
          const bc = current.col + c;
          if (br < 0) continue;
          roundedPath(bctx, bc * CELL + 2.5, br * CELL + 2.5, CELL - 5, CELL - 5, 4);
          bctx.save();
          bctx.globalAlpha = COLORS.ghostFill;
          bctx.fillStyle = country.color;
          bctx.fill();
          bctx.globalAlpha = COLORS.ghostStroke;
          bctx.lineWidth = 2;
          bctx.setLineDash([5, 3]);
          bctx.strokeStyle = country.color;
          bctx.stroke();
          bctx.restore();
        }
      }
      // Map pin: a round head with a point, sitting at the bottom-centre of the
      // piece's landing footprint. Compute the footprint's column span and lowest
      // landing row from the shape (the per-cell `bc`/`br` above are loop-scoped).
      let minBc = Infinity, maxBc = -Infinity, maxBr = -Infinity;
      for (let r = 0; r < current.shape.length; r++) {
        for (let c = 0; c < current.shape[r].length; c++) {
          if (!current.shape[r][c]) continue;
          const br = current.row + r + g, bc = current.col + c;
          if (bc < minBc) minBc = bc;
          if (bc > maxBc) maxBc = bc;
          if (br > maxBr) maxBr = br;
        }
      }
      if (maxBr >= 0) {
        const px = ((minBc + maxBc) / 2 + 0.5) * CELL;
        const py = maxBr * CELL + CELL * 0.42;
        const rad = CELL * 0.17;
        bctx.save();   // keep globalAlpha from leaking onto the active piece below
        bctx.globalAlpha = COLORS.pinFill;
        bctx.fillStyle = country.color;
        bctx.strokeStyle = "rgba(255,255,255,0.85)";
        bctx.lineWidth = 1.5;
        bctx.beginPath();
        bctx.arc(px, py, rad, Math.PI * 0.8, Math.PI * 2.2);
        bctx.lineTo(px, py + rad * 2.1);
        bctx.closePath();
        bctx.fill();
        bctx.stroke();
        bctx.restore();
      }
    }
    // Merge hint — glow the landing cells when a hard drop right now would
    // complete a city merge (or cascade into a continent clear). Optional and
    // read-only (Settings › Merge hint); it only draws, never changes play.
    if (Settings.mergeHint()) {
      const hint = mergeHintCells();
      if (hint) drawMergeHint(hint);
      // Merge-hint sound: the first frame a *continent-clear* opportunity appears
      // (the stronger, continent-hue glow), play one quiet rising cue. Debounced
      // on the no->yes edge so it fires once per appearance, not every frame;
      // plain country-hue merge hints stay silent (too frequent). Music.cue
      // respects the mute toggle and no-ops before the AudioContext is unlocked.
      const nowContinent = !!(hint && hint.continent);
      if (nowContinent && !lastContinentHint) Music.cue("hint");
      lastContinentHint = nowContinent;
    } else {
      lastContinentHint = false;   // hint disabled — reset the edge detector
    }
    // Active piece
    for (let r = 0; r < current.shape.length; r++) {
      for (let c = 0; c < current.shape[r].length; c++) {
        if (!current.shape[r][c]) continue;
        const br = current.row + r;
        const bc = current.col + c;
        if (br < 0) continue;
        drawTile(bctx, bc * CELL, br * CELL, CELL, {
          kind: "city",
          color: country.color,
          code: current.codes[r][c],
        });
      }
    }
    // Lock-delay grace cue — drawn last (over the piece) only while the piece is
    // actually resting in its grace window. `grounded` is only ever set when lock
    // delay is on, but gate on lockDelayActive() too so the setting-off path draws
    // nothing. Overlay-only / read-only.
    if (grounded && lockMs > 0 && lockDelayActive()) drawLockDelayCue();
  }

  // Over-board readouts (below any floating callouts): Sprint shows its
  // timer + goal; an endless run shows the best-score ticker instead.
  if (sprint && started && !gameOver) drawSprintHUD();
  else if (currentMode() === "endless" && started && !gameOver) drawBestTicker();

  drawEffects(performance.now());
  // Resume countdown number, on top of everything (but never while the pause
  // overlay is up or the run is over).
  if (resumeMs > 0 && started && !paused && !gameOver) drawResumeCountdown();
  renderPresenceStrip();
}

// Big centred "3 · 2 · 1" over the board during a resume countdown (see
// RESUME_STEP_MS / loop). Overlay-only — reads resumeMs and draws; it never
// touches the board, score, events, or level. Each digit pops in slightly large,
// dims the board a touch so it reads, then fades out as it expires.
function drawResumeCountdown() {
  const n = Math.ceil(resumeMs / RESUME_STEP_MS);
  if (n <= 0) return;
  // Life of the current digit: 1 at its start -> 0 as it expires. The `|| STEP`
  // keeps a digit at full life on the exact boundary (e.g. resumeMs === 1200).
  const life = (resumeMs % RESUME_STEP_MS || RESUME_STEP_MS) / RESUME_STEP_MS;
  const ease = 1 - Math.pow(life, 2);        // 0 at the digit's start -> 1 at its end
  bctx.save();
  // Dim the board behind the number so it stays legible over any tiles.
  bctx.globalAlpha = 0.4 * life;
  bctx.fillStyle = "#0b1020";
  bctx.fillRect(0, 0, BOARD_W, BOARD_H);
  const cx = BOARD_W / 2, cy = BOARD_H / 2;
  const scale = 1.15 - 0.15 * ease;          // pops in a touch larger, settles
  bctx.globalAlpha = Math.max(0, Math.min(1, life * 2.2));   // fade out as it expires
  bctx.translate(cx, cy);
  bctx.scale(scale, scale);
  bctx.font = `800 ${Math.round(CELL * 2.6)}px "Segoe UI", system-ui, sans-serif`;
  bctx.textAlign = "center";
  bctx.textBaseline = "middle";
  bctx.lineJoin = "round";
  bctx.lineWidth = 10;
  bctx.strokeStyle = "rgba(0,0,0,0.72)";
  bctx.strokeText(String(n), 0, 0);
  bctx.fillStyle = CALLOUT.resume;
  bctx.fillText(String(n), 0, 0);
  bctx.restore();
}

// Continent presence strip (desktop, opt-in via Settings › Continent strip,
// default off). A one-glance, read-only count of how many *country* (merged)
// tiles each continent currently has on the board, so a player can see which
// continent is closest to a >=3-tile continent clear without counting cells by
// eye. It reads `board` only and writes solely to its own DOM nodes — never the
// score, events, level, or the board itself; same read-only discipline as the
// stats counters and the pause minimap. Driven from draw() every frame, but a
// small signature guard rebuilds the DOM only when the counts (or the on/off
// setting) actually change, so the per-frame call is cheap — a 180-cell scan and
// a string compare. The strip is forced off on phones via CSS (the one-screen
// grid has no room); JS gating + CSS both keep it desktop-only.
let presenceSig = null;
function renderPresenceStrip() {
  if (!el.presence) return;                 // older cached HTML without the element
  if (!Settings.presence()) {
    if (presenceSig !== "off") {
      el.presence.classList.add("hidden");
      if (el.presenceRows) el.presenceRows.innerHTML = "";
      presenceSig = "off";
    }
    return;
  }
  // Count country (merged) tiles per continent — a pure read of the board.
  const counts = {};
  if (board) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = board[r][c];
        if (t && t.kind === "country") counts[t.continent] = (counts[t.continent] || 0) + 1;
      }
    }
  }
  const keys = Object.keys(CONTINENTS).filter((k) => counts[k] > 0);
  const sig = keys.map((k) => `${k}:${counts[k]}`).join(",");
  if (sig === presenceSig) return;          // unchanged — no DOM churn
  presenceSig = sig;

  if (!el.presenceRows) return;
  el.presenceRows.innerHTML = "";
  if (!keys.length) { el.presence.classList.add("hidden"); return; }
  for (const k of keys) {
    const cont = CONTINENTS[k];
    const row = document.createElement("div");
    row.className = "pres-row";
    // >= CONTINENT_MIN country tiles means a clear is one adjacency away — flag it.
    if (counts[k] >= CONTINENT_MIN) row.classList.add("near");
    row.style.setProperty("--hue", cont.swatch);
    const dot = document.createElement("span");
    dot.className = "pres-dot";
    dot.style.background = cont.swatch;
    const mk = continentMarkerSVG(k, "pres-marker");   // CSS-gated colourblind shape
    const name = document.createElement("span");
    name.className = "pres-name";
    name.textContent = cont.name;
    const n = document.createElement("b");
    n.className = "pres-count";
    n.textContent = String(counts[k]);
    row.appendChild(dot);
    if (mk) row.appendChild(mk);
    row.appendChild(name);
    row.appendChild(n);
    el.presenceRows.appendChild(row);
  }
  el.presence.classList.remove("hidden");
}

// Draw one piece centred — by its filled bounding box, so every shape sits
// visually centred — within a rectangular slot of a canvas. `alpha` fades the
// whole piece (used to grey out a locked-out hold slot, and to recede the later
// pieces in the Next queue).
function drawPieceSlot(ctx, piece, x, y, w, h, cell, alpha) {
  if (!piece) return;
  const country = COUNTRIES[piece.country];
  let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
  for (let r = 0; r < piece.shape.length; r++) {
    for (let c = 0; c < piece.shape[r].length; c++) {
      if (!piece.shape[r][c]) continue;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
  }
  const offX = x + (w - (maxC - minC + 1) * cell) / 2;
  const offY = y + (h - (maxR - minR + 1) * cell) / 2;
  ctx.save();
  if (alpha != null) ctx.globalAlpha = alpha;
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (!piece.shape[r][c]) continue;
      drawTile(ctx, offX + (c - minC) * cell, offY + (r - minR) * cell, cell, {
        kind: "city",
        color: country.color,
        code: piece.codes[r][c],
      });
    }
  }
  // Faint per-type accent (Settings › Type accents, default on): a thin rounded
  // underline in the tetromino's fixed hue, centred below the piece's filled
  // bounding box. Drawn inside the slot's alpha so faded queue pieces fade their
  // accent too; kept clear of the cells so it never competes with the colours
  // that carry the gameplay. View-only — reads the setting and the piece type.
  if (piece.type && TYPE_ACCENT[piece.type] &&
      typeof Settings !== "undefined" && Settings.typeTint()) {
    const bw = (maxC - minC + 1) * cell;
    const bh = (maxR - minR + 1) * cell;
    const barW = Math.max(cell, bw * 0.66);
    const barH = Math.max(2, Math.round(cell * 0.14));
    const bx = offX + (bw - barW) / 2;
    const by = offY + bh + Math.max(3, Math.round(cell * 0.18));
    ctx.globalAlpha = (alpha != null ? alpha : 1) * 0.85;
    ctx.fillStyle = TYPE_ACCENT[piece.type];
    roundedPath(ctx, bx, by, barW, barH, barH / 2);
    ctx.fill();
  }
  ctx.restore();
}

// The hold slot: a single centred piece, greyed while it is locked out.
function drawHold() {
  hctx.fillStyle = COLORS.previewBg;
  hctx.fillRect(0, 0, HOLD_W, HOLD_H);
  drawPieceSlot(hctx, hold, 0, 0, HOLD_W, HOLD_H,
    PREVIEW_CELL, holdUsed ? 0.32 : null);
}

// The Next preview: the upcoming QUEUE_SIZE pieces stacked top-to-bottom, the
// next-up piece on top. Later pieces recede slightly so the order reads at a
// glance; thin separators divide the slots.
function drawQueue() {
  nctx.fillStyle = COLORS.previewBg;
  nctx.fillRect(0, 0, NEXT_W, NEXT_H);
  const slotH = NEXT_H / QUEUE_SIZE;
  for (let i = 0; i < QUEUE_SIZE; i++) {
    if (i > 0) {
      nctx.save();
      nctx.strokeStyle = COLORS.gridEdge;
      nctx.lineWidth = 1;
      nctx.beginPath();
      nctx.moveTo(8, i * slotH + 0.5);
      nctx.lineTo(NEXT_W - 8, i * slotH + 0.5);
      nctx.stroke();
      nctx.restore();
    }
    // First piece full strength; the one behind it fades back a touch.
    const alpha = i === 0 ? null : (i === 1 ? 0.72 : 0.5);
    drawPieceSlot(nctx, queue[i], 0, i * slotH, NEXT_W, slotH,
      PREVIEW_CELL, alpha);
  }
}

/* ------------------------------- HUD ---------------------------------- */
function updateHUD() {
  el.score.textContent = String(score);
  el.level.textContent = String(level);
  el.lines.textContent = String(lines);
}

// Sidebar combo counter. It shows the live chain depth as a cascade resolves and
// lights up at 2+; after a short hold it fades back to idle. Purely a readout —
// it reflects scoring, it never drives it.
let chainResetTimer = null;
function setChain(n) {
  if (!el.chain) return;
  // Only a real chain (2+ scoring passes in one resolve) lights the counter; a
  // lone merge or clear isn't a combo and shouldn't flash the sidebar.
  if (n < 2) return;
  if (chainResetTimer) { clearTimeout(chainResetTimer); chainResetTimer = null; }
  el.chain.textContent = `×${n}`;
  el.chain.classList.remove("hot");
  void el.chain.offsetWidth;              // restart the pop animation
  el.chain.classList.add("active", "hot");
  chainResetTimer = setTimeout(resetChain, 1400);
}

function resetChain() {
  if (chainResetTimer) { clearTimeout(chainResetTimer); chainResetTimer = null; }
  if (!el.chain) return;
  el.chain.textContent = "—";
  el.chain.classList.remove("active", "hot");
}

function buildLegend() {
  const legend = document.getElementById("legend");
  legend.innerHTML = "";
  for (const key of Object.keys(CONTINENTS)) {
    const cont = CONTINENTS[key];
    const wrap = document.createElement("div");
    wrap.className = "cont";
    wrap.style.setProperty("--hue", cont.swatch);   // tints the row (style.css)

    const head = document.createElement("div");
    head.className = "cont-head";
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = cont.swatch;
    sw.style.color = cont.swatch;      // drives the swatch's hue-matched glow
    head.appendChild(sw);
    // Colourblind shape marker (shown only when Settings › Colourblind markers
    // is on, via the body.cb-markers CSS gate), mirroring the on-tile marker.
    const mk = continentMarkerSVG(key, "cont-marker");
    if (mk) head.appendChild(mk);
    head.appendChild(document.createTextNode(cont.name));

    const list = document.createElement("div");
    list.className = "countries";
    const names = roster
      .filter((k) => COUNTRIES[k].continent === key)
      .map((k) => `${COUNTRIES[k].flag} ${COUNTRIES[k].name}`)
      .join("  ·  ");
    list.textContent = names;

    wrap.appendChild(head);
    wrap.appendChild(list);
    legend.appendChild(wrap);
  }
}

// Low-level overlay setter. Hides the high-score extras (name entry + table) by
// default; callers that want them (start screen, game over) re-show them after.
function showOverlay(title, text, btnLabel) {
  el.overlayTitle.textContent = title;
  el.overlayText.textContent = text;
  el.overlayBtn.textContent = btnLabel;
  el.overlayNameForm.classList.add("hidden");
  el.overlayScores.classList.add("hidden");
  if (el.overlayStats) el.overlayStats.classList.add("hidden");
  if (el.overlayBadges) el.overlayBadges.classList.add("hidden");
  if (el.overlayCombo) el.overlayCombo.classList.add("hidden");
  if (el.overlayShareBtn) el.overlayShareBtn.classList.add("hidden");
  if (el.minimap) el.minimap.classList.add("hidden");
  if (el.practice) el.practice.classList.add("hidden");
  if (el.gameoverBoard) el.gameoverBoard.classList.add("hidden");
  if (el.overlaySparkline) el.overlaySparkline.classList.add("hidden");
  if (el.overlayModeBtn) el.overlayModeBtn.classList.add("hidden");
  if (el.overlayModeBtn2) el.overlayModeBtn2.classList.add("hidden");
  if (el.overlayDaily) el.overlayDaily.classList.add("hidden");
  el.overlay.classList.remove("hidden");
}

function hideOverlay() {
  el.overlay.classList.add("hidden");
}

// The three play modes and their button labels, in the order the mode buttons
// offer them. The primary button restarts the CURRENT mode; the two secondary
// mode buttons offer the other two, so no mode is ever a dead end.
const MODES = ["endless", "daily", "sprint"];
const MODE_LABEL = { endless: "Endless", daily: "Daily", sprint: "Sprint" };

// Fill the two secondary overlay buttons with the modes OTHER than `current`
// (e.g. current "endless" -> "Daily" and "Sprint"). Pass null to hide both.
// Each button carries the mode it starts in `dataset.mode`; the shared click
// handler reads that and launches it.
function setModeButtons(current) {
  const others = current == null ? [] : MODES.filter((m) => m !== current);
  const btns = [el.overlayModeBtn, el.overlayModeBtn2];
  btns.forEach((btn, i) => {
    if (!btn) return;
    const m = others[i];
    if (!m) { btn.classList.add("hidden"); return; }
    btn.dataset.mode = m;
    btn.textContent = MODE_LABEL[m];
    btn.classList.remove("hidden");
  });
}

// One-line daily status on an overlay (date + today's best). Hidden by default.
function showDailyTag(text) {
  if (!el.overlayDaily) return;
  el.overlayDaily.textContent = text;
  el.overlayDaily.classList.remove("hidden");
}

// Best-cascade-chain goal line for a mode ("Best chain: ×N — can you beat it?").
// Shown on the start screen and on a game over; hidden until a real chain (2+
// passes) has been recorded, since a lone merge isn't a combo worth chasing.
function showComboTag(mode) {
  if (!el.overlayCombo) return;
  const b = Combo.best(mode);
  if (b < 2) { el.overlayCombo.classList.add("hidden"); return; }
  el.overlayCombo.textContent = `🏆 Best chain: ×${b} — can you beat it?`;
  el.overlayCombo.classList.remove("hidden");
}

function dailyStatus() {
  const b = Daily.best();
  const base = b > 0 ? `today's best ${b.toLocaleString()}` : "no score yet today";
  const s = Daily.streak();
  return s > 0 ? `${base} · 🔥 ${s}-day streak` : base;
}

// Sidebar indicator shown only while a Daily Challenge or Sprint is being played.
function updateModeTag() {
  if (!el.modeTag) return;
  if (challenge) {
    el.modeTag.textContent = `🗓 Daily · ${Daily.todayKey()}`;
    el.modeTag.classList.remove("hidden");
  } else if (sprint) {
    el.modeTag.textContent = `🏁 Sprint · reach ${SPRINT_GOAL.toLocaleString()}`;
    el.modeTag.classList.remove("hidden");
  } else {
    el.modeTag.classList.add("hidden");
  }
}

// Live Sprint play time (ms): the banked play time plus the open segment while
// actually playing. Uses the same segmented clock as the stats panel, so
// paused / backgrounded stretches are excluded and the on-board timer matches
// the final recorded time exactly.
function sprintElapsedMs() {
  if (!stats) return 0;
  return paused ? stats.playMs : stats.playMs + (performance.now() - stats.segMs);
}

// Cap on the number of run-recap samples kept. Past this, the array is halved
// (every other point dropped) and the cadence doubled, so even a very long run
// keeps a bounded, shape-preserving sparkline.
const SPARK_MAX = 180;

// Sample (active-play ms, score) for the game-over run-recap sparkline. Called
// from live play in loop() each frame, but only records when the cadence has
// elapsed. READ-ONLY wrt game state — it only reads `score` and the segmented
// play clock; it never writes board / score / events / level.
function sampleRunScore(nowMs) {
  if (!stats) return;
  const t = stats.playMs + (nowMs - stats.segMs);   // live active-play ms
  if (t - stats.lastSampleMs < stats.sampleStepMs) return;
  // Cumulative continent-clear / deep-chain counts ride along with each sample, so
  // the recap renderer can pip the line wherever those counts jumped. Cumulative
  // (not per-interval) means down-sampling needs no special merge: the delta
  // between two surviving samples still captures every jump that fell between them.
  stats.scoreSamples.push({ t, s: score, c: stats.continents, k: stats.deepChains });
  stats.lastSampleMs = t;
  if (stats.scoreSamples.length > SPARK_MAX) {
    stats.scoreSamples = stats.scoreSamples.filter((_, i) => i % 2 === 0);
    stats.sampleStepMs *= 2;
    stats.lastSampleMs = stats.scoreSamples[stats.scoreSamples.length - 1].t;
  }
}

// Format accumulated play time (ms) as m:ss.
function formatPlayTime(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// The run's most-used continent, by city tiles placed. Returns its definition
// (with name + swatch) or null if nothing was placed (e.g. an instant top-out).
function topContinent() {
  let bestKey = null, bestN = 0;
  for (const k of Object.keys(stats.continentUse)) {
    if (stats.continentUse[k] > bestN) { bestN = stats.continentUse[k]; bestKey = k; }
  }
  return bestKey && CONTINENTS[bestKey] ? { key: bestKey, def: CONTINENTS[bestKey] } : null;
}

// Paint and reveal the end-of-game run-stats panel from the run-scoped `stats`
// tallies. Read-only wrt game state — it only reads the counters. Rebuilt each
// call; shown on game over (endless and daily), never on pause or the start
// screen (showOverlay hides it; endGame re-reveals it).
function showRunStats() {
  const box = el.overlayStats;
  if (!box || !stats) return;
  while (box.firstChild) box.removeChild(box.firstChild);

  const title = document.createElement("div");
  title.className = "scores-title";
  title.textContent = "This run";
  box.appendChild(title);

  const grid = document.createElement("div");
  grid.className = "runstats-grid";

  const addRow = (label, value) => {
    const l = document.createElement("span");
    l.className = "rs-label";
    l.textContent = label;
    const v = document.createElement("span");
    v.className = "rs-val";
    if (typeof value === "string") v.textContent = value;
    else v.appendChild(value);
    grid.appendChild(l);
    grid.appendChild(v);
  };

  addRow("Time played", formatPlayTime(stats.playMs));
  addRow("Merges", String(stats.merges));
  addRow("Continent clears", String(stats.continents));
  addRow("Rows cleared", String(stats.rows));
  addRow("Biggest merge", stats.biggestMerge > 0 ? `${stats.biggestMerge} tiles` : "—");
  addRow("Deepest chain", stats.deepestChain > 0 ? `×${stats.deepestChain}` : "—");

  const top = topContinent();
  if (top) {
    const wrap = document.createElement("span");
    wrap.className = "rs-cont";
    const dot = document.createElement("span");
    dot.className = "rs-dot";
    dot.style.background = top.def.swatch;
    wrap.appendChild(dot);
    wrap.appendChild(document.createTextNode(top.def.name));
    addRow("Top continent", wrap);
  } else {
    addRow("Top continent", "—");
  }

  box.appendChild(grid);
  box.classList.remove("hidden");
}

// Paint and reveal the achievements badge grid from the persisted Badges state
// (see badges.js). Shown on the start screen and every game-over overlay (never
// on pause — showOverlay hides it, and only the start/game-over paths call this).
// Read-only wrt game state: it only reads the earned set. Rebuilt each call with
// textContent, so no injection. Tolerant of a headless/test context without the
// Badges module.
function showBadges() {
  const box = el.overlayBadges;
  if (!box || typeof Badges === "undefined") return;
  while (box.firstChild) box.removeChild(box.firstChild);

  const c = Badges.count();
  const title = document.createElement("div");
  title.className = "scores-title";
  title.textContent = `Badges (${c.earned}/${c.total})`;
  box.appendChild(title);

  const grid = document.createElement("div");
  grid.className = "badge-grid";
  for (const b of Badges.all()) {
    const earned = Badges.isEarned(b.id);
    const cell = document.createElement("div");
    cell.className = "badge" + (earned ? " earned" : " locked");
    cell.title = earned ? b.desc : `Locked — ${b.desc}`;

    const icon = document.createElement("span");
    icon.className = "badge-icon";
    icon.textContent = earned ? b.icon : "🔒";

    const name = document.createElement("span");
    name.className = "badge-name";
    name.textContent = b.name;

    cell.appendChild(icon);
    cell.appendChild(name);
    grid.appendChild(cell);
  }
  box.appendChild(grid);
  box.classList.remove("hidden");
}

// Reveal the high-score table inside the current overlay, optionally
// highlighting a freshly-saved run at `highlightRank` (0-based, -1 for none).
function showScores(highlightRank) {
  Scores.renderInto(el.overlayScores, highlightRank == null ? -1 : highlightRank);
  el.overlayScores.classList.remove("hidden");
}

// A tiny spoiler-free row of continent squares for the Daily share card: the
// continents this run leaned on most (by city tiles placed, same source as the
// stats panel's "top continent"), ordered by use and sized roughly in
// proportion, capped so the row stays short. Reveals nothing about the board.
function shareSquares() {
  if (!stats) return "";
  const entries = Object.keys(stats.continentUse)
    .map((k) => [k, stats.continentUse[k]])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!entries.length) return "";
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const CAP = 8;
  let out = "", used = 0;
  for (const [k, n] of entries) {
    if (used >= CAP) break;
    let cnt = Math.max(1, Math.round((n / total) * 5));
    cnt = Math.min(cnt, CAP - used);
    out += (SHARE_SQUARE[k] || "⬜").repeat(cnt);
    used += cnt;
  }
  return out;
}

// Build the spoiler-free Daily result card copied to the clipboard. Date, final
// score + level, the continent-square summary, the live streak, and the play
// link — nothing that spoils the day's board. Call at Daily game over, after
// Daily.record() has run (so the streak is up to date).
function buildDailyShareText() {
  const parts = [`Atlas Drop Daily ${Daily.todayKey()}`,
    `Score ${score.toLocaleString()} · Level ${level}`];
  const squares = shareSquares();
  if (squares) parts.push(squares);
  const s = Daily.streak();
  if (s > 0) parts.push(`🔥 ${s}-day streak`);
  parts.push(PLAY_URL);
  return parts.join("\n");
}

// Copy text to the clipboard. Prefers the async Clipboard API; falls back to a
// hidden-textarea execCommand so it still works from a file:// URL (and older
// browsers). No network — this is a local clipboard write only. Resolves to
// true on success, false if the browser blocked every path.
function fallbackCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => fallbackCopy(text),
    );
  }
  return Promise.resolve(fallbackCopy(text));
}

// Briefly reflect a copy attempt on the Share button, then restore its label.
let shareLabelTimer = null;
function flashShareLabel(msg) {
  const btn = el.overlayShareBtn;
  if (!btn) return;
  if (shareLabelTimer) { clearTimeout(shareLabelTimer); shareLabelTimer = null; }
  btn.textContent = msg;
  shareLabelTimer = setTimeout(() => {
    btn.textContent = "Share result";
    shareLabelTimer = null;
  }, 1500);
}

// A Sprint run reached SPRINT_GOAL — end it as a win. Routes through the normal
// game-over path (endGame) so pause/music/stats are closed out the same way;
// `sprintWon` tells endGame to show the finish-time result instead of "Game Over".
// Idempotent: a second call (e.g. the loop firing the same frame) is a no-op.
function winSprint() {
  if (gameOver) return;
  sprintWon = true;
  gameOver = true;
  goSnapPiece = null;           // a win, not a top-out: the replay shows just the board
  awardBadge("sprint-clear");   // reached the goal — the Sprinter badge is earned
  updateHUD();
  endGame();
}

function endGame() {
  Music.pause();
  padStopAllRepeats();   // no held-direction repeat survives game over
  resetKeyRepeat();      // nor any keyboard DAS/ARR auto-repeat
  Coachmarks.dismiss();  // clear any first-play hint so the game-over overlay is clean

  // Snapshot the final board, before any reset path, so the game-over overlay can
  // show how the run ended (see renderGameOverReplay). goSnapPiece was already set
  // where gameOver was raised (the unplaceable piece, or null on a board overflow /
  // Sprint win). References, not copies — nothing mutates these arrays after game
  // over, and newGame reassigns `board`/`current` to fresh objects on restart.
  goSnapBoard = board;

  // Close out the active-play clock for the stats panel. Game over only ever
  // fires from live play (never while paused), so the current segment is open.
  if (stats) {
    stats.playMs += performance.now() - stats.segMs;
    // A final sample so the recap sparkline ends exactly at the finishing score,
    // carrying the final continent-clear / deep-chain counts for a last pip.
    stats.scoreSamples.push({ t: stats.playMs, s: score, c: stats.continents, k: stats.deepChains });
  }

  if (sprint) {
    // Sprint keeps its own best-time record (its own localStorage key); it never
    // enters the endless top-10 table, and the name entry doesn't appear here. A
    // time is only recorded on a WIN (the goal was reached) — a top-out short of
    // it is a did-not-finish and records nothing.
    const ms = stats ? stats.playMs : 0;
    if (sprintWon) {
      const res = Sprint.record(SPRINT_GOAL, ms);
      const verdict = res.isNew
        ? `New best time: ${formatPlayTime(res.best)}!`
        : `Best time: ${formatPlayTime(res.best)}.`;
      showOverlay("Sprint Clear!",
        `You reached ${SPRINT_GOAL.toLocaleString()} in ${formatPlayTime(ms)}.`,
        "Play again");
      showDailyTag(`🏁 Sprint · ${verdict}`);
    } else {
      const bestMs = Sprint.best(SPRINT_GOAL);
      showOverlay("Game Over",
        `Topped out at ${score.toLocaleString()} of ${SPRINT_GOAL.toLocaleString()}.`,
        "Play again");
      showDailyTag(bestMs > 0
        ? `🏁 Sprint · best time ${formatPlayTime(bestMs)}`
        : `🏁 Sprint · reach ${SPRINT_GOAL.toLocaleString()} as fast as you can`);
    }
    showRunStats();               // this run's summary, below the sprint tag
    renderGameOverReplay();       // how it ended: the final board snapshot
    renderRunRecapSparkline();    // the shape of the run: score over time
    showComboTag("sprint");       // best-chain goal for this mode
    showBadges();                 // achievements earned / still to unlock
    setModeButtons("sprint");     // offer a switch to Endless or Daily
    pendingRun = null;
    return;
  }

  if (challenge) {
    // Daily runs keep their own board: record against today's best (its own
    // localStorage key) — they never enter the endless top-10 table, and the
    // endless table / name entry don't appear here.
    const res = Daily.record(score);
    if (res.streak >= 7) awardBadge("streak-7");   // 7-day Daily streak badge
    const verdict = res.isNew && score > 0
      ? `New daily best: ${res.best.toLocaleString()}!`
      : (res.best > 0 ? `Today's best: ${res.best.toLocaleString()}.` : "");
    const streakTag = res.streak > 0 ? ` · 🔥 ${res.streak}-day streak` : "";
    showOverlay("Game Over", `You scored ${score.toLocaleString()} on today's Daily Challenge.`, "Play again");
    showDailyTag(`🗓 Daily · ${Daily.todayKey()}${verdict ? " · " + verdict : ""}${streakTag}`);
    showRunStats();               // this run's summary, below the daily tag
    renderGameOverReplay();       // how it ended: the final board snapshot
    renderRunRecapSparkline();    // the shape of the run: score over time
    // Snapshot the spoiler-free share card now (Daily.record has run, so the
    // streak is current) and reveal the Share button for this game over only.
    dailyShareText = buildDailyShareText();
    if (el.overlayShareBtn) {
      el.overlayShareBtn.textContent = "Share result";
      el.overlayShareBtn.classList.remove("hidden");
    }
    showComboTag("daily");        // best-chain goal for this mode
    showBadges();                 // achievements earned / still to unlock
    setModeButtons("daily");      // offer a switch to Endless or Sprint
    pendingRun = null;
    return;
  }

  showOverlay("Game Over", `You scored ${score.toLocaleString()} across ${level} level(s).`, "Play again");
  showRunStats();                 // this run's summary, shown with the table / name entry
  renderGameOverReplay();         // how it ended: the final board snapshot
  renderRunRecapSparkline();      // the shape of the run: score over time
  showComboTag("endless");        // best-chain goal for this mode
  showBadges();                   // achievements earned / still to unlock
  if (Scores.qualifies(score)) {
    // New top-10 run — ask for a name before showing anything else. The mode
    // button stays hidden here so a stray click can't discard the pending run;
    // it reappears once the name is saved (saveHighScore).
    pendingRun = { score, level, lines };
    el.overlayNameInput.value = "";
    el.overlayNameForm.classList.remove("hidden");
    el.overlayNameInput.focus();
  } else {
    pendingRun = null;
    setModeButtons("endless");    // offer Daily or Sprint
    showScores(-1);
  }
}

// Save the pending run under the typed name, then show the table with it lit up.
function saveHighScore() {
  if (!pendingRun) return;
  const rank = Scores.add({
    name: el.overlayNameInput.value,
    score: pendingRun.score,
    level: pendingRun.level,
    lines: pendingRun.lines,
  });
  pendingRun = null;
  el.overlayNameForm.classList.add("hidden");
  // Hand the keyboard back to the game so R / Play-again work right after saving.
  el.overlayNameInput.blur();
  setModeButtons("endless");      // now safe to offer Daily / Sprint
  showScores(rank);
  el.overlayBtn.focus();
}

/* ------------------------------- Loop --------------------------------- */
function loop(time = 0) {
  const delta = time - lastTime;
  lastTime = time;
  if (started && !paused && !gameOver) {
    if (resumeMs > 0) {
      // Resume countdown is running: freeze gravity and the play clock while the
      // "3 · 2 · 1" ticks over the board, then normal play resumes on its own.
      // Pinning segMs to now each frame keeps the countdown out of the stats /
      // Sprint play-clock (same effect as paused time), with at most one frame
      // of slack when it ends.
      resumeMs = Math.max(0, resumeMs - delta);
      if (stats) stats.segMs = time;
      dropCounter = 0;        // start a full gravity interval after "go" — no instant drop
    } else if (sprint && score >= SPRINT_GOAL) {
      // Sprint: finishing the goal ends the run immediately (caught here too, not
      // just at a lock, so soft-drop points that cross the line also win). winSprint
      // is idempotent, so firing it here and at a lock the same frame is harmless.
      winSprint();
    } else {
      tickKeyRepeat(delta);   // keyboard DAS/ARR auto-repeat (held ← / → / ↓)
      tickGravity(delta);
      // Endless: catch the score crossing the high-score line via soft-drop
      // points too (merge/row crossings are caught at the lock). One-shot.
      checkHighScorePass();
      checkScoreBadges();   // soft-drop points can cross a score-milestone badge too
      sampleRunScore(time); // record the score curve for the game-over recap sparkline
    }
  }
  draw();
  requestAnimationFrame(loop);
}

// One frame of gravity, with lock delay folded in. When lock delay is on
// (default) and the piece is resting on the stack, the grace window counts down
// instead of gravity — the piece only locks when the window expires — so a player
// can slide or rotate it into a merge slot at the last moment (onPieceShifted
// refreshes the window, capped). When lock delay is off, or the piece is still
// airborne, this is exactly the old gravity: accumulate time and drop a row (or
// lock, via softDropGravity) when the interval elapses. Timing only — it never
// touches the board, score, events, level or the seeded piece stream, so
// cascades, top-out and Daily determinism are unchanged.
function tickGravity(delta) {
  if (lockDelayActive() && collides(current, 1, 0)) {
    if (!grounded) { grounded = true; lockMs = LOCK_DELAY_MS; }   // just landed
    lockMs -= delta;
    dropCounter = 0;                       // no gravity accrues while resting
    if (lockMs <= 0) { grounded = false; lockAndAdvance(); }
    return;
  }
  grounded = false;                        // airborne again, or lock delay off: fall
  dropCounter += delta;
  if (dropCounter > dropInterval) {
    softDropGravity();
    dropCounter = 0;
  }
}

// Gravity tick (no soft-drop score). With lock delay on, this is only ever reached
// while the piece is airborne (tickGravity routes a resting piece to the grace
// window), so the collide-below branch locks only when lock delay is off.
function softDropGravity() {
  if (!collides(current, 1, 0)) {
    current.row += 1;
  } else {
    lockAndAdvance();
  }
}

// Pause / resume the current run. Shared by the P key and the on-screen Pause
// button so both do exactly the same thing. No-op before play starts or once
// the game is over. Always clears any held-direction auto-repeat (see the pad)
// so a pause can't leave the piece sliding.
// Board snapshot: a small, non-interactive picture of a board state, drawn into
// a given canvas with MINI_CELL tiles. Shared by the pause minimap (a read of the
// live board so a returning player can re-read the situation) and the game-over
// replay (the board captured at top-out). READ-ONLY — it only reads the arrays it
// is handed; it never mutates game state, score, or the main board canvas.
function drawSnapTile(ctx, c, r, t) {
  const x = c * MINI_CELL, y = r * MINI_CELL;
  if (t.kind === "country") {
    // Continent-hue dot for a merged country tile.
    const hue = (CONTINENTS[t.continent] && CONTINENTS[t.continent].swatch) || t.color;
    ctx.fillStyle = hue;
    ctx.beginPath();
    ctx.arc(x + MINI_CELL / 2, y + MINI_CELL / 2, MINI_CELL * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Country-colour square for a city tile.
    ctx.fillStyle = t.color;
    ctx.fillRect(x + 0.5, y + 0.5, MINI_CELL - 1, MINI_CELL - 1);
  }
}

// Paint `boardArr` (and, if given, the falling `piece` overlaid in its country
// colour) into `canvas`/`ctx`. The canvas buffer is sized straight from
// devicePixelRatio, so there is no layout dependency and render order is free.
function renderBoardSnapshot(ctx, canvas, boardArr, piece) {
  if (!ctx || !canvas || !boardArr) return;
  const dpr = window.devicePixelRatio || 1;
  const bw = Math.round(MINI_W * dpr), bh = Math.round(MINI_H * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Board background gradient (same palette as the main board).
  const bg = ctx.createLinearGradient(0, 0, 0, MINI_H);
  bg.addColorStop(0, COLORS.boardTop);
  bg.addColorStop(1, COLORS.boardBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, MINI_W, MINI_H);

  // Locked tiles.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = boardArr[r][c];
      if (t) drawSnapTile(ctx, c, r, t);
    }
  }

  // Overlay the falling piece (not yet in `boardArr`) in its country colour with
  // a light outline, so the snapshot shows exactly where that piece sits.
  if (piece) {
    const color = (COUNTRIES[piece.country] && COUNTRIES[piece.country].color) || "#ffffff";
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[r].length; c++) {
        if (!piece.shape[r][c]) continue;
        const br = piece.row + r, bc = piece.col + c;
        if (br < 0 || br >= ROWS || bc < 0 || bc >= COLS) continue;
        const x = bc * MINI_CELL, y = br * MINI_CELL;
        ctx.fillStyle = color;
        ctx.fillRect(x + 0.5, y + 0.5, MINI_CELL - 1, MINI_CELL - 1);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1, y + 1, MINI_CELL - 2, MINI_CELL - 2);
      }
    }
  }
}

// Pause minimap: a snapshot of the LIVE board (plus the active piece, while a
// game is in progress) drawn fresh every time the pause overlay opens.
function renderPauseMinimap() {
  const piece = (started && !gameOver && current) ? current : null;
  renderBoardSnapshot(mctx, miniCanvas, board, piece);
}

// Pause practice note: one quiet, read-only "best move waiting" coach on the
// pause overlay, below the board snapshot. It reads the live board with the
// same findGroups the resolve step uses and names the single most-advanced
// near-miss of each kind — the continent closest to a >=3 clear (its hue dot +
// "N/3 country tiles") and the country closest to a >=4 merge (its colour +
// "N/4 cities") — so a returning player sees their best opportunity at a glance
// without counting tiles by eye. READ-ONLY: it never touches board / score /
// events / level (findGroups builds its own seen board; we only read sizes and
// write our own DOM). A settled board can't hold a full group (it would have
// resolved), so sizes top out at MERGE_MIN-1 / CONTINENT_MIN-1. Shown only on
// pause (togglePause reveals it; showOverlay hides it for start / game over);
// stays blank when nothing is 2+ tiles along, so it never nags with noise.
function bestNearMiss() {
  let country = null;    // { size, color, name } — largest same-country city cluster
  for (const g of findGroups(board, (t) => t && t.kind === "city", (t) => t.country)) {
    if (g.cells.length < 2 || g.cells.length >= MERGE_MIN) continue;
    if (!country || g.cells.length > country.size) {
      const def = COUNTRIES[g.key];
      country = { size: g.cells.length, color: def ? def.color : COLORS.countryBorder, name: def ? def.name : g.key };
    }
  }
  let continent = null;  // { size, color, name } — largest same-continent country-tile cluster
  for (const g of findGroups(board, (t) => t && t.kind === "country", (t) => t.continent)) {
    if (g.cells.length < 2 || g.cells.length >= CONTINENT_MIN) continue;
    if (!continent || g.cells.length > continent.size) {
      const def = CONTINENTS[g.key];
      continent = { size: g.cells.length, color: def ? def.swatch : COLORS.countryBorder, name: def ? def.name : g.key };
    }
  }
  return { country, continent };
}

function renderPracticeNote() {
  if (!el.practice || !el.practiceRows) return;
  const rows = el.practiceRows;
  while (rows.firstChild) rows.removeChild(rows.firstChild);
  const addRow = (color, label) => {
    const row = document.createElement("div");
    row.className = "practice-row";
    row.style.setProperty("--hue", color);
    const dot = document.createElement("span");
    dot.className = "practice-dot";
    const text = document.createElement("span");
    text.className = "practice-text";
    text.textContent = label;
    row.appendChild(dot);
    row.appendChild(text);
    rows.appendChild(row);
  };
  const { country, continent } = bestNearMiss();
  // Continent clears are the bigger prize, so list that first.
  if (continent) {
    const tail = continent.size === CONTINENT_MIN - 1 ? " — one more clears" : "";
    addRow(continent.color, `${continent.name} · ${continent.size}/${CONTINENT_MIN} country tiles${tail}`);
  }
  if (country) {
    const tail = country.size === MERGE_MIN - 1 ? " — one more merges" : "";
    addRow(country.color, `${country.name} · ${country.size}/${MERGE_MIN} cities${tail}`);
  }
  if (!continent && !country) { el.practice.classList.add("hidden"); return; }
  el.practice.classList.remove("hidden");
}

// Game-over replay: the board captured at the moment of top-out (see endGame),
// with the piece that overflowed drawn on top, so the game-over overlay carries a
// quiet "here's how it ended" picture beside the run stats. Reveals its wrapper
// after painting (showOverlay hides it for the start / pause / next game over).
function renderGameOverReplay() {
  if (!goctx || !goCanvas) return;
  // goSnapPiece is passed through as-is: null (board overflow / Sprint win) draws
  // the final board with no floating piece, which is the honest end state.
  renderBoardSnapshot(goctx, goCanvas, goSnapBoard || board, goSnapPiece);
  if (el.gameoverBoard) el.gameoverBoard.classList.remove("hidden");
}

// Logical (CSS-pixel) size of the run-recap sparkline; the backing buffer is
// sized to this x devicePixelRatio so the line stays crisp.
const SPARK_W = 240, SPARK_H = 60;
const SPARK_LINE = "#22d3ee";   // cyan — the "data" hue (matches the high-score ticker)

// Game-over run-recap sparkline: a tiny score-over-time line chart on the
// game-over box, so a player sees the SHAPE of their run — a steady climb vs a
// late cascade spike. Draws from the run-scoped `stats.scoreSamples` captured
// during play (see sampleRunScore); READ-ONLY wrt game state. Reveals its wrapper
// after painting; showOverlay hides it for the start / pause / next game over. If
// there isn't enough of a run to chart (one point, or a zero-time / zero-score
// top-out) the panel stays hidden rather than drawing a meaningless flat line.
function renderRunRecapSparkline() {
  if (!spctx || !sparkCanvas || !stats) return;
  const hide = () => { if (el.overlaySparkline) el.overlaySparkline.classList.add("hidden"); };
  const pts = stats.scoreSamples;
  const tMax = pts.length ? pts[pts.length - 1].t : 0;
  let sMax = 0;
  for (const p of pts) if (p.s > sMax) sMax = p.s;
  if (pts.length < 2 || tMax <= 0 || sMax <= 0) { hide(); return; }

  const dpr = window.devicePixelRatio || 1;
  const bw = Math.round(SPARK_W * dpr), bh = Math.round(SPARK_H * dpr);
  if (sparkCanvas.width !== bw || sparkCanvas.height !== bh) {
    sparkCanvas.width = bw;
    sparkCanvas.height = bh;
  }
  spctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  spctx.clearRect(0, 0, SPARK_W, SPARK_H);

  const padX = 4, padTop = 5, padBot = 5;
  const plotW = SPARK_W - padX * 2, plotH = SPARK_H - padTop - padBot;
  const baseY = padTop + plotH;
  const xOf = (t) => padX + (t / tMax) * plotW;
  const yOf = (s) => padTop + plotH - (s / sMax) * plotH;

  // Baseline.
  spctx.strokeStyle = "rgba(255,255,255,0.12)";
  spctx.lineWidth = 1;
  spctx.beginPath();
  spctx.moveTo(padX, baseY + 0.5);
  spctx.lineTo(SPARK_W - padX, baseY + 0.5);
  spctx.stroke();

  // Area fill under the curve.
  spctx.beginPath();
  spctx.moveTo(xOf(pts[0].t), baseY);
  for (const p of pts) spctx.lineTo(xOf(p.t), yOf(p.s));
  spctx.lineTo(xOf(pts[pts.length - 1].t), baseY);
  spctx.closePath();
  const grad = spctx.createLinearGradient(0, padTop, 0, baseY);
  grad.addColorStop(0, "rgba(34,211,238,0.30)");
  grad.addColorStop(1, "rgba(34,211,238,0.02)");
  spctx.fillStyle = grad;
  spctx.fill();

  // The score line.
  spctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = xOf(pts[i].t), y = yOf(pts[i].s);
    if (i === 0) spctx.moveTo(x, y); else spctx.lineTo(x, y);
  }
  spctx.strokeStyle = SPARK_LINE;
  spctx.lineWidth = 2;
  spctx.lineJoin = "round";
  spctx.lineCap = "round";
  spctx.stroke();

  // A dot at the finishing score. Drawn BEFORE the pips so that if the very last
  // sample is itself a big moment (the common "late cascade spike" ending), its pip
  // draws on top and stays visible, ringed by this slightly larger cyan dot.
  const last = pts[pts.length - 1];
  spctx.fillStyle = SPARK_LINE;
  spctx.beginPath();
  spctx.arc(xOf(last.t), yOf(last.s), 2.6, 0, Math.PI * 2);
  spctx.fill();

  // Event pips: mark the points where the big moments landed, so the curve shows
  // WHY it spiked, not just that it did. A sample gets a gold pip if the cumulative
  // continent-clear count rose since the previous sample, else an orange pip if the
  // deep-chain (>=x3 cascade) count rose. Continent wins when both jumped at once
  // (the richer event). Counts are null-coalesced so an older cached sample without
  // c/k simply draws no pip. Read-only: this only reads the samples already taken.
  for (let i = 1; i < pts.length; i++) {
    const dc = (pts[i].c || 0) - (pts[i - 1].c || 0);
    const dk = (pts[i].k || 0) - (pts[i - 1].k || 0);
    if (dc <= 0 && dk <= 0) continue;
    const color = dc > 0 ? CALLOUT.continent : CALLOUT.chain;
    const x = xOf(pts[i].t), y = yOf(pts[i].s);
    spctx.beginPath();
    spctx.arc(x, y, 2.4, 0, Math.PI * 2);
    spctx.fillStyle = color;
    spctx.fill();
    spctx.lineWidth = 0.8;
    spctx.strokeStyle = "rgba(2,6,23,0.75)";
    spctx.stroke();
  }

  // Axis labels: the final score at the top-left, the total elapsed time at the
  // bottom-right, so the sparkline reads as a real mini-chart. The curve climbs
  // left-to-right, so these corners sit clear of it; a faint dark halo keeps them
  // legible where they don't. Score never decreases, so sMax is the final score.
  spctx.save();
  spctx.shadowColor = "rgba(2,6,23,0.9)";
  spctx.shadowBlur = 2;
  spctx.fillStyle = "rgba(226,232,240,0.72)";
  spctx.font = "600 9px system-ui, -apple-system, sans-serif";
  spctx.textBaseline = "top";
  spctx.textAlign = "left";
  spctx.fillText(last.s.toLocaleString(), padX, 0);
  spctx.textBaseline = "bottom";
  spctx.textAlign = "right";
  spctx.fillText(formatPlayTime(tMax), SPARK_W - padX, SPARK_H);
  spctx.restore();

  if (el.overlaySparkline) el.overlaySparkline.classList.remove("hidden");
}

function togglePause() {
  if (!started || gameOver) return;
  paused = !paused;
  if (paused) {
    // Bank the play-time accrued since the segment began so paused stretches
    // (incl. auto-pause when backgrounded) don't inflate the stats-panel clock.
    if (stats) stats.playMs += performance.now() - stats.segMs;
    showOverlay("Paused", "Press P or tap ⏸ to resume.", "Restart");
    // Snapshot the board into the pause overlay so a returning player can re-read
    // the situation. The snapshot sizes its own canvas buffer from devicePixelRatio
    // (no layout dependency), so render order is free; reveal it after rendering.
    renderPauseMinimap();
    if (el.minimap) el.minimap.classList.remove("hidden");
    // A quiet read-only "best move waiting" coach below the snapshot (pause only).
    renderPracticeNote();
    if (challenge) showDailyTag(`🗓 Daily · ${Daily.todayKey()} · ${dailyStatus()}`);
    else if (sprint) showDailyTag(`🏁 Sprint · ${formatPlayTime(stats ? stats.playMs : 0)} · ${score.toLocaleString()} / ${SPRINT_GOAL.toLocaleString()}`);
    Music.pause();
  } else {
    hideOverlay();
    Music.play();
    // Resume countdown (Settings › Resume countdown, default on): hold the board
    // frozen behind a "3 · 2 · 1" count before gravity resumes, so a player back
    // from a break isn't dropped straight into live play. loop() ticks it down and
    // freezes the play clock while it runs, so it is treated as paused time. This
    // fires for both a hand pause and the backgrounded auto-pause, since both
    // resume through here. Speed players can turn it off; it is also skipped in a
    // headless/test context where Settings isn't present.
    resumeMs = (typeof Settings === "undefined" || Settings.resumeCountdown())
      ? RESUME_STEPS * RESUME_STEP_MS : 0;
    if (stats) stats.segMs = performance.now();   // start a fresh play segment
  }
  padStopAllRepeats();
  resetKeyRepeat();   // no held-key auto-repeat survives a pause / resume
}

/* ------------------------------ Input --------------------------------- */
function onKey(e) {
  // Any keypress is a user gesture — safe to create/resume the AudioContext.
  Music.unlock();

  // While a text field owns focus (the high-score name entry), let it keep the
  // keyboard — a typed "r"/"p"/"m" must not fire a game shortcut.
  const ae = document.activeElement;
  if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) return;

  // While the Study overlay is open it owns the keyboard: Escape closes it and
  // everything else is ignored, so the game underneath never moves.
  if (Study.isOpen()) {
    if (e.key === "Escape") { Study.close(); e.preventDefault(); }
    return;
  }

  // Same for the Settings overlay: Escape closes it, everything else is ignored.
  if (Settings.isOpen()) {
    if (e.key === "Escape") { Settings.close(); e.preventDefault(); }
    return;
  }

  if (e.key === "m" || e.key === "M") {
    Music.toggleMute();
    e.preventDefault();
    return;
  }
  if (e.key === "r" || e.key === "R") {
    restartRun();              // restart the current mode (endless or daily)
    e.preventDefault();
    return;
  }

  // Start screen: wait for the player to begin.
  if (!started) {
    if (e.key === "Enter" || e.key === " ") { startGame(); e.preventDefault(); }
    return;
  }

  if (gameOver) return;

  if (e.key === "p" || e.key === "P") {
    togglePause();
    return;
  }
  if (paused) return;
  // During the resume countdown the piece is held until "go" — movement, rotation
  // and drops are ignored (P above still re-pauses; R / M handled earlier).
  if (resumeMs > 0) return;

  switch (e.key) {
    // Held ← / → / ↓ auto-repeat via the loop (DAS/ARR) when Key repeat is on;
    // otherwise each OS key-repeat keydown does a single step (classic feel).
    case "ArrowLeft": if (keyRepeatEnabled()) startMoveHold(-1); else move(-1); e.preventDefault(); break;
    case "ArrowRight": if (keyRepeatEnabled()) startMoveHold(1); else move(1); e.preventDefault(); break;
    case "ArrowDown": if (keyRepeatEnabled()) startSoftHold(); else softDrop(); e.preventDefault(); break;
    case "ArrowUp":
    case "x":
    case "X": rotatePiece(); e.preventDefault(); break;
    case " ": hardDrop(); e.preventDefault(); break;
    case "c":
    case "C": holdPiece(); e.preventDefault(); break;
    default: break;
  }
}

// Releasing a held movement key stops its auto-repeat. Unconditional (not gated
// on started / paused) so a key released after a pause or game over still clears
// its held flag — resetKeyRepeat on those transitions is the belt, this is the
// braces. Harmless when Key repeat is off: the flags were never set.
function onKeyUp(e) {
  switch (e.key) {
    case "ArrowLeft": releaseMoveHold(-1); break;
    case "ArrowRight": releaseMoveHold(1); break;
    case "ArrowDown": keyHold.soft = false; keyHold.softTimer = 0; break;
    default: break;
  }
}

/* --------------------------- Touch input ------------------------------ */
// Mobile/touch play. This is strictly additive: desktop keyboard play is
// unchanged, and every gesture maps to the SAME action a key already triggers.
//   • drag left / right  -> move the piece column by column (live, as you drag)
//   • quick tap          -> rotate
//   • swipe down         -> soft drop (short swipe) or hard drop (long/fast flick)
// The board canvas sets `touch-action: none`, so these gestures never scroll or
// zoom the page. Drops are decided on touch-end from the net vertical travel.
let touch = null;

// Gestures only drive the game during active play. When an overlay (start,
// pause, game over) or the Study view is up it covers the canvas, so this is
// belt-and-suspenders — but it keeps a stray touch from moving a hidden piece.
function touchPlayable() {
  return started && !paused && !gameOver && resumeMs <= 0 && !Study.isOpen() && !Settings.isOpen();
}

// Displayed board cell size in CSS px — derives the move step and drop
// thresholds from the canvas's on-screen size, so they stay right at any scale.
function displayedCell() {
  const rect = boardCanvas.getBoundingClientRect();
  return {
    w: Math.max(16, rect.width / COLS),
    h: Math.max(16, rect.height / ROWS),
  };
}

function onTouchStart(e) {
  Music.unlock();                 // a touch is a user gesture — safe to start audio
  if (!touchPlayable() || e.touches.length !== 1) { touch = null; return; }
  const t = e.touches[0];
  touch = { x0: t.clientX, y0: t.clientY, lastX: t.clientX, t0: performance.now(), accX: 0, cols: 0 };
  e.preventDefault();
}

function onTouchMove(e) {
  if (!touch || !touchPlayable()) return;
  const t = e.touches[0];
  const step = displayedCell().w;
  touch.accX += t.clientX - touch.lastX;
  touch.lastX = t.clientX;
  // Each full column-width of horizontal travel nudges the piece one column.
  while (touch.accX >= step) { move(1); touch.accX -= step; touch.cols += 1; }
  while (touch.accX <= -step) { move(-1); touch.accX += step; touch.cols += 1; }
  e.preventDefault();
}

function onTouchEnd(e) {
  if (!touch) return;
  const g = touch;
  touch = null;
  if (!touchPlayable()) return;
  const end = e.changedTouches[0];
  const cell = displayedCell();
  const dx = end.clientX - g.x0;
  const dy = end.clientY - g.y0;
  const elapsed = performance.now() - g.t0;
  const absX = Math.abs(dx), absY = Math.abs(dy);

  if (g.cols === 0 && absX < TAP_MAX_DIST && absY < TAP_MAX_DIST && elapsed < TAP_MAX_MS) {
    rotatePiece();                               // quick tap, no drag -> rotate
  } else if (dy > cell.h * SWIPE_DROP_CELLS && absY > absX) {
    // Downward swipe that outweighs any sideways drag -> drop. A long swipe or a
    // fast flick hard-drops; a short, gentle one soft-drops a single cell.
    const velocity = dy / Math.max(1, elapsed);  // px per ms, downward
    if (dy > cell.h * HARD_DROP_CELLS || velocity > HARD_DROP_VELOCITY) hardDrop();
    else softDrop();
  }
  e.preventDefault();
}

boardCanvas.addEventListener("touchstart", onTouchStart, { passive: false });
boardCanvas.addEventListener("touchmove", onTouchMove, { passive: false });
boardCanvas.addEventListener("touchend", onTouchEnd, { passive: false });
boardCanvas.addEventListener("touchcancel", () => { touch = null; }, { passive: false });

/* -------------------------- Touch control pad ------------------------- */
// On-screen buttons for touch devices. This is strictly additive: every button
// calls the SAME function its keyboard key does — no new game logic lives here.
// Pointer events (not click) remove the 300 ms tap delay; the move/soft-drop
// buttons auto-repeat on press-and-hold, like keyboard DAS.
const PAD_DAS_MS = 170;     // delay before a held button starts repeating
const PAD_REPEAT_MS = 50;   // repeat interval once the hold "kicks in"

// Active auto-repeat timers, keyed by their button element. Every entry here is
// torn down on pointerup / pointercancel / pointerleave — and defensively on
// pause and game over — so no repeat ever outlives the press that started it.
const padTimers = new Map();

function padStopRepeat(btn) {
  const rec = padTimers.get(btn);
  if (!rec) return;
  if (rec.delay != null) clearTimeout(rec.delay);
  if (rec.repeat != null) clearInterval(rec.repeat);
  padTimers.delete(btn);
}

function padStopAllRepeats() {
  for (const btn of Array.from(padTimers.keys())) padStopRepeat(btn);
}

// Wire one pad button. `action` is the same function the keyboard calls; `gate`
// decides whether a press does anything right now; `repeat` turns on DAS-style
// press-and-hold. The gameplay buttons gate on touchPlayable() (active play
// only); Pause gates on being in a started, not-yet-over run so it can both
// pause and resume.
function bindPadButton(id, action, opts) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const gate = (opts && opts.gate) || touchPlayable;
  const repeat = !!(opts && opts.repeat);

  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();          // no focus flicker, no synthetic click / 300 ms delay
    Music.unlock();              // a tap is a user gesture — safe to start audio
    if (!gate()) return;
    action();
    if (!repeat) return;
    padStopRepeat(btn);
    const rec = {};
    rec.delay = setTimeout(() => {
      rec.repeat = setInterval(() => {
        if (gate()) action();
        else padStopRepeat(btn);   // gate closed mid-hold (lock, pause, game over)
      }, PAD_REPEAT_MS);
    }, PAD_DAS_MS);
    padTimers.set(btn, rec);
  });

  const release = (e) => { if (e) e.preventDefault(); padStopRepeat(btn); };
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("pointerleave", release);
  btn.addEventListener("lostpointercapture", release);
}

bindPadButton("pad-left", () => move(-1), { repeat: true });
bindPadButton("pad-right", () => move(1), { repeat: true });
bindPadButton("pad-soft", softDrop, { repeat: true });
bindPadButton("pad-rotate", rotatePiece);
bindPadButton("pad-hard", hardDrop);
bindPadButton("pad-hold", holdPiece);
bindPadButton("pad-pause", togglePause, { gate: () => started && !gameOver });

/* ------------------------------ Setup --------------------------------- */
// Build a fresh board and piece queue. Does NOT start play — callers decide
// whether to begin (startGame) or hold on the start screen (showStartScreen).
function newGame() {
  board = emptyBoard();
  score = 0;
  lines = 0;
  // Endless play may start at a chosen level (Settings › Starting level) so
  // veterans can skip the slow open; Daily always starts at level 1 so the
  // day's scores stay comparable. We seed `events` to the exact count that the
  // leveling formula (resolveBoard: level = 1 + floor(events / EVENTS_PER_LEVEL))
  // maps to that level, so the level reads right from the first piece and keeps
  // climbing normally — nothing else in the scoring/cascade path is touched.
  // Daily and Sprint always start at level 1 (ignoring the endless Starting-level
  // setting) so their scores / times stay comparable; endless honours the setting.
  const startLevel = (challenge || sprint) ? 1 : Settings.startLevel();
  level = startLevel;
  levelShown = startLevel;   // level-up FX only fire on an increase past this
  events = (startLevel - 1) * EVENTS_PER_LEVEL;
  paused = false;
  gameOver = false;
  sprintWon = false;
  resumeMs = 0;              // a fresh/restarted run never opens with a countdown
  resetLockDelay();          // no grace window carried into a fresh run
  resetKeyRepeat();          // no held-key auto-repeat carried into a fresh run
  dropCounter = 0;
  lastTime = 0;
  dropInterval = Math.max(MIN_DROP_MS, BASE_DROP_MS - (level - 1) * DROP_STEP_MS);
  effects = [];
  hold = null;
  holdUsed = false;
  challengeSeq = [];
  stats = newStats();
  stats.segMs = performance.now();   // the play clock starts now (beginRun begins play immediately)
  comboBest = Combo.best(currentMode());   // the best cascade chain this run has to beat
  // Endless best-score ticker: capture the stored #1 to chase this run. Endless
  // only — Daily and Sprint have their own records, so no ticker there.
  bestScoreToBeat = (currentMode() === "endless") ? endlessBestScore() : 0;
  highScorePassed = false;
  lastContinentHint = false;   // no merge hint is showing on a fresh board
  goSnapBoard = null;          // no end-of-run board snapshot until this run tops out
  goSnapPiece = null;
  if (challenge) Daily.reset();   // re-seed the day's deterministic stream first
  roster = dealRoster();          // daily: from the seed, before any piece is drawn
  buildLegend();
  bag = [];               // start each run with a fresh 7-bag (refilled on first draw)
  queue = [];
  fillQueue();            // endless: uniform on an empty board. daily: seeded stream.
  current = shiftQueue();
  updateHUD();
  updateModeTag();
  resetChain();
  drawQueue();
  drawHold();
  Music.setLevel(level);   // honours an endless starting level (Settings), not always 1
}

// Begin — or restart — active play immediately, in whatever mode `challenge` is
// currently set to. newGame() re-seeds the daily stream when challenge is true.
function beginRun() {
  newGame();
  started = true;
  hideOverlay();
  Music.play();
  // First game ever? Point a new player at the Hold slot and the Next queue.
  // Once, ever; view-only; honours the Settings "New-player hints" toggle.
  Coachmarks.maybeShow();
}

function startGame() { challenge = false; sprint = false; beginRun(); }   // endless
function startDaily() { challenge = true; sprint = false; beginRun(); }   // today's Daily Challenge
function startSprint() { challenge = false; sprint = true; beginRun(); }  // race to SPRINT_GOAL
function restartRun() { beginRun(); }                     // R / primary button: same mode

// Launch a mode by name — the shared target for the two overlay mode buttons.
function startMode(mode) {
  if (mode === "daily") startDaily();
  else if (mode === "sprint") startSprint();
  else startGame();
}

// The screen shown on load: the board is ready but nothing falls and the music
// stays silent until the player chooses Play, Daily, or Study first.
function showStartScreen() {
  challenge = false;
  sprint = false;
  newGame();
  started = false;
  pendingRun = null;
  Music.pause();
  showOverlay(
    "Atlas Drop",
    "Group cities into countries, countries into continents. Press Play to begin, try today's Daily Challenge, race a Sprint, or Study the world first.",
    "Play",
  );
  setModeButtons("endless");     // offer Daily and Sprint beside Play
  showDailyTag(`🗓 Daily · ${Daily.todayKey()} · ${dailyStatus()}`);
  showComboTag("endless");       // best-chain goal to chase (endless)
  showScores(-1);     // the hall of fame greets every new player
  showBadges();       // achievements earned / still to unlock
}

// The primary overlay button (Play / Restart / Play again) begins a fresh run in
// the CURRENT mode: endless from the start screen (where challenge/sprint are
// false), or the same mode you were just playing on pause / game over. The two
// secondary "mode" buttons switch to the other two modes (Endless / Daily / Sprint).
el.overlayBtn.addEventListener("click", () => {
  Music.unlock();
  restartRun();
});

// Both mode buttons share one handler — each launches the mode it carries.
for (const btn of [el.overlayModeBtn, el.overlayModeBtn2]) {
  if (!btn) continue;
  btn.addEventListener("click", () => {
    Music.unlock();
    startMode(btn.dataset.mode);
  });
}

// Share the current Daily result: copy the spoiler-free card to the clipboard
// (local only — no network) and reflect success/failure on the button briefly.
if (el.overlayShareBtn) {
  el.overlayShareBtn.addEventListener("click", () => {
    if (!dailyShareText) return;
    copyToClipboard(dailyShareText).then((ok) => {
      flashShareLabel(ok ? "Copied!" : "Copy failed");
    });
  });
}

// Submitting the name form (Save button or Enter) records the pending run.
el.overlayNameForm.addEventListener("submit", (e) => {
  e.preventDefault();
  Music.unlock();
  saveHighScore();
});
document.addEventListener("keydown", onKey);
document.addEventListener("keyup", onKeyUp);
// If the window loses focus mid-hold the keyup may never arrive, so clear any
// held-key auto-repeat (and any touch-pad repeat) defensively on blur.
window.addEventListener("blur", () => { resetKeyRepeat(); padStopAllRepeats(); });

// Auto-pause when the tab/app is backgrounded (a phone call, lock, or app
// switch) so a running game is never lost. Only ever pauses — it never resumes
// on return, so a game you paused by hand stays paused. togglePause() guards
// start / game-over itself; the !paused check stops a double-toggle.
document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !paused && !gameOver) togglePause();
});

// Show the on-screen pad (and swap the key list for the gesture tip) on any
// device that fires touch events, even if it doesn't match `pointer: coarse`.
if ("ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0) {
  document.body.classList.add("has-touch");
}

applyThemePalette();   // seed COLORS from the saved board theme before first paint
buildLegend();
fitAllCanvases();
window.addEventListener("resize", fitAllCanvases);
if (window.ResizeObserver) new ResizeObserver(fitAllCanvases).observe(boardCanvas);
showStartScreen();
requestAnimationFrame(loop);
