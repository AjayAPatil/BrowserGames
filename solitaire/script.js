/* ============================================================================
   Solitaire — Relaxing Easy Mode UI Renderer, Input Controller & Persistence
   Uses window.SolitaireEngine for rules/state and optional window.GPG helpers.
   ============================================================================ */
(function () {
  "use strict";

  const Engine = window.SolitaireEngine;
  if (!Engine) {
    console.error("[Solitaire] SolitaireEngine missing.");
    return;
  }

  const STORAGE_KEYS = {
    settings: "gpg_solitaire_settings_v1",
    stats: "gpg_solitaire_stats_v1"
  };

  const DEFAULT_SETTINGS = {
    drawCount: 1,
    sound: true,
    animations: true,
    autoFoundation: true,
    highlightMoves: true,
    showTimer: true
  };

  function createEmptyModeStats() {
    return {
      played: 0,
      won: 0,
      bestScore: 0,
      bestTimeSec: null,
      totalMoves: 0
    };
  }

  function createDefaultStats() {
    return {
      draw1: createEmptyModeStats(),
      draw3: createEmptyModeStats()
    };
  }

  /* ======================== SAFE STORAGE ======================== */
  const memFallback = new Map();

  function readJSON(key, fallbackFactory) {
    if (window.GPG && window.GPG.storage) {
      return window.GPG.storage.getJSON(key, fallbackFactory);
    }
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallbackFactory();
      return JSON.parse(raw);
    } catch (err) {
      return fallbackFactory();
    }
  }

  function writeJSON(key, value) {
    if (window.GPG && window.GPG.storage) {
      window.GPG.storage.setJSON(key, value);
      return;
    }
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      memFallback.set(key, JSON.stringify(value));
    }
  }

  function safeInt(val, fallback, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    let out = Math.floor(n);
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function sanitizeSettings(raw) {
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    return {
      drawCount: 1, // Relaxing Easy Mode always draws 1 card at a time
      sound: typeof obj.sound === "boolean" ? obj.sound : DEFAULT_SETTINGS.sound,
      animations: typeof obj.animations === "boolean" ? obj.animations : DEFAULT_SETTINGS.animations,
      autoFoundation: typeof obj.autoFoundation === "boolean" ? obj.autoFoundation : DEFAULT_SETTINGS.autoFoundation,
      highlightMoves: typeof obj.highlightMoves === "boolean" ? obj.highlightMoves : DEFAULT_SETTINGS.highlightMoves,
      showTimer: typeof obj.showTimer === "boolean" ? obj.showTimer : DEFAULT_SETTINGS.showTimer
    };
  }

  function sanitizeModeStats(raw) {
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const played = safeInt(obj.played, 0, 0, 1000000);
    const won = safeInt(obj.won, 0, 0, played);
    const bestScore = safeInt(obj.bestScore, 0, 0, 1000000);
    const rawTime = Number(obj.bestTimeSec);
    const bestTimeSec = Number.isFinite(rawTime) && rawTime > 0 ? Math.floor(rawTime) : null;
    const totalMoves = safeInt(obj.totalMoves, 0, 0, 100000000);
    return { played, won, bestScore, bestTimeSec, totalMoves };
  }

  function sanitizeStats(raw) {
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    return {
      draw1: sanitizeModeStats(obj.draw1),
      draw3: sanitizeModeStats(obj.draw3)
    };
  }

  let settings = sanitizeSettings(readJSON(STORAGE_KEYS.settings, () => DEFAULT_SETTINGS));
  let stats = sanitizeStats(readJSON(STORAGE_KEYS.stats, createDefaultStats));

  function saveSettings() {
    writeJSON(STORAGE_KEYS.settings, settings);
  }

  function saveStats() {
    writeJSON(STORAGE_KEYS.stats, stats);
  }

  /* ======================== AUDIO ======================== */
  function isSoundEnabled() {
    return Boolean(settings.sound);
  }

  function playSfx(kind) {
    if (!isSoundEnabled()) return;
    if (!window.GPG || !window.GPG.audio) return;
    const audio = window.GPG.audio;
    if (audio.isMuted()) audio.setMuted(false);

    if (kind === "select") {
      audio.playTone({ freq: 520, slideTo: 620, duration: 0.045, volume: 0.035, type: "triangle", throttleId: "sol-sel", minIntervalMs: 35 });
    } else if (kind === "move") {
      audio.playTone({ freq: 340, slideTo: 480, duration: 0.075, volume: 0.05, type: "triangle", throttleId: "sol-mv", minIntervalMs: 40 });
    } else if (kind === "foundation") {
      audio.playTone({ freq: 523, duration: 0.08, volume: 0.055, type: "sine", throttleId: "sol-fd", minIntervalMs: 40 });
      audio.playTone({ freq: 659, delay: 0.055, duration: 0.11, volume: 0.05, type: "sine" });
    } else if (kind === "stock") {
      audio.playTone({ freq: 260, slideTo: 200, duration: 0.05, volume: 0.04, type: "triangle", throttleId: "sol-stk", minIntervalMs: 35 });
    } else if (kind === "flip") {
      audio.playTone({ freq: 410, slideTo: 580, duration: 0.06, volume: 0.04, type: "sine", throttleId: "sol-flp", minIntervalMs: 35 });
    } else if (kind === "shuffle") {
      audio.playTone({ freq: 320, slideTo: 440, duration: 0.07, volume: 0.045, type: "triangle" });
      audio.playTone({ freq: 440, delay: 0.07, slideTo: 580, duration: 0.08, volume: 0.045, type: "triangle" });
    } else if (kind === "soft") {
      audio.playTone({ freq: 280, slideTo: 240, duration: 0.07, volume: 0.035, type: "sine", throttleId: "sol-soft", minIntervalMs: 100 });
    } else if (kind === "victory") {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        audio.playTone({ freq: f, delay: idx * 0.09, duration: 0.28, volume: 0.065, type: "triangle" });
      });
    }
  }

  function unlockAudio() {
    if (settings.sound && window.GPG && window.GPG.audio) {
      if (window.GPG.audio.isMuted()) window.GPG.audio.setMuted(false);
      window.GPG.audio.unlock();
    }
  }

  /* ======================== DOM REFERENCES ======================== */
  const el = {
    boardShell: document.getElementById("board-shell"),
    tableStage: document.getElementById("table-stage"),
    stockPile: document.getElementById("stock-pile"),
    stockStack: document.getElementById("stock-stack"),
    stockCount: document.getElementById("stock-count"),
    wastePile: document.getElementById("waste-pile"),
    wasteCards: document.getElementById("waste-cards"),
    recoveryBanner: document.getElementById("recovery-banner"),
    btnRecoverShuffle: document.getElementById("btn-recover-shuffle"),
    btnRecoverNew: document.getElementById("btn-recover-new"),
    dragLayer: document.getElementById("drag-layer"),
    toast: document.getElementById("toast"),
    srAnnouncer: document.getElementById("sr-announcer"),
    confettiCanvas: document.getElementById("confetti-canvas"),

    hudModeBadge: document.getElementById("hud-mode-badge"),
    hudScore: document.getElementById("hud-score"),
    hudMoves: document.getElementById("hud-moves"),
    hudTimerPill: document.getElementById("hud-timer-pill"),
    hudTimer: document.getElementById("hud-timer"),

    btnSound: document.getElementById("btn-sound"),
    btnPause: document.getElementById("btn-pause"),
    btnStats: document.getElementById("btn-stats"),
    btnHelp: document.getElementById("btn-help"),
    btnFullscreen: document.getElementById("btn-fullscreen"),
    btnSettings: document.getElementById("btn-settings"),

    btnNewGame: document.getElementById("btn-new-game"),
    btnUndo: document.getElementById("btn-undo"),
    btnHint: document.getElementById("btn-hint"),
    btnAutoMove: document.getElementById("btn-auto-move"),
    btnAutoComplete: document.getElementById("btn-autocomplete"),
    btnRestart: document.getElementById("btn-restart"),

    pauseOverlay: document.getElementById("pause-overlay"),
    pauseScore: document.getElementById("pause-score"),
    pauseMoves: document.getElementById("pause-moves"),
    pauseTime: document.getElementById("pause-time"),
    btnResume: document.getElementById("btn-resume"),
    btnPauseRestart: document.getElementById("btn-pause-restart"),
    btnPauseNew: document.getElementById("btn-pause-new"),

    settingsModal: document.getElementById("settings-modal"),
    optHighlightMoves: document.getElementById("opt-highlight-moves"),
    optAutoFoundation: document.getElementById("opt-auto-foundation"),
    optAnimations: document.getElementById("opt-animations"),
    optSound: document.getElementById("opt-sound"),
    optShowTimer: document.getElementById("opt-show-timer"),
    btnSettingsShuffle: document.getElementById("btn-settings-shuffle"),
    btnSettingsRestart: document.getElementById("btn-settings-restart"),
    btnSettingsNew: document.getElementById("btn-settings-new"),

    statsModal: document.getElementById("stats-modal"),
    stPlayed: document.getElementById("st-played"),
    stWon: document.getElementById("st-won"),
    stWinRate: document.getElementById("st-winrate"),
    stBestScore: document.getElementById("st-best-score"),
    stBestTime: document.getElementById("st-best-time"),
    stTotalMoves: document.getElementById("st-total-moves"),
    btnResetStats: document.getElementById("btn-reset-stats"),

    helpModal: document.getElementById("help-modal"),

    winModal: document.getElementById("win-modal"),
    winRecordBadge: document.getElementById("win-record-badge"),
    winScore: document.getElementById("win-score"),
    winTime: document.getElementById("win-time"),
    winMoves: document.getElementById("win-moves"),
    btnWinPlayAgain: document.getElementById("btn-win-play-again"),
    btnWinNewGame: document.getElementById("btn-win-new-game"),

    confirmModal: document.getElementById("confirm-modal"),
    confirmTitle: document.getElementById("confirm-title"),
    confirmMessage: document.getElementById("confirm-message"),
    btnConfirmCancel: document.getElementById("btn-confirm-cancel"),
    btnConfirmOk: document.getElementById("btn-confirm-ok")
  };

  const foundationSlots = {};
  const foundationCardContainers = {};
  Engine.SUITS.forEach((suit) => {
    foundationSlots[suit] = document.getElementById("foundation-" + suit);
    foundationCardContainers[suit] = document.getElementById("foundation-cards-" + suit);
  });

  const tableauCols = [];
  for (let i = 0; i < 7; i++) {
    tableauCols.push(document.getElementById("tableau-col-" + i));
  }

  /* ======================== GAME RUNTIME STATE ======================== */
  const engine = Engine.createEngine();
  const cleanup = window.GPG && window.GPG.createCleanupBag ? window.GPG.createCleanupBag() : null;

  let selection = null; // { type: 'waste'|'foundation'|'tableau', col?, index?, suit? }
  let activeHint = null;
  let hintTimer = null;
  let toastTimer = null;
  let autoCompleteTimer = null;
  let autoMoveTimer = null;
  let autoFoundationTimer = null;
  let isAutoRunning = false;
  let lastRevealedCardId = null;
  let lastPlacedCardIds = new Set();
  let gameCountedAsPlayed = false;
  let gameCountedAsWon = false;

  let paused = false;
  let timerStarted = false;
  let elapsedSec = 0;
  let timerInterval = null;
  let activeModalId = null;
  let pendingConfirmAction = null;
  let lastTapInfo = { time: 0, cardId: null };
  let lastDoubleMoveTime = 0;

  let layout = {
    cardW: 96,
    cardH: 134,
    colGap: 12,
    wasteFan: 24,
    faceDownOffset: 16,
    faceUpOffset: 28
  };

  let drag = null;

  /* ======================== HELPERS ======================== */
  function formatTime(totalSeconds) {
    const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    return h > 0 ? h + ":" + mm + ":" + ss : mm + ":" + ss;
  }

  function announce(msg) {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.announce) {
      window.GPG.a11y.announce(el.srAnnouncer, msg);
    } else if (el.srAnnouncer) {
      el.srAnnouncer.textContent = String(msg || "");
    }
  }

  function showToast(msg, durationMs) {
    if (!el.toast) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    toastTimer = setTimeout(() => {
      el.toast.classList.add("hidden");
      toastTimer = null;
    }, durationMs || 2400);
  }

  function clearHint() {
    activeHint = null;
    if (hintTimer) {
      clearTimeout(hintTimer);
      hintTimer = null;
    }
    document.querySelectorAll(".hint-source, .hint-target, .hint-target-card").forEach((node) => {
      node.classList.remove("hint-source", "hint-target", "hint-target-card");
    });
  }

  function stopAllTimers() {
    isAutoRunning = false;
    if (autoCompleteTimer) {
      clearTimeout(autoCompleteTimer);
      autoCompleteTimer = null;
    }
    if (autoMoveTimer) {
      clearTimeout(autoMoveTimer);
      autoMoveTimer = null;
    }
    if (autoFoundationTimer) {
      clearTimeout(autoFoundationTimer);
      autoFoundationTimer = null;
    }
  }

  function animationsEnabled() {
    if (!settings.animations) return false;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.prefersReducedMotion) {
      return !window.GPG.a11y.prefersReducedMotion();
    }
    return true;
  }

  function applySettingsToDOM() {
    document.body.classList.toggle("no-animations", !animationsEnabled());
    if (el.hudTimerPill) el.hudTimerPill.classList.toggle("hidden", !settings.showTimer);
    if (el.hudModeBadge) el.hudModeBadge.textContent = "Easy Mode";

    if (el.btnSound) {
      el.btnSound.setAttribute("aria-pressed", settings.sound ? "true" : "false");
      el.btnSound.setAttribute("aria-label", settings.sound ? "Sound ON" : "Sound OFF");
      const onIcon = el.btnSound.querySelector(".icon-sound-on");
      const offIcon = el.btnSound.querySelector(".icon-sound-off");
      if (onIcon) onIcon.classList.toggle("hidden", !settings.sound);
      if (offIcon) offIcon.classList.toggle("hidden", settings.sound);
    }

    if (el.optHighlightMoves) el.optHighlightMoves.checked = settings.highlightMoves;
    if (el.optAutoFoundation) el.optAutoFoundation.checked = settings.autoFoundation;
    if (el.optAnimations) el.optAnimations.checked = settings.animations;
    if (el.optSound) el.optSound.checked = settings.sound;
    if (el.optShowTimer) el.optShowTimer.checked = settings.showTimer;
  }

  /* ======================== TIMER ======================== */
  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function startTimerIfNeeded() {
    if (timerStarted || paused) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    timerStarted = true;
    markGamePlayedOnce();
    stopTimer();
    timerInterval = setInterval(() => {
      if (paused || activeModalId) return;
      const st = engine.getState();
      if (!st || st.status !== "playing") {
        stopTimer();
        return;
      }
      elapsedSec += 1;
      if (el.hudTimer) el.hudTimer.textContent = formatTime(elapsedSec);
    }, 1000);
  }

  function resetTimer() {
    stopTimer();
    timerStarted = false;
    elapsedSec = 0;
    if (el.hudTimer) el.hudTimer.textContent = "00:00";
  }

  /* ======================== STATS ======================== */
  function markGamePlayedOnce() {
    if (gameCountedAsPlayed) return;
    const state = engine.getState();
    if (!state) return;
    gameCountedAsPlayed = true;
    stats.draw1.played += 1;
    saveStats();
  }

  function recordWinStats() {
    if (gameCountedAsWon) return false;
    const state = engine.getState();
    if (!state) return false;
    markGamePlayedOnce();
    gameCountedAsWon = true;
    const bucket = stats.draw1;
    let isRecord = false;
    bucket.won += 1;
    bucket.totalMoves += state.moves;
    if (state.score > bucket.bestScore) {
      bucket.bestScore = state.score;
      isRecord = true;
    }
    const finishSec = Math.max(1, elapsedSec);
    if (bucket.bestTimeSec === null || finishSec < bucket.bestTimeSec) {
      bucket.bestTimeSec = finishSec;
      isRecord = true;
    }
    saveStats();
    return isRecord;
  }

  function renderStatsModal() {
    const d1 = stats.draw1;
    const d3 = stats.draw3;
    const bestTime =
      d1.bestTimeSec === null ? d3.bestTimeSec
        : d3.bestTimeSec === null ? d1.bestTimeSec
          : Math.min(d1.bestTimeSec, d3.bestTimeSec);
    const played = d1.played + d3.played;
    const won = d1.won + d3.won;
    const bestScore = Math.max(d1.bestScore, d3.bestScore);
    const totalMoves = d1.totalMoves + d3.totalMoves;
    const winRate = played > 0 ? Math.round((won / played) * 100) : 0;

    if (el.stPlayed) el.stPlayed.textContent = String(played);
    if (el.stWon) el.stWon.textContent = String(won);
    if (el.stWinRate) el.stWinRate.textContent = winRate + "%";
    if (el.stBestScore) el.stBestScore.textContent = String(bestScore);
    if (el.stBestTime) el.stBestTime.textContent = bestTime !== null ? formatTime(bestTime) : "--:--";
    if (el.stTotalMoves) el.stTotalMoves.textContent = String(totalMoves);
  }

  /* ======================== RESPONSIVE CARD SIZING ======================== */
  function updateLayoutMetrics() {
    if (!el.boardShell) return;
    const shellRect = el.boardShell.getBoundingClientRect();
    const isNarrow = window.innerWidth <= 520;
    const viewH = (window.GPG && window.GPG.viewport && window.GPG.viewport.getHeight()) || window.innerHeight;
    const isShortLandscape = viewH <= 460 && window.innerWidth > viewH;
    const padX = isNarrow ? 12 : isShortLandscape ? 22 : 34;
    const usableW = Math.max(260, shellRect.width - padX);

    const gap = isNarrow ? (window.innerWidth < 360 ? 3 : 4) : isShortLandscape ? 7 : Math.min(14, Math.max(6, Math.round(usableW * 0.012)));
    const maxCardWFromWidth = Math.floor((usableW - gap * 6) / 7);
    const maxCardWByHeight = isShortLandscape ? Math.floor((viewH - 120) / 3.85) : 112;
    const cardW = Math.max(38, Math.min(112, maxCardWFromWidth, maxCardWByHeight > 42 ? maxCardWByHeight : maxCardWFromWidth));
    const cardH = Math.round(cardW * 1.38);
    const radius = Math.max(5, Math.min(11, Math.round(cardW * 0.1)));
    const wasteFan = Math.max(10, Math.min(28, Math.round(cardW * 0.27)));
    const faceDownOffset = Math.max(7, Math.min(18, Math.round(cardH * 0.12)));
    const faceUpOffset = Math.max(16, Math.min(32, Math.round(cardH * 0.22)));

    layout = { cardW, cardH, colGap: gap, wasteFan, faceDownOffset, faceUpOffset };

    const root = document.documentElement.style;
    root.setProperty("--card-w", cardW + "px");
    root.setProperty("--card-h", cardH + "px");
    root.setProperty("--col-gap", gap + "px");
    root.setProperty("--card-radius", radius + "px");
    root.setProperty("--waste-fan", wasteFan + "px");
    root.setProperty("--rank-size", Math.max(0.68, Math.min(1.12, cardW / 86)).toFixed(2) + "rem");
    root.setProperty("--corner-suit-size", Math.max(0.62, Math.min(0.95, cardW / 98)).toFixed(2) + "rem");
    root.setProperty("--center-suit-size", Math.max(1.15, Math.min(2.7, cardW / 38)).toFixed(2) + "rem");
  }

  /* ======================== CARD DOM RENDERING ======================== */
  function createCardElement(card, opts) {
    const o = opts || {};
    const div = document.createElement("div");
    div.className = "card";
    div.dataset.cardId = card.id;
    div.dataset.suit = card.suit;
    div.dataset.rank = String(card.rank);
    div.dataset.color = card.color;

    if (!card.faceUp) {
      div.classList.add("face-down");
      const back = document.createElement("div");
      back.className = "card-back-pattern";
      back.setAttribute("aria-hidden", "true");
      div.appendChild(back);
      div.setAttribute("aria-label", "Face-down card");
      return div;
    }

    const meta = Engine.SUIT_META[card.suit];
    const rankLabel = Engine.RANK_LABELS[card.rank];
    div.classList.add("face-up", "suit-" + card.color);
    if (card.rank === 1) div.classList.add("is-ace");
    if (o.playable !== false) div.classList.add("playable");
    if (lastRevealedCardId === card.id) div.classList.add("anim-flip");
    if (lastPlacedCardIds.has(card.id)) div.classList.add("anim-place");

    div.setAttribute("aria-label", Engine.formatCardAria(card));
    if (o.sourceType) div.dataset.sourceType = o.sourceType;
    if (typeof o.col === "number") div.dataset.col = String(o.col);
    if (typeof o.index === "number") div.dataset.index = String(o.index);

    const topCorner = document.createElement("div");
    topCorner.className = "card-corner top";
    topCorner.innerHTML =
      '<span class="card-rank">' + rankLabel + "</span>" +
      '<span class="card-suit-sm">' + meta.symbol + "</span>";
    div.appendChild(topCorner);

    const center = document.createElement("div");
    center.className = "card-center";
    if (card.rank >= 11) {
      center.innerHTML =
        '<div class="card-court">' +
        '<span class="court-glyph">' + rankLabel + "</span>" +
        '<span class="court-suit">' + meta.symbol + "</span>" +
        "</div>";
    } else {
      center.innerHTML = '<span class="card-suit-lg">' + meta.symbol + "</span>";
    }
    div.appendChild(center);

    const bottomCorner = document.createElement("div");
    bottomCorner.className = "card-corner bottom";
    bottomCorner.innerHTML =
      '<span class="card-rank">' + rankLabel + "</span>" +
      '<span class="card-suit-sm">' + meta.symbol + "</span>";
    div.appendChild(bottomCorner);

    return div;
  }

  function isCardSelected(type, col, index, suit) {
    if (!selection || selection.type !== type) return false;
    if (type === "waste") return true;
    if (type === "foundation") return selection.suit === suit;
    if (type === "tableau") return selection.col === col && index >= selection.index;
    return false;
  }

  function getTableauCardOffsetY(colPile, index) {
    let y = 0;
    const faceDownCount = colPile.filter((c) => !c.faceUp).length;
    const faceUpCount = colPile.length - faceDownCount;
    const downStep = layout.faceDownOffset;
    const upStep = faceUpCount > 9 ? Math.max(15, layout.faceUpOffset - Math.floor((faceUpCount - 8) * 1.4)) : layout.faceUpOffset;
    for (let i = 0; i < index; i++) {
      y += colPile[i].faceUp ? upStep : downStep;
    }
    return y;
  }

  function clearValidDestinationHighlights() {
    document.querySelectorAll(".valid-dest, .valid-dest-card").forEach((n) => {
      n.classList.remove("valid-dest", "valid-dest-card");
    });
  }

  function highlightValidDestinationsForSource(source) {
    clearValidDestinationHighlights();
    if (!source) return;
    const targets = engine.getValidTargets(source);
    targets.forEach((t) => {
      if (t.type === "foundation") {
        const slot = foundationSlots[t.suit];
        if (slot) slot.classList.add("valid-dest");
      } else if (t.type === "tableau") {
        const colEl = tableauCols[t.col];
        if (!colEl) return;
        const cards = colEl.querySelectorAll(".card");
        if (cards.length > 0) cards[cards.length - 1].classList.add("valid-dest-card");
        else colEl.classList.add("valid-dest");
      }
    });
  }

  function render() {
    const state = engine.getState();
    if (!state) return;

    const analysis = engine.analyzeMoves();

    // Build lookup sets for subtle available-move glow
    const movableKeys = new Set();
    const foundationReadyKeys = new Set();
    if (settings.highlightMoves && state.status === "playing") {
      analysis.foundationMoves.forEach((m) => {
        if (m.source.type === "waste") foundationReadyKeys.add("waste");
        else if (m.source.type === "tableau") foundationReadyKeys.add("t-" + m.source.col + "-" + m.source.index);
      });
      const playableSources = engine.getPlayableSources();
      playableSources.forEach((s) => {
        if (s.type === "waste") movableKeys.add("waste");
        else if (s.type === "tableau") movableKeys.add("t-" + s.col + "-" + s.index);
      });
    }

    // HUD updates
    if (el.hudScore) el.hudScore.textContent = String(state.score);
    if (el.hudMoves) el.hudMoves.textContent = String(state.moves);
    if (el.hudTimer) el.hudTimer.textContent = formatTime(elapsedSec);
    if (el.hudModeBadge) el.hudModeBadge.textContent = "Easy Mode";
    if (el.btnUndo) el.btnUndo.disabled = !engine.canUndo() || isAutoRunning || state.status === "won";

    // Stock pile (Draw 1, unlimited passes)
    if (el.stockStack) {
      el.stockStack.innerHTML = "";
      const layers = Math.min(3, state.stock.length);
      for (let i = 0; i < layers; i++) {
        const backCard = createCardElement(
          { id: "stock-" + i, suit: "spades", rank: 1, color: "black", faceUp: false },
          { playable: false }
        );
        backCard.style.top = (-i * 2) + "px";
        backCard.style.left = (-i * 1.5) + "px";
        backCard.style.zIndex = String(i + 1);
        el.stockStack.appendChild(backCard);
      }
      if (el.stockCount) {
        el.stockCount.textContent = String(state.stock.length);
        el.stockCount.style.display = state.stock.length > 0 ? "inline-flex" : "none";
      }
      if (el.stockPile) {
        el.stockPile.setAttribute(
          "aria-label",
          state.stock.length > 0
            ? "Stock pile, " + state.stock.length + " cards remaining. Click to draw 1 card."
            : state.waste.length > 0
              ? "Stock empty. Click to recycle waste pile."
              : "Stock empty"
        );
      }
    }

    // Waste pile (always shows top 1 card in Draw 1 mode)
    if (el.wasteCards) {
      el.wasteCards.innerHTML = "";
      if (state.waste.length > 0) {
        const idx = state.waste.length - 1;
        const card = state.waste[idx];
        const cardEl = createCardElement(card, {
          sourceType: "waste",
          index: idx,
          playable: true
        });
        cardEl.style.left = "0px";
        cardEl.style.zIndex = "2";
        if (isCardSelected("waste")) cardEl.classList.add("selected");
        if (foundationReadyKeys.has("waste")) cardEl.classList.add("has-foundation-move");
        else if (movableKeys.has("waste")) cardEl.classList.add("has-move");
        el.wasteCards.appendChild(cardEl);
      }
    }

    // Foundations
    Engine.SUITS.forEach((suit) => {
      const pile = state.foundations[suit];
      const container = foundationCardContainers[suit];
      const slot = foundationSlots[suit];
      if (!container || !slot) return;
      container.innerHTML = "";
      if (pile.length > 0) {
        const top = pile[pile.length - 1];
        const cardEl = createCardElement(top, {
          sourceType: "foundation",
          col: -1,
          index: pile.length - 1,
          playable: true
        });
        cardEl.dataset.foundationSuit = suit;
        cardEl.style.zIndex = "2";
        if (isCardSelected("foundation", -1, pile.length - 1, suit)) {
          cardEl.classList.add("selected");
        }
        container.appendChild(cardEl);
        slot.setAttribute("aria-label", Engine.SUIT_META[suit].label + " foundation, " + Engine.formatCardAria(top));
      } else {
        slot.setAttribute("aria-label", Engine.SUIT_META[suit].label + " foundation, empty");
      }
    });

    // Tableau columns
    for (let colIdx = 0; colIdx < 7; colIdx++) {
      const colEl = tableauCols[colIdx];
      const pile = state.tableau[colIdx];
      if (!colEl) continue;
      colEl.innerHTML = "";

      const placeholder = document.createElement("div");
      placeholder.className = "col-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.textContent = "ANY";
      colEl.appendChild(placeholder);

      let colHeight = layout.cardH;
      for (let i = 0; i < pile.length; i++) {
        const card = pile[i];
        const y = getTableauCardOffsetY(pile, i);
        const cardEl = createCardElement(card, {
          sourceType: "tableau",
          col: colIdx,
          index: i,
          playable: card.faceUp
        });
        cardEl.style.top = y + "px";
        cardEl.style.zIndex = String(i + 2);
        if (card.faceUp) {
          if (isCardSelected("tableau", colIdx, i)) {
            cardEl.classList.add("selected");
          }
          const key = "t-" + colIdx + "-" + i;
          if (foundationReadyKeys.has(key)) {
            cardEl.classList.add("has-foundation-move");
          } else if (movableKeys.has(key)) {
            cardEl.classList.add("has-move");
          }
        }
        colEl.appendChild(cardEl);
        colHeight = Math.max(colHeight, y + layout.cardH);
      }
      colEl.style.height = colHeight + "px";
      colEl.setAttribute(
        "aria-label",
        pile.length === 0
          ? "Tableau column " + (colIdx + 1) + ", empty, accepts any card"
          : "Tableau column " + (colIdx + 1) + ", " + pile.length + " cards"
      );
    }

    // Highlight valid destinations if a card/sequence is selected
    if (selection) {
      highlightValidDestinationsForSource(selection);
    } else {
      clearValidDestinationHighlights();
    }

    // Auto Complete button glow state
    if (el.btnAutoComplete) {
      const ready = !isAutoRunning && engine.canAutoComplete();
      el.btnAutoComplete.classList.toggle("ready-glow", ready);
      el.btnAutoComplete.setAttribute(
        "aria-label",
        ready ? "Auto Complete — finish the game automatically" : "Auto Complete — available once all cards are face-up"
      );
    }

    // Gentle recovery banner when no useful moves remain (never Game Over!)
    if (el.recoveryBanner) {
      const showRecovery = !isAutoRunning && !paused && state.status === "playing" && analysis.isStalled;
      el.recoveryBanner.classList.toggle("hidden", !showRecovery);
    }

    // Re-apply active hint visuals if any
    if (activeHint) {
      applyHintVisuals(activeHint);
    }

    // Clear one-shot animation markers after render
    lastRevealedCardId = null;
    lastPlacedCardIds.clear();
  }

  /* ======================== ACTIONS & MOVES ======================== */
  function scheduleSafeAutoFoundation() {
    if (!settings.autoFoundation || paused || isAutoRunning) return;
    if (autoFoundationTimer) {
      clearTimeout(autoFoundationTimer);
      autoFoundationTimer = null;
    }
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    const nextSafe = engine.getNextEasyFoundationMove(true);
    if (!nextSafe) return;

    autoFoundationTimer = setTimeout(() => {
      autoFoundationTimer = null;
      if (!settings.autoFoundation || paused || isAutoRunning || activeModalId) return;
      const st = engine.getState();
      if (!st || st.status !== "playing") return;
      const mv = engine.getNextEasyFoundationMove(true);
      if (!mv) return;
      const res = engine.move(mv.source, mv.target);
      if (res.ok) {
        if (res.revealedCard) lastRevealedCardId = res.revealedCard.id;
        if (res.movedCards) res.movedCards.forEach((c) => lastPlacedCardIds.add(c.id));
        playSfx("foundation");
        render();
        if (res.won) {
          onGameWon();
        } else {
          scheduleSafeAutoFoundation();
        }
      }
    }, animationsEnabled() ? 190 : 40);
  }

  function handleMoveResult(res, options) {
    const opts = options || {};
    if (!res || !res.ok) {
      playSfx("soft");
      return false;
    }
    startTimerIfNeeded();
    clearHint();
    selection = null;

    if (res.revealedCard) {
      lastRevealedCardId = res.revealedCard.id;
      playSfx("flip");
    }
    if (res.movedCards) {
      res.movedCards.forEach((c) => lastPlacedCardIds.add(c.id));
    }

    if (res.target && res.target.type === "foundation") {
      playSfx("foundation");
    } else {
      playSfx("move");
    }

    render();

    if (res.won) {
      onGameWon();
    } else if (!opts.skipAutoFoundation && !(res.source && res.source.type === "foundation")) {
      scheduleSafeAutoFoundation();
    }
    return true;
  }

  function tryMove(source, target) {
    if (paused || isAutoRunning) return false;
    const res = engine.move(source, target);
    if (!res.ok) {
      playSfx("soft");
      return false;
    }
    return handleMoveResult(res);
  }

  function tryAutoFoundationFromSource(source) {
    if (paused || isAutoRunning) return false;
    const cards = engine.getMovableCards(source);
    if (!cards || cards.length !== 1) return false;
    const suit = engine.findBestFoundation(cards[0]);
    if (!suit) return false;
    return tryMove(source, { type: "foundation", suit });
  }

  function handleStockClick() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    unlockAudio();
    startTimerIfNeeded();
    clearHint();
    selection = null;

    const res = engine.draw();
    if (res.ok) {
      if (res.action === "draw" && res.drawn) {
        res.drawn.forEach((c) => lastPlacedCardIds.add(c.id));
        announce("Drew " + res.drawn.map(Engine.formatCardAria).join(", "));
      } else if (res.action === "recycle") {
        announce("Waste pile recycled back to stock");
        showToast("Stock refreshed — unlimited passes!", 1600);
      }
      playSfx("stock");
      render();
      if (res.action === "draw") {
        scheduleSafeAutoFoundation();
      }
    } else {
      playSfx("soft");
      showToast("Stock pile is empty.");
    }
  }

  function handleUndo() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status === "won") return;
    if (autoFoundationTimer) {
      clearTimeout(autoFoundationTimer);
      autoFoundationTimer = null;
    }
    clearHint();
    selection = null;
    const res = engine.undo();
    if (res.ok) {
      playSfx("select");
      render();
      announce("Move undone");
    } else {
      showToast("Nothing to undo yet.");
    }
  }

  function applyHintVisuals(hint) {
    if (!hint || hint.type === "stalled") return;
    if (hint.type === "stock" || hint.type === "recycle") {
      if (el.stockPile) el.stockPile.classList.add("hint-source");
      return;
    }

    if (hint.source.type === "waste") {
      const wasteNodes = el.wasteCards ? el.wasteCards.querySelectorAll(".card") : [];
      if (wasteNodes.length > 0) wasteNodes[wasteNodes.length - 1].classList.add("hint-source");
    } else if (hint.source.type === "tableau") {
      const colEl = tableauCols[hint.source.col];
      if (colEl) {
        const cardNode = colEl.querySelector('.card[data-index="' + hint.source.index + '"]');
        if (cardNode) cardNode.classList.add("hint-source");
      }
    }

    if (hint.target.type === "foundation") {
      const slot = foundationSlots[hint.target.suit];
      if (slot) slot.classList.add("hint-target");
    } else if (hint.target.type === "tableau") {
      const colEl = tableauCols[hint.target.col];
      if (colEl) {
        const cards = colEl.querySelectorAll(".card");
        if (cards.length > 0) cards[cards.length - 1].classList.add("hint-target-card");
        else colEl.classList.add("hint-target");
      }
    }
  }

  function handleHint() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    clearHint();
    const hint = engine.findHint();
    if (!hint || hint.type === "stalled") {
      playSfx("soft");
      showToast("No easy moves left — tap Shuffle Help to refresh!", 3200);
      announce("No useful moves remain. Shuffle Help is available.");
      render();
      return;
    }
    activeHint = hint;
    applyHintVisuals(hint);
    playSfx("select");
    showToast("Hint: " + hint.reason, 2800);
    announce("Hint: " + hint.reason);
    hintTimer = setTimeout(clearHint, 2600);
  }

  function handleAutoMove() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    stopAllTimers();
    clearHint();
    selection = null;
    unlockAudio();
    startTimerIfNeeded();

    const firstFound = engine.getNextEasyFoundationMove(false);
    if (!firstFound) {
      // No foundation card available right now — try one helpful easy move (flip card / waste to tableau)
      const hint = engine.findHint();
      if (hint && hint.type === "move") {
        const res = engine.move(hint.source, hint.target);
        if (res.ok) {
          handleMoveResult(res);
          showToast("Auto Move: " + hint.reason, 2000);
          return;
        }
      }
      if (hint && (hint.type === "stock" || hint.type === "recycle")) {
        handleStockClick();
        return;
      }
      showToast("No eligible auto moves — try Shuffle Help!", 2600);
      render();
      return;
    }

    isAutoRunning = true;
    let movedCount = 0;

    function stepFoundation() {
      if (!isAutoRunning || paused) {
        stopAllTimers();
        render();
        return;
      }
      const next = engine.getNextEasyFoundationMove(false);
      if (!next) {
        isAutoRunning = false;
        if (movedCount > 0) {
          showToast("Moved " + movedCount + " card" + (movedCount === 1 ? "" : "s") + " to foundation!", 1800);
        }
        render();
        return;
      }
      const res = engine.move(next.source, next.target);
      if (!res.ok) {
        isAutoRunning = false;
        render();
        return;
      }
      movedCount += 1;
      if (res.revealedCard) lastRevealedCardId = res.revealedCard.id;
      if (res.movedCards) res.movedCards.forEach((c) => lastPlacedCardIds.add(c.id));
      playSfx("foundation");
      render();
      if (res.won) {
        stopAllTimers();
        onGameWon();
        return;
      }
      autoMoveTimer = setTimeout(stepFoundation, animationsEnabled() ? 130 : 30);
    }

    stepFoundation();
  }

  function stateSignature(state) {
    return (
      state.stock.map((c) => c.id).join(",") + "|" +
      state.waste.map((c) => c.id).join(",") + "|" +
      Engine.SUITS.map((s) => state.foundations[s].length).join(",") + "|" +
      state.tableau.map((col) => col.map((c) => c.id).join(".")).join(";")
    );
  }

  function startAutoComplete() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    if (!engine.canAutoComplete()) {
      showToast("Flip all face-down cards first, or tap Auto Move!", 2600);
      announce("Auto Complete is available once all face-down cards are turned over.");
      return;
    }

    stopAllTimers();
    clearHint();
    selection = null;
    isAutoRunning = true;
    startTimerIfNeeded();

    const visited = new Set();
    let safetySteps = 0;

    function step() {
      if (!isAutoRunning || paused) {
        stopAllTimers();
        render();
        return;
      }
      const current = engine.getState();
      if (!current || current.status === "won") {
        stopAllTimers();
        render();
        return;
      }
      const sig = stateSignature(current);
      if (visited.has(sig) || safetySteps > 260) {
        stopAllTimers();
        showToast("Paused Auto Complete — tap Shuffle Help to unlock the last cards!", 2800);
        render();
        return;
      }
      visited.add(sig);
      safetySteps += 1;

      const next = engine.getNextAutoCompleteMove();
      if (!next) {
        stopAllTimers();
        showToast("Tap Shuffle Help to finish the last cards!", 2600);
        render();
        return;
      }

      if (next.type === "draw" || next.type === "recycle") {
        const res = engine.draw();
        if (!res.ok) {
          stopAllTimers();
          render();
          return;
        }
        if (res.drawn) res.drawn.forEach((c) => lastPlacedCardIds.add(c.id));
        playSfx("stock");
        render();
      } else {
        const res = engine.move(next.source, next.target);
        if (!res.ok) {
          stopAllTimers();
          render();
          return;
        }
        if (res.movedCards) res.movedCards.forEach((c) => lastPlacedCardIds.add(c.id));
        playSfx("foundation");
        render();
        if (res.won) {
          stopAllTimers();
          onGameWon();
          return;
        }
      }

      autoCompleteTimer = setTimeout(step, animationsEnabled() ? 80 : 20);
    }

    step();
  }

  function handleRecoveryShuffle() {
    if (paused || isAutoRunning) return;
    const state = engine.getState();
    if (!state || state.status !== "playing") return;
    stopAllTimers();
    clearHint();
    selection = null;
    closeAllModals();
    startTimerIfNeeded();

    const res = engine.recover();
    if (res.ok) {
      playSfx("shuffle");
      render();
      showToast("Shuffled remaining cards — fresh moves are ready!", 2400);
      announce("Remaining cards shuffled. New moves available.");
      scheduleSafeAutoFoundation();
    } else {
      showToast("Try starting a fresh New Game!", 2200);
    }
  }

  function startNewGame() {
    stopAllTimers();
    clearHint();
    selection = null;
    paused = false;
    updatePauseUI();
    closeAllModals();

    settings.drawCount = 1;
    saveSettings();
    applySettingsToDOM();

    gameCountedAsPlayed = false;
    gameCountedAsWon = false;
    engine.newGame({ drawCount: 1, ensurePlayable: true });
    resetTimer();
    updateLayoutMetrics();
    render();
    showToast("New relaxing game dealt!", 1600);
    announce("New easy Solitaire game dealt");
  }

  function restartCurrentGame() {
    stopAllTimers();
    clearHint();
    selection = null;
    paused = false;
    updatePauseUI();
    closeAllModals();

    gameCountedAsPlayed = false;
    gameCountedAsWon = false;
    engine.restart();
    resetTimer();
    render();
    showToast("Deal restarted.", 1600);
    announce("Current deal restarted");
  }

  function onGameWon() {
    stopAllTimers();
    stopTimer();
    clearHint();
    selection = null;
    const state = engine.getState();
    const isRecord = recordWinStats();

    if (el.winScore) el.winScore.textContent = String(state.score);
    if (el.winTime) el.winTime.textContent = formatTime(elapsedSec);
    if (el.winMoves) el.winMoves.textContent = String(state.moves);
    if (el.winRecordBadge) el.winRecordBadge.classList.toggle("hidden", !isRecord);

    playSfx("victory");
    if (animationsEnabled()) launchConfetti();
    openModal("win-modal");
    announce("Nicely done! You won Solitaire.");
  }

  /* ======================== PAUSE ======================== */
  function updatePauseUI() {
    if (el.pauseOverlay) el.pauseOverlay.classList.toggle("hidden", !paused);
    if (el.btnPause) {
      el.btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
      el.btnPause.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
      const pi = el.btnPause.querySelector(".icon-pause");
      const pli = el.btnPause.querySelector(".icon-play");
      if (pi) pi.classList.toggle("hidden", paused);
      if (pli) pli.classList.toggle("hidden", !paused);
    }
    if (paused) {
      const st = engine.getState();
      if (el.pauseScore && st) el.pauseScore.textContent = String(st.score);
      if (el.pauseMoves && st) el.pauseMoves.textContent = String(st.moves);
      if (el.pauseTime) el.pauseTime.textContent = formatTime(elapsedSec);
    }
  }

  function togglePause(forceState) {
    const state = engine.getState();
    if (!state || state.status === "won") return;
    if (activeModalId && forceState !== false) return;
    paused = typeof forceState === "boolean" ? forceState : !paused;
    updatePauseUI();
    announce(paused ? "Game paused" : "Game resumed");
  }

  /* ======================== MODALS ======================== */
  const MODALS = {
    "settings-modal": el.settingsModal,
    "stats-modal": el.statsModal,
    "help-modal": el.helpModal,
    "win-modal": el.winModal,
    "confirm-modal": el.confirmModal
  };

  function openModal(id) {
    const modal = MODALS[id];
    if (!modal) return;
    closeAllModals();
    activeModalId = id;
    if (id === "stats-modal") {
      renderStatsModal();
    } else if (id === "settings-modal") {
      applySettingsToDOM();
    }
    modal.classList.remove("hidden");
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.trapFocus) {
      window.GPG.a11y.trapFocus(modal, {
        onEscape: () => closeModal(id)
      });
    }
  }

  function closeModal(id) {
    const modal = MODALS[id];
    if (modal) modal.classList.add("hidden");
    if (activeModalId === id) activeModalId = null;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
      window.GPG.a11y.releaseFocus();
    }
  }

  function closeAllModals() {
    Object.keys(MODALS).forEach((k) => {
      if (MODALS[k]) MODALS[k].classList.add("hidden");
    });
    activeModalId = null;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
      window.GPG.a11y.releaseFocus();
    }
  }

  function openConfirm(title, message, onConfirm) {
    pendingConfirmAction = onConfirm;
    if (el.confirmTitle) el.confirmTitle.textContent = title;
    if (el.confirmMessage) el.confirmMessage.textContent = message;
    openModal("confirm-modal");
  }

  /* ======================== DRAG, DROP & TAP INTERACTION ======================== */
  function parseSourceFromCardEl(cardEl) {
    if (!cardEl || !cardEl.classList.contains("face-up")) return null;
    if (cardEl.dataset.playable === "false") return null;
    const srcType = cardEl.dataset.sourceType;
    if (srcType === "waste") return { type: "waste" };
    if (srcType === "foundation") {
      return { type: "foundation", suit: cardEl.dataset.foundationSuit || cardEl.dataset.suit };
    }
    if (srcType === "tableau") {
      return {
        type: "tableau",
        col: Number(cardEl.dataset.col),
        index: Number(cardEl.dataset.index)
      };
    }
    return null;
  }

  function findDropTargetAtPoint(clientX, clientY, source) {
    let best = null;
    let bestScore = Infinity;

    const moving = engine.getMovableCards(source);
    if (moving && moving.length === 1) {
      Engine.SUITS.forEach((suit) => {
        const slot = foundationSlots[suit];
        if (!slot) return;
        const rect = slot.getBoundingClientRect();
        const pad = 14;
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          const target = { type: "foundation", suit };
          if (engine.canMove(source, target)) {
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dist = Math.hypot(clientX - cx, clientY - cy);
            if (dist < bestScore) {
              bestScore = dist;
              best = { target, el: slot };
            }
          }
        }
      });
    }

    for (let colIdx = 0; colIdx < 7; colIdx++) {
      if (source.type === "tableau" && source.col === colIdx) continue;
      const colEl = tableauCols[colIdx];
      if (!colEl) continue;
      const rect = colEl.getBoundingClientRect();
      const padX = Math.max(8, layout.colGap * 0.7);
      const padTop = 12;
      const padBottom = 44;
      if (
        clientX >= rect.left - padX &&
        clientX <= rect.right + padX &&
        clientY >= rect.top - padTop &&
        clientY <= rect.bottom + padBottom
      ) {
        const target = { type: "tableau", col: colIdx };
        if (engine.canMove(source, target)) {
          const cx = rect.left + rect.width / 2;
          const dist = Math.abs(clientX - cx) + 20;
          if (dist < bestScore) {
            bestScore = dist;
            best = { target, el: colEl };
          }
        }
      }
    }

    return best;
  }

  function clearDropHighlights() {
    document.querySelectorAll(".drop-valid").forEach((n) => n.classList.remove("drop-valid"));
  }

  function beginDragVisual() {
    if (!drag || drag.started) return;
    drag.started = true;
    clearHint();
    el.dragLayer.innerHTML = "";

    drag.cards.forEach((card, i) => {
      const clone = createCardElement(card, { playable: false });
      clone.style.position = "absolute";
      clone.style.top = (i * layout.faceUpOffset) + "px";
      clone.style.left = "0px";
      clone.style.zIndex = String(i + 1);
      clone.classList.remove("anim-flip", "anim-place");
      el.dragLayer.appendChild(clone);
    });

    drag.originEls.forEach((node) => node.classList.add("dragging-origin"));
    highlightValidDestinationsForSource(drag.source);
    updateDragPosition(drag.lastX, drag.lastY);
  }

  function updateDragPosition(clientX, clientY) {
    if (!drag || !drag.started) return;
    drag.lastX = clientX;
    drag.lastY = clientY;
    const x = clientX - drag.offsetX;
    const y = clientY - drag.offsetY;
    el.dragLayer.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";

    clearDropHighlights();
    const hit = findDropTargetAtPoint(clientX, clientY, drag.source);
    if (hit && hit.el) {
      hit.el.classList.add("drop-valid");
    }
  }

  function endDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;

    clearDropHighlights();
    el.dragLayer.innerHTML = "";
    el.dragLayer.style.transform = "";
    d.originEls.forEach((node) => node.classList.remove("dragging-origin"));

    if (d.started) {
      const hit = findDropTargetAtPoint(d.lastX, d.lastY, d.source);
      if (hit) {
        tryMove(d.source, hit.target);
      } else {
        clearValidDestinationHighlights();
        playSfx("soft");
      }
      return;
    }

    handleCardTap(d.source, d.cardEl, d.cards[0]);
  }

  function handleCardTap(source, cardEl, card) {
    const now = performance.now();
    const isDoubleTap = lastTapInfo.cardId === card.id && now - lastTapInfo.time < 340;
    lastTapInfo = { time: now, cardId: card.id };

    // Double-tap always sends a single card straight to its foundation
    if (isDoubleTap && tryAutoFoundationFromSource(source)) {
      lastTapInfo = { time: 0, cardId: null };
      lastDoubleMoveTime = now;
      return;
    }

    // If something is already selected, try moving selected -> clicked destination
    if (selection) {
      const sameSource =
        selection.type === source.type &&
        (source.type !== "tableau" || (selection.col === source.col && selection.index === source.index)) &&
        (source.type !== "foundation" || selection.suit === source.suit);

      if (sameSource) {
        if (source.type !== "foundation" && tryAutoFoundationFromSource(source)) return;
        selection = null;
        render();
        return;
      }

      const target =
        source.type === "tableau"
          ? { type: "tableau", col: source.col }
          : source.type === "foundation"
            ? { type: "foundation", suit: source.suit }
            : null;

      if (target && engine.canMove(selection, target)) {
        tryMove(selection, target);
        return;
      }
    }

    // Auto foundation on single tap only when setting is ON and card is not from foundation
    if (settings.autoFoundation && source.type !== "foundation" && tryAutoFoundationFromSource(source)) {
      return;
    }

    // Select this card/stack and highlight all valid destinations
    selection = source;
    playSfx("select");
    render();
    announce("Selected " + Engine.formatCardAria(card));
  }

  function onBoardPointerDown(e) {
    if (paused || activeModalId || isAutoRunning) return;
    if (e.button !== undefined && e.button !== 0) return;
    unlockAudio();

    const targetEl = e.target;
    if (!targetEl || !targetEl.closest) return;

    if (targetEl.closest("#stock-pile")) {
      e.preventDefault();
      handleStockClick();
      return;
    }

    const cardEl = targetEl.closest(".card");
    if (!cardEl) {
      if (selection) {
        const foundationEl = targetEl.closest("[data-foundation]");
        if (foundationEl) {
          e.preventDefault();
          const suit = foundationEl.getAttribute("data-foundation");
          if (!tryMove(selection, { type: "foundation", suit })) {
            selection = null;
            render();
          }
          return;
        }
        const colEl = targetEl.closest("[data-col]");
        if (colEl) {
          e.preventDefault();
          const col = Number(colEl.getAttribute("data-col"));
          if (!tryMove(selection, { type: "tableau", col })) {
            selection = null;
            render();
          }
          return;
        }
        selection = null;
        render();
      }
      return;
    }

    const source = parseSourceFromCardEl(cardEl);
    if (!source) return;

    const cards = engine.getMovableCards(source);
    if (!cards || cards.length === 0) return;

    e.preventDefault();

    const rect = cardEl.getBoundingClientRect();
    const originEls = [cardEl];
    if (source.type === "tableau") {
      const colEl = tableauCols[source.col];
      if (colEl) {
        colEl.querySelectorAll(".card").forEach((n) => {
          if (Number(n.dataset.index) > source.index) {
            originEls.push(n);
          }
        });
      }
    }

    drag = {
      pointerId: e.pointerId,
      source,
      cards,
      cardEl,
      originEls,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      started: false
    };
  }

  function onGlobalPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.started && Math.hypot(dx, dy) > 6) {
      beginDragVisual();
    }
    if (drag.started) {
      e.preventDefault();
      updateDragPosition(e.clientX, e.clientY);
    }
  }

  function onGlobalPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    endDrag();
  }

  function onBoardDoubleClick(e) {
    if (paused || activeModalId || isAutoRunning) return;
    // Prevent double-firing if pointerup double-tap already moved the card
    if (performance.now() - lastDoubleMoveTime < 420) return;
    const cardEl = e.target && e.target.closest ? e.target.closest(".card") : null;
    if (!cardEl) return;
    const source = parseSourceFromCardEl(cardEl);
    if (!source || source.type === "foundation") return;
    tryAutoFoundationFromSource(source);
  }

  /* ======================== KEYBOARD SHORTCUTS ======================== */
  function onKeyDown(e) {
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    const inInput = tag === "input" || tag === "textarea" || tag === "select";
    if (inInput) return;

    if (e.key === "Escape") {
      if (activeModalId) {
        e.preventDefault();
        closeModal(activeModalId);
      } else if (paused) {
        e.preventDefault();
        togglePause(false);
      } else if (selection) {
        e.preventDefault();
        selection = null;
        render();
      }
      return;
    }

    if (activeModalId) return;

    const key = e.key.toLowerCase();
    if (key === "n") {
      e.preventDefault();
      startNewGame();
    } else if (key === "u") {
      e.preventDefault();
      handleUndo();
    } else if (key === "h") {
      e.preventDefault();
      handleHint();
    } else if (key === "a") {
      e.preventDefault();
      handleAutoMove();
    } else if (key === "p") {
      e.preventDefault();
      togglePause();
    } else if (key === "r") {
      e.preventDefault();
      restartCurrentGame();
    } else if (key === "m") {
      e.preventDefault();
      settings.sound = !settings.sound;
      saveSettings();
      applySettingsToDOM();
      if (settings.sound) unlockAudio();
    } else if (e.code === "Space" || e.key === " ") {
      if (tag === "button" || tag === "a") return;
      e.preventDefault();
      handleStockClick();
    }
  }

  /* ======================== CONFETTI ======================== */
  function launchConfetti() {
    const canvas = el.confettiCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#e4572e", "#2f80ed", "#f4b400", "#1e8a58", "#c92a2a", "#1d2b53"];
    const pieces = [];
    for (let i = 0; i < 90; i++) {
      pieces.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 3.6,
        vy: 2.2 + Math.random() * 3.6,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        color: colors[i % colors.length]
      });
    }

    let frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.rot += p.vrot;
        if (p.y < h + 30) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        ctx.restore();
      });
      if (alive && frames < 230) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }
    requestAnimationFrame(tick);
  }

  /* ======================== EVENT WIRING ======================== */
  function listen(target, type, handler, options) {
    if (!target) return;
    if (cleanup) cleanup.listen(target, type, handler, options);
    else target.addEventListener(type, handler, options);
  }

  function wireEvents() {
    listen(el.boardShell, "pointerdown", onBoardPointerDown);
    listen(el.boardShell, "dblclick", onBoardDoubleClick);
    listen(window, "pointermove", onGlobalPointerMove, { passive: false });
    listen(window, "pointerup", onGlobalPointerUp);
    listen(window, "pointercancel", onGlobalPointerUp);
    listen(window, "keydown", onKeyDown);

    listen(el.stockPile, "keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleStockClick();
      }
    });

    const onResize = window.GPG && window.GPG.debounce
      ? window.GPG.debounce(() => {
          updateLayoutMetrics();
          render();
        }, 60)
      : () => {
          updateLayoutMetrics();
          render();
        };
    listen(window, "resize", onResize);
    listen(window, "orientationchange", onResize);

    // Top bar controls
    listen(el.btnSound, "click", () => {
      settings.sound = !settings.sound;
      saveSettings();
      applySettingsToDOM();
      if (settings.sound) {
        unlockAudio();
        playSfx("select");
      }
    });
    listen(el.btnPause, "click", () => togglePause());
    listen(el.btnStats, "click", () => openModal("stats-modal"));
    listen(el.btnHelp, "click", () => openModal("help-modal"));
    listen(el.btnSettings, "click", () => openModal("settings-modal"));

    if (el.btnFullscreen && window.GPG && window.GPG.fullscreen) {
      el.btnFullscreen.hidden = false;
      const unbindFs = window.GPG.fullscreen.bindButton(el.btnFullscreen, {
        hideWhenUnsupported: true,
        enterLabel: "Enter fullscreen",
        exitLabel: "Exit fullscreen"
      });
      if (cleanup) cleanup.add(unbindFs);
    }

    // Bottom action bar (all 6 core buttons)
    listen(el.btnNewGame, "click", startNewGame);
    listen(el.btnUndo, "click", handleUndo);
    listen(el.btnHint, "click", handleHint);
    listen(el.btnAutoMove, "click", handleAutoMove);
    listen(el.btnAutoComplete, "click", startAutoComplete);
    listen(el.btnRestart, "click", restartCurrentGame);

    // Recovery banner buttons
    listen(el.btnRecoverShuffle, "click", handleRecoveryShuffle);
    listen(el.btnRecoverNew, "click", startNewGame);

    // Pause overlay buttons
    listen(el.btnResume, "click", () => togglePause(false));
    listen(el.btnPauseRestart, "click", restartCurrentGame);
    listen(el.btnPauseNew, "click", startNewGame);

    // Settings modal
    listen(el.optHighlightMoves, "change", () => {
      settings.highlightMoves = Boolean(el.optHighlightMoves.checked);
      saveSettings();
      render();
    });
    listen(el.optAutoFoundation, "change", () => {
      settings.autoFoundation = Boolean(el.optAutoFoundation.checked);
      saveSettings();
    });
    listen(el.optAnimations, "change", () => {
      settings.animations = Boolean(el.optAnimations.checked);
      saveSettings();
      applySettingsToDOM();
    });
    listen(el.optSound, "change", () => {
      settings.sound = Boolean(el.optSound.checked);
      saveSettings();
      applySettingsToDOM();
      if (settings.sound) unlockAudio();
    });
    listen(el.optShowTimer, "change", () => {
      settings.showTimer = Boolean(el.optShowTimer.checked);
      saveSettings();
      applySettingsToDOM();
    });
    listen(el.btnSettingsShuffle, "click", handleRecoveryShuffle);
    listen(el.btnSettingsRestart, "click", restartCurrentGame);
    listen(el.btnSettingsNew, "click", startNewGame);

    // Statistics modal
    listen(el.btnResetStats, "click", () => {
      openConfirm(
        "Reset Statistics?",
        "This will permanently clear your local Solitaire records.",
        () => {
          stats = createDefaultStats();
          saveStats();
          renderStatsModal();
          showToast("Statistics reset.");
        }
      );
    });

    // Victory modal
    listen(el.btnWinPlayAgain, "click", startNewGame);
    listen(el.btnWinNewGame, "click", () => closeModal("win-modal"));

    // Confirm modal
    listen(el.btnConfirmCancel, "click", () => {
      pendingConfirmAction = null;
      closeModal("confirm-modal");
    });
    listen(el.btnConfirmOk, "click", () => {
      const fn = pendingConfirmAction;
      pendingConfirmAction = null;
      closeModal("confirm-modal");
      if (typeof fn === "function") fn();
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      listen(btn, "click", () => {
        closeModal(btn.getAttribute("data-close-modal"));
      });
    });
    Object.keys(MODALS).forEach((id) => {
      const backdrop = MODALS[id];
      listen(backdrop, "click", (e) => {
        if (e.target === backdrop) closeModal(id);
      });
    });

    listen(window, "pagehide", () => {
      stopTimer();
      stopAllTimers();
      if (hintTimer) clearTimeout(hintTimer);
      if (toastTimer) clearTimeout(toastTimer);
    });
  }

  /* ======================== TEST / INSPECTION HOOK ======================== */
  window.__GPSOL__ = {
    getState: () => engine.getSnapshot(),
    getSettings: () => Object.assign({}, settings),
    getStats: () => JSON.parse(JSON.stringify(stats)),
    isPaused: () => paused,
    getElapsedSec: () => elapsedSec,
    canUndo: () => engine.canUndo(),
    getUndoCount: () => engine.getUndoCount(),
    canAutoComplete: () => engine.canAutoComplete(),
    findHint: () => engine.findHint(),
    analyzeMoves: () => engine.analyzeMoves(),
    countAllCards: () => engine.countAllCards(),
    verifyIntegrity: () => engine.verifyIntegrity(),
    dealSeeded: (seed) => {
      stopAllTimers();
      clearHint();
      selection = null;
      paused = false;
      updatePauseUI();
      closeAllModals();
      gameCountedAsPlayed = false;
      gameCountedAsWon = false;
      engine.newGame({ seed, drawCount: 1 });
      settings.drawCount = 1;
      applySettingsToDOM();
      resetTimer();
      render();
      return engine.getSnapshot();
    },
    loadTestState: (customState) => {
      stopAllTimers();
      clearHint();
      selection = null;
      paused = false;
      updatePauseUI();
      closeAllModals();
      gameCountedAsPlayed = false;
      gameCountedAsWon = false;
      engine.loadState(customState);
      settings.drawCount = 1;
      applySettingsToDOM();
      resetTimer();
      render();
      return engine.getSnapshot();
    },
    move: (source, target) => {
      const res = engine.move(source, target);
      if (res.ok) handleMoveResult(res, { skipAutoFoundation: true });
      return res;
    },
    draw: () => {
      handleStockClick();
      return engine.getSnapshot();
    },
    recover: () => {
      handleRecoveryShuffle();
      return engine.getSnapshot();
    }
  };

  /* ======================== BOOTSTRAP ======================== */
  applySettingsToDOM();
  wireEvents();
  engine.newGame({ drawCount: 1, ensurePlayable: true });
  updateLayoutMetrics();
  render();
})();
