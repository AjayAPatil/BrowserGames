/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — LocalStorage Save/Resume & Preferences
   Reuses window.GPG.storage when available with safe validation & fallback.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.GaayichaKhelConfig;
  const Logic = root.GaayichaKhelLogic;
  const KEYS = Config.STORAGE_KEYS;
  const mem = new Map();

  function getSharedStorage() {
    return root.GPG && root.GPG.storage ? root.GPG.storage : null;
  }

  function readRawJSON(key) {
    const s = getSharedStorage();
    if (s) {
      return s.getJSON(key, null, {
        validate: (v) => v !== null && typeof v === "object"
      });
    }
    try {
      const raw = root.localStorage ? root.localStorage.getItem(key) : null;
      if (!raw) return mem.has(key) ? mem.get(key) : null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (err) {
      return mem.has(key) ? mem.get(key) : null;
    }
  }

  function writeJSON(key, value) {
    mem.set(key, value);
    const s = getSharedStorage();
    if (s) return s.setJSON(key, value);
    try {
      if (root.localStorage) {
        root.localStorage.setItem(key, JSON.stringify(value));
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  function removeKey(key) {
    mem.delete(key);
    const s = getSharedStorage();
    if (s) return s.removeItem(key);
    try {
      if (root.localStorage) root.localStorage.removeItem(key);
    } catch (err) {
      // Ignore storage removal errors
    }
    return true;
  }

  function loadSettings() {
    const def = Config.DEFAULT_SETTINGS;
    const raw = readRawJSON(KEYS.settings);
    if (!raw || Array.isArray(raw)) {
      return {
        soundEnabled: def.soundEnabled,
        reduceAnimations: def.reduceAnimations,
        animSpeed: def.animSpeed,
        showSequenceArrows: def.showSequenceArrows,
        aiDifficulty: def.aiDifficulty,
        lastPlayerCount: def.lastPlayerCount,
        lastMode: def.lastMode,
        lastPlayerNames: def.lastPlayerNames.slice(),
        lastPlayerTypes: def.lastPlayerTypes.slice()
      };
    }

    const rawNames = Array.isArray(raw.lastPlayerNames) ? raw.lastPlayerNames : [];
    const lastPlayerNames = [];
    for (let i = 0; i < Config.MAX_PLAYERS; i++) {
      lastPlayerNames.push(Logic.sanitizeName(rawNames[i], i));
    }

    const rawTypes = Array.isArray(raw.lastPlayerTypes) ? raw.lastPlayerTypes : [];
    const lastPlayerTypes = [];
    for (let i = 0; i < Config.MAX_PLAYERS; i++) {
      lastPlayerTypes.push(Logic.sanitizePlayerType(rawTypes[i]));
    }

    const validSpeeds = Config.ANIM_SPEEDS ? Object.keys(Config.ANIM_SPEEDS) : ["slow", "normal", "fast"];
    return {
      soundEnabled: typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : def.soundEnabled,
      reduceAnimations: typeof raw.reduceAnimations === "boolean" ? raw.reduceAnimations : def.reduceAnimations,
      animSpeed: validSpeeds.includes(raw.animSpeed) ? raw.animSpeed : def.animSpeed,
      showSequenceArrows: typeof raw.showSequenceArrows === "boolean" ? raw.showSequenceArrows : def.showSequenceArrows,
      aiDifficulty: raw.aiDifficulty === "easy" ? "easy" : "smart",
      lastPlayerCount: Logic.clampPlayerCount(raw.lastPlayerCount || def.lastPlayerCount),
      lastMode: Logic.sanitizeMode(raw.lastMode),
      lastPlayerNames,
      lastPlayerTypes
    };
  }

  function saveSettings(settings) {
    return writeJSON(KEYS.settings, settings);
  }

  function saveGame(state) {
    if (!state) return { ok: false };
    const payload = {
      version: 1,
      savedAt: Date.now(),
      state: {
        playerCount: state.playerCount,
        boxesPerPlayer: state.boxesPerPlayer,
        initialPiecesPerBox: state.initialPiecesPerBox,
        totalStartingPieces: state.totalStartingPieces,
        mode: state.mode,
        board: state.board.slice(),
        scores: state.scores.slice(),
        eliminated: Array.isArray(state.eliminated)
          ? state.eliminated.map(Boolean)
          : new Array(state.playerCount).fill(false),
        playerNames: state.playerNames.slice(),
        playerTypes: Array.isArray(state.playerTypes)
          ? state.playerTypes.slice()
          : new Array(state.playerCount).fill("human"),
        activePlayer: state.activePlayer,
        turnNumber: state.turnNumber,
        isGameOver: state.isGameOver,
        lastMove: state.lastMove,
        sweepResult: state.sweepResult || null,
        stats: state.stats
      }
    };
    return writeJSON(KEYS.save, payload);
  }

  function loadGame() {
    const raw = readRawJSON(KEYS.save);
    if (!raw) return null;
    const candidate = raw.state && typeof raw.state === "object" ? raw.state : raw;
    const sanitized = Logic.sanitizeSavedState(candidate);
    if (!sanitized) return null;
    return {
      state: sanitized,
      savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : Date.now()
    };
  }

  function hasSavedGame() {
    const loaded = loadGame();
    return Boolean(loaded && !loaded.state.isGameOver);
  }

  function clearSavedGame() {
    return removeKey(KEYS.save);
  }

  root.GaayichaKhelStorage = {
    loadSettings,
    saveSettings,
    saveGame,
    loadGame,
    hasSavedGame,
    clearSavedGame
  };
})(window);
