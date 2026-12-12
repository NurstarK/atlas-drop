"use strict";

/* =========================================================================
   Atlas Drop — Settings.
   A small options overlay opened from the gear button next to Study on the
   game overlays. Three persisted options:

     • Ghost piece  — show (or hide) the landing-position outline.
     • Next-piece ghost — (default OFF) a very faint second ghost showing where
                      the NEXT queued piece would land on the current board, for
                      players who want to plan a move ahead.
     • Merge hint   — glow the landing cells when a hard drop right now would
                      complete a city merge (or cascade into a continent clear).
     • Merge-ready pulse — (default ON) a quiet always-on outline on any settled
                      group one tile short of a clear (3 same-country cities, or
                      2 same-continent country tiles), so "one more here" reads at
                      a glance. Subtler than the merge hint; read-only.
     • Grid lines   — show (or hide) the faint lines between board cells.
     • Continent strip — (desktop only, default OFF) show a live count of each
                      continent's country tiles on the board so a player can see
                      which continent is near a >=3 continent clear.
     • Colourblind markers — (default OFF) draw a fixed per-continent SHAPE in the
                      corner of each merged country tile (and beside the legend /
                      presence rows) so continents are distinguishable without
                      relying on hue alone.
     • New-player hints — show the one-time Hold / Next coachmarks on a first
                      game (see coachmarks.js). Toggling this off also clears any
                      coachmark currently on screen.
     • Type accents  — draw a faint, fixed per-tetromino colour mark under each
                      piece in the Hold / Next previews so the upcoming shapes
                      read at a glance even when their country colours are close
                      (purely cosmetic; the cells keep their country colour).
     • Level-up FX  — the LEVEL banner, board-edge flash and chime fired when
                      play reaches a new level (purely cosmetic / audio).
     • Resume countdown — a "3 · 2 · 1" count over a frozen board on unpause,
                      so resuming after a break isn't a jarring drop into live
                      gravity. Speed players can turn it off.
     • Lock delay   — give a resting piece a short grace window before it locks
                      so a last-moment slide / rotate into a merge slot works
                      (modern-Tetris feel, with a capped move-reset). Speed
                      players can turn it off for instant lock-on-landing.
     • Key repeat   — (default ON) loop-driven DAS/ARR auto-repeat for a held
                      ← / → (and a steady soft-drop for held ↓), so sliding a
                      piece across feels smooth instead of mushy OS key-repeat.
                      Off = one step per key-repeat event (classic).
     • Starting lvl — endless play may begin at level 1–10 so veterans can
                      skip the slow open. (Daily always starts at level 1 so
                      the day's scores stay comparable — game.js enforces that.)

   This module is strictly additive and read-only with respect to the game's
   resolve / lock / cascade paths. It only exposes three getters that the DRAW
   step (ghost, grid) and newGame (startLevel) read; it never touches the board,
   score, events, or level itself. Every option persists in localStorage, with
   all access wrapped in try/catch so the game still plays from a file:// page
   (or any browser that blocks storage) — it just won't remember the choices.
   ========================================================================= */
