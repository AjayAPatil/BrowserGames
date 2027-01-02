/* ============================================================================
   Pallanguzhi (पल्लांगुळी) — Safe Save/Resume & Settings Storage
   Uses shared window.GPG.storage when available, with localStorage fallback.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.PallanguzhiConfig;
  const SAVE_KEY = Config ? Config.SAVE_KEY : "gpg_pallanguzhi_save_v1";
  const SETTINGS_KEY = Config ? Config.SETTINGS_KEY : "gpg_pallanguzhi_settings_v1";
  const DEFAULT_SETTINGS = (Config && Config.DEFAULT_SETTINGS) || {};

  function hasGPGStorage() {
    return Boolean(root.GPG && root.GPG.storage);
  }

  function safeGetJSON(key, fallback) {
    try {
      if (hasGPGStorage()) {
        return root.GPG.storage.getJSON(key, fallback);
      }
      const raw = root.localStorage.getItem(key);
      if (!raw) return typeof fallback === "function" ? fallback() : fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("[Pallanguzhi Storage] Read failed:", key, err);
      return typeof fallback === "function" ? fallback() : fallback;
    }
  }

  function safeSetJSON(key, val) {
    try {
      if (hasGPGStorage()) {
        return root.GPG.storage.setJSON(key, val);
      }
      root.localStorage.setItem(key, JSON.stringify(val));
      return { ok: true };
    } catch (err) {
      console.warn("[Pallanguzhi Storage] Write failed:", key, err);
      return { ok: false, error: err };
    }
  }

  function safeRemove(key) {
    try {
      if (hasGPGStorage()) {
        return root.GPG.storage.removeItem(key);
      }
      root.localStorage.removeItem(key);
      return true;
    } catch (err) {
      return false;
    }
  }

  function isPlainObj(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function sanitizeSettings(raw) {
    const base = Object.assign({}, DEFAULT_SETTINGS, {
      playerNames: (DEFAULT_SETTINGS.playerNames || ["Player 1", "Player 2"]).slice()
    });
    if (!isPlainObj(raw)) return base;

    const limits = (Config && Config.CUSTOM_LIMITS) || { minPitsPerPlayer: 3, maxPitsPerPlayer: 9, minSeedsPerPit: 2, maxSeedsPerPit: 10 };
    const clamp = (v, fb, lo, hi) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : fb;
    };

    base.variant = raw.variant === "custom" ? "custom" : "traditional";
    base.mode = raw.mode === "relaxed" || raw.mode === "practice" ? raw.mode : "traditional";
    base.opponent = raw.opponent === "cpu" ? "cpu" : "human";
    base.aiDifficulty = raw.aiDifficulty === "easy" ? "easy" : "normal";
    base.pitsPerPlayer = clamp(raw.pitsPerPlayer, base.pitsPerPlayer, limits.minPitsPerPlayer, limits.maxPitsPerPlayer);
    base.seedsPerPit = clamp(raw.seedsPerPit, base.seedsPerPit, limits.minSeedsPerPit, limits.maxSeedsPerPit);
    base.pasuEnabled = typeof raw.pasuEnabled === "boolean" ? raw.pasuEnabled : base.pasuEnabled;
    base.pasuOwner = raw.pasuOwner === "active_player" ? "active_player" : "row_owner";
    base.roundVariant = raw.roundVariant === "single_round" ? "single_round" : "multi_round";
    base.captureVariant = raw.captureVariant === "none" ? "none" : "gap_capture";
    base.soundEnabled = typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : base.soundEnabled;
    base.reducedAnimations = typeof raw.reducedAnimations === "boolean" ? raw.reducedAnimations : base.reducedAnimations;
    base.animationSpeed = raw.animationSpeed === "slow" || raw.animationSpeed === "fast" ? raw.animationSpeed : "normal";
    base.showPreview = typeof raw.showPreview === "boolean" ? raw.showPreview : base.showPreview;

    if (Array.isArray(raw.playerNames)) {
      base.playerNames = [
        typeof raw.playerNames[0] === "string" && raw.playerNames[0].trim() ? raw.playerNames[0].trim().slice(0, 18) : "Player 1",
        typeof raw.playerNames[1] === "string" && raw.playerNames[1].trim() ? raw.playerNames[1].trim().slice(0, 18) : "Player 2"
      ];
    }
    return base;
  }

  function validateSavedState(raw) {
    if (!isPlainObj(raw)) return false;
    if (!Number.isInteger(raw.pitsPerPlayer) || raw.pitsPerPlayer < 3 || raw.pitsPerPlayer > 9) return false;
    if (!Number.isInteger(raw.seedsPerPit) || raw.seedsPerPit < 2 || raw.seedsPerPit > 10) return false;
    const expectedPits = raw.pitsPerPlayer * 2;
    if (!Array.isArray(raw.board) || raw.board.length !== expectedPits) return false;
    if (!Array.isArray(raw.blocked) || raw.blocked.length !== expectedPits) return false;
    if (!Array.isArray(raw.scores) || raw.scores.length !== 2) return false;
    if (!Number.isInteger(raw.activePlayer) || (raw.activePlayer !== 0 && raw.activePlayer !== 1)) return false;
    if (!Number.isInteger(raw.turnNumber) || raw.turnNumber < 1) return false;
    if (!Number.isInteger(raw.roundNumber) || raw.roundNumber < 1) return false;
    if (!isPlainObj(raw.rules)) return false;

    const totalExpected = expectedPits * raw.seedsPerPit;
    let sum = 0;
    for (let i = 0; i < raw.board.length; i++) {
      if (!Number.isInteger(raw.board[i]) || raw.board[i] < 0) return false;
      sum += raw.board[i];
    }
    for (let p = 0; p < 2; p++) {
      if (!Number.isInteger(raw.scores[p]) || raw.scores[p] < 0) return false;
      sum += raw.scores[p];
    }
    if (sum !== totalExpected) return false;
    return true;
  }

  function loadSettings() {
    const raw = safeGetJSON(SETTINGS_KEY, null);
    return sanitizeSettings(raw);
  }

  function saveSettings(settings) {
    return safeSetJSON(SETTINGS_KEY, sanitizeSettings(settings));
  }

  function loadGame() {
    const raw = safeGetJSON(SAVE_KEY, null);
    if (!validateSavedState(raw)) return null;
    if (raw.isGameOver) return null;
    return raw;
  }

  function saveGame(state) {
    if (!validateSavedState(state)) return { ok: false };
    return safeSetJSON(SAVE_KEY, state);
  }

  function clearGame() {
    return safeRemove(SAVE_KEY);
  }

  root.PallanguzhiStorage = {
    loadSettings,
    saveSettings,
    loadGame,
    saveGame,
    clearGame,
    validateSavedState
  };
})(window);