window.Settings = (function () {
  const KEY = "atlasdrop.settings";
  const MIN_LEVEL = 1;
  const MAX_LEVEL = 10;
  const DEFAULTS = { ghost: true, nextGhost: false, mergeHint: true, mergeReady: true, grid: true, presence: false, cbMarkers: false, hints: true, typeTint: true, levelFx: true, resumeCountdown: true, lockDelay: true, keyRepeat: true, startLevel: 1 };

  // Round and clamp an arbitrary value to a valid starting level (1–10).
  function clampLevel(n) {
    n = Math.round(Number(n));
    if (!Number.isFinite(n)) return DEFAULTS.startLevel;
    return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, n));
  }

  // Read persisted settings, tolerating missing / corrupt / partial / legacy
  // JSON — any field that is absent or the wrong type falls back to its default.
  function load() {
    const s = { ghost: DEFAULTS.ghost, nextGhost: DEFAULTS.nextGhost, mergeHint: DEFAULTS.mergeHint, mergeReady: DEFAULTS.mergeReady, grid: DEFAULTS.grid, presence: DEFAULTS.presence, cbMarkers: DEFAULTS.cbMarkers, hints: DEFAULTS.hints, typeTint: DEFAULTS.typeTint, levelFx: DEFAULTS.levelFx, resumeCountdown: DEFAULTS.resumeCountdown, lockDelay: DEFAULTS.lockDelay, keyRepeat: DEFAULTS.keyRepeat, startLevel: DEFAULTS.startLevel };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          if (typeof p.ghost === "boolean") s.ghost = p.ghost;
          if (typeof p.nextGhost === "boolean") s.nextGhost = p.nextGhost;
          if (typeof p.mergeHint === "boolean") s.mergeHint = p.mergeHint;
          if (typeof p.mergeReady === "boolean") s.mergeReady = p.mergeReady;
          if (typeof p.grid === "boolean") s.grid = p.grid;
          if (typeof p.presence === "boolean") s.presence = p.presence;
          if (typeof p.cbMarkers === "boolean") s.cbMarkers = p.cbMarkers;
          if (typeof p.hints === "boolean") s.hints = p.hints;
          if (typeof p.typeTint === "boolean") s.typeTint = p.typeTint;
          if (typeof p.levelFx === "boolean") s.levelFx = p.levelFx;
          if (typeof p.resumeCountdown === "boolean") s.resumeCountdown = p.resumeCountdown;
          if (typeof p.lockDelay === "boolean") s.lockDelay = p.lockDelay;
          if (typeof p.keyRepeat === "boolean") s.keyRepeat = p.keyRepeat;
          if (p.startLevel != null) s.startLevel = clampLevel(p.startLevel);
        }
      }
    } catch (e) {
      /* storage unavailable (file:// or disabled) — keep defaults */
    }
    return s;
  }

  const state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* storage unavailable — settings just won't persist this session */
    }
  }

  /* ------------------------------ DOM ------------------------------- */
  // All optional: the module still answers its getters in a headless / test
  // context where these elements don't exist.
  const hasDoc = typeof document !== "undefined";
  const root = hasDoc ? document.getElementById("settings") : null;
  const backBtn = hasDoc ? document.getElementById("settings-back") : null;
  const ghostBtn = hasDoc ? document.getElementById("set-ghost") : null;
  const nextGhostBtn = hasDoc ? document.getElementById("set-nextghost") : null;
  const mergeBtn = hasDoc ? document.getElementById("set-mergehint") : null;
  const mergeReadyBtn = hasDoc ? document.getElementById("set-mergeready") : null;
  const gridBtn = hasDoc ? document.getElementById("set-grid") : null;
  const presenceBtn = hasDoc ? document.getElementById("set-presence") : null;
  const cbMarkersBtn = hasDoc ? document.getElementById("set-cbmarkers") : null;
  const hintsBtn = hasDoc ? document.getElementById("set-hints") : null;
  const typeTintBtn = hasDoc ? document.getElementById("set-typetint") : null;
  const levelFxBtn = hasDoc ? document.getElementById("set-levelfx") : null;
  const resumeBtn = hasDoc ? document.getElementById("set-resume") : null;
  const lockDelayBtn = hasDoc ? document.getElementById("set-lockdelay") : null;
  const keyRepeatBtn = hasDoc ? document.getElementById("set-keyrepeat") : null;
  const levelVal = hasDoc ? document.getElementById("set-level-val") : null;
  const levelDec = hasDoc ? document.getElementById("set-level-dec") : null;
  const levelInc = hasDoc ? document.getElementById("set-level-inc") : null;

  function reflectToggle(btn, on) {
    if (!btn) return;
    btn.textContent = on ? "On" : "Off";
    btn.setAttribute("aria-checked", on ? "true" : "false");
    btn.classList.toggle("on", on);
  }

  // Paint every control from the current state.
  function reflect() {
    reflectToggle(ghostBtn, state.ghost);
    reflectToggle(nextGhostBtn, state.nextGhost);
    reflectToggle(mergeBtn, state.mergeHint);
    reflectToggle(mergeReadyBtn, state.mergeReady);
    reflectToggle(gridBtn, state.grid);
    reflectToggle(presenceBtn, state.presence);
    reflectToggle(cbMarkersBtn, state.cbMarkers);
    reflectToggle(hintsBtn, state.hints);
    // The legend / presence-strip shape markers are CSS-gated by this body class,
    // so they appear and disappear the instant the toggle changes (no rebuild).
    if (hasDoc && document.body) document.body.classList.toggle("cb-markers", state.cbMarkers);
    reflectToggle(typeTintBtn, state.typeTint);
    reflectToggle(levelFxBtn, state.levelFx);
    reflectToggle(resumeBtn, state.resumeCountdown);
    reflectToggle(lockDelayBtn, state.lockDelay);
    reflectToggle(keyRepeatBtn, state.keyRepeat);
    if (levelVal) levelVal.textContent = String(state.startLevel);
    if (levelDec) levelDec.disabled = state.startLevel <= MIN_LEVEL;
    if (levelInc) levelInc.disabled = state.startLevel >= MAX_LEVEL;
  }

  function setGhost(on) { state.ghost = !!on; save(); reflect(); }
  function setNextGhost(on) { state.nextGhost = !!on; save(); reflect(); }
  function setMergeHint(on) { state.mergeHint = !!on; save(); reflect(); }
  function setMergeReady(on) { state.mergeReady = !!on; save(); reflect(); }
  function setGrid(on) { state.grid = !!on; save(); reflect(); }
  function setPresence(on) { state.presence = !!on; save(); reflect(); }
  function setCbMarkers(on) { state.cbMarkers = !!on; save(); reflect(); }
  // Turning the new-player hints off should also clear any coachmark currently
  // on screen (e.g. the player paused their first game to open Settings).
  function setHints(on) {
    state.hints = !!on;
    save();
    reflect();
    if (!state.hints && typeof Coachmarks !== "undefined") Coachmarks.dismiss();
  }
  function setTypeTint(on) { state.typeTint = !!on; save(); reflect(); }
  function setLevelFx(on) { state.levelFx = !!on; save(); reflect(); }
  function setResumeCountdown(on) { state.resumeCountdown = !!on; save(); reflect(); }
  function setLockDelay(on) { state.lockDelay = !!on; save(); reflect(); }
  function setKeyRepeat(on) { state.keyRepeat = !!on; save(); reflect(); }
  function setStartLevel(n) { state.startLevel = clampLevel(n); save(); reflect(); }

  /* ------------------------------ API ------------------------------- */
  function open() {
    reflect();
    if (root) {
      root.classList.remove("hidden");
      if (backBtn) backBtn.focus();
    }
  }

  function close() {
    if (root) root.classList.add("hidden");
  }

  function isOpen() {
    return !!root && !root.classList.contains("hidden");
  }

  /* ----------------------------- Wiring ----------------------------- */
  if (backBtn) backBtn.addEventListener("click", close);
  if (ghostBtn) ghostBtn.addEventListener("click", () => setGhost(!state.ghost));
  if (nextGhostBtn) nextGhostBtn.addEventListener("click", () => setNextGhost(!state.nextGhost));
  if (mergeBtn) mergeBtn.addEventListener("click", () => setMergeHint(!state.mergeHint));
  if (mergeReadyBtn) mergeReadyBtn.addEventListener("click", () => setMergeReady(!state.mergeReady));
  if (gridBtn) gridBtn.addEventListener("click", () => setGrid(!state.grid));
  if (presenceBtn) presenceBtn.addEventListener("click", () => setPresence(!state.presence));
  if (cbMarkersBtn) cbMarkersBtn.addEventListener("click", () => setCbMarkers(!state.cbMarkers));
  if (hintsBtn) hintsBtn.addEventListener("click", () => setHints(!state.hints));
  if (typeTintBtn) typeTintBtn.addEventListener("click", () => setTypeTint(!state.typeTint));
  if (levelFxBtn) levelFxBtn.addEventListener("click", () => setLevelFx(!state.levelFx));
  if (resumeBtn) resumeBtn.addEventListener("click", () => setResumeCountdown(!state.resumeCountdown));
  if (lockDelayBtn) lockDelayBtn.addEventListener("click", () => setLockDelay(!state.lockDelay));
  if (keyRepeatBtn) keyRepeatBtn.addEventListener("click", () => setKeyRepeat(!state.keyRepeat));
  if (levelDec) levelDec.addEventListener("click", () => setStartLevel(state.startLevel - 1));
  if (levelInc) levelInc.addEventListener("click", () => setStartLevel(state.startLevel + 1));
  if (hasDoc) {
    for (const openBtn of document.querySelectorAll(".open-settings")) {
      openBtn.addEventListener("click", open);
    }
  }
  reflect();

  return {
    // Live getters the game reads — never cached on the game's side, so a change
    // here takes effect on the very next frame (ghost / grid) or next run (level).
    ghost: () => state.ghost,
    nextGhost: () => state.nextGhost,
    mergeHint: () => state.mergeHint,
    mergeReady: () => state.mergeReady,
    grid: () => state.grid,
    presence: () => state.presence,
    cbMarkers: () => state.cbMarkers,
    hints: () => state.hints,
    typeTint: () => state.typeTint,
    levelFx: () => state.levelFx,
    resumeCountdown: () => state.resumeCountdown,
    lockDelay: () => state.lockDelay,
    keyRepeat: () => state.keyRepeat,
    startLevel: () => state.startLevel,
    open,
    close,
    isOpen,
  };
})();
