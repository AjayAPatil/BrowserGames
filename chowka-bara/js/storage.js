/* ============================================================================
   चौका बारा (Chowka Bara) — Save/Load Manager, Settings & Statistics
   Reuses window.GPG.storage with strict validation and corruption safety.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.ChowkaBaraConfig;
  const Rules = root.ChowkaBaraRules;
  const Movement = root.ChowkaBaraMovement;
  const BoardData = root.ChowkaBaraBoardData;
  const KEYS = Config.STORAGE_KEYS;
  const mem = new Map();

  function getSharedStorage() {
    return root.GPG && root.GPG.storage ? root.GPG.storage : null;
  }

  function readJSON(key) {
    const s = getSharedStorage();
    if (s) {
      return s.getJSON(key, null, {
        validate: (v) => v !== null && typeof v === "object" && !Array.isArray(v)
      });
    }
    try {
      const raw = root.localStorage ? root.localStorage.getItem(key) : null;
      if (!raw) return mem.has(key) ? mem.get(key) : null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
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
      // Ignore storage errors
    }
    return true;
  }

  function defaultStats() {
    return {
      gamesPlayed: 0,
      gamesWon: 0,
      totalCaptures: 0,
      totalThrows: 0,
      completedTokens: 0,
      totalDurationMs: 0
    };
  }

  function safeNonNegInt(val) {
    const n = Math.floor(Number(val));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function loadSettings() {
    const def = Config.DEFAULT_SETTINGS;
    const raw = readJSON(KEYS.settings);
    if (!raw) {
      return {
        language: def.language,
        soundEnabled: def.soundEnabled,
        animationsEnabled: def.animationsEnabled,
        showPathArrows: def.showPathArrows,
        lastMode: def.lastMode,
        lastPlayerCount: def.lastPlayerCount,
        aiDifficulty: def.aiDifficulty,
        rulesProfile: def.rulesProfile,
        customRules: Object.assign({}, def.customRules)
      };
    }

    const customInput = Object.assign({}, raw.customRules || {}, { profile: "custom" });
    return {
      language: Config.LANGUAGES.includes(raw.language) ? raw.language : def.language,
      soundEnabled: typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : def.soundEnabled,
      animationsEnabled: typeof raw.animationsEnabled === "boolean" ? raw.animationsEnabled : def.animationsEnabled,
      showPathArrows: typeof raw.showPathArrows === "boolean" ? raw.showPathArrows : def.showPathArrows,
      lastMode: Config.GAME_MODES[raw.lastMode] ? raw.lastMode : def.lastMode,
      lastPlayerCount: [2, 3, 4].includes(Number(raw.lastPlayerCount)) ? Number(raw.lastPlayerCount) : def.lastPlayerCount,
      aiDifficulty: Config.AI_DIFFICULTIES.includes(raw.aiDifficulty) ? raw.aiDifficulty : def.aiDifficulty,
      rulesProfile: raw.rulesProfile === "custom" ? "custom" : "classic",
      customRules: Rules.sanitizeRules(customInput)
    };
  }

  function saveSettings(settings) {
    return writeJSON(KEYS.settings, settings);
  }

  function loadStats() {
    const raw = readJSON(KEYS.stats);
    if (!raw) return defaultStats();
    return {
      gamesPlayed: safeNonNegInt(raw.gamesPlayed),
      gamesWon: safeNonNegInt(raw.gamesWon),
      totalCaptures: safeNonNegInt(raw.totalCaptures),
      totalThrows: safeNonNegInt(raw.totalThrows),
      completedTokens: safeNonNegInt(raw.completedTokens),
      totalDurationMs: safeNonNegInt(raw.totalDurationMs)
    };
  }

  function saveStats(stats) {
    return writeJSON(KEYS.stats, stats);
  }

  function resetStats() {
    const fresh = defaultStats();
    saveStats(fresh);
    return fresh;
  }

  function recordGameCompleted(state, durationMs) {
    const stats = loadStats();
    stats.gamesPlayed++;

    // Count human winner toward gamesWon (if game has any human player, or Player 0 in CvC)
    const winner = state.players.find((p) => p.seatId === state.winnerSeatId);
    const hasHuman = state.players.some((p) => p.type === "human");
    if (winner && (hasHuman ? winner.type === "human" : winner.seatId === state.players[0].seatId)) {
      stats.gamesWon++;
    }

    stats.totalCaptures += safeNonNegInt(state.totalCaptures);
    stats.totalThrows += safeNonNegInt(state.totalThrows);
    const homeCount = state.players.reduce(
      (sum, p) => sum + p.tokens.filter((pos) => pos === BoardData.HOME_INDEX).length,
      0
    );
    stats.completedTokens += homeCount;
    stats.totalDurationMs += safeNonNegInt(durationMs);

    saveStats(stats);
    return stats;
  }

  function sanitizeSavedState(candidate) {
    if (!candidate || typeof candidate !== "object") return null;
    if (candidate.version !== Config.SAVE_VERSION) return null;
    if (!Array.isArray(candidate.players) || candidate.players.length < 2 || candidate.players.length > 4) {
      return null;
    }

    const modeId = Config.GAME_MODES[candidate.mode] ? candidate.mode : "pvc";
    const rules = Rules.sanitizeRules(candidate.rules);
    const aiDifficulty = Config.AI_DIFFICULTIES.includes(candidate.aiDifficulty)
      ? candidate.aiDifficulty
      : "medium";

    const seenSeats = new Set();
    const players = [];
    for (let i = 0; i < candidate.players.length; i++) {
      const p = candidate.players[i];
      if (!p || typeof p !== "object") return null;
      const seatId = Number(p.seatId);
      if (!Number.isInteger(seatId) || seatId < 0 || seatId > 3 || seenSeats.has(seatId)) return null;
      seenSeats.add(seatId);
      if (!Array.isArray(p.tokens) || p.tokens.length !== Config.TOKENS_PER_PLAYER) return null;
      const tokens = [];
      for (let t = 0; t < p.tokens.length; t++) {
        const pos = Number(p.tokens[t]);
        if (!Number.isInteger(pos) || pos < BoardData.YARD_INDEX || pos > BoardData.HOME_INDEX) {
          return null;
        }
        tokens.push(pos);
      }
      players.push({
        seatId,
        colorKey: Config.PLAYERS[seatId].colorKey,
        type: p.type === "cpu" ? "cpu" : "human",
        tokens,
        captures: safeNonNegInt(p.captures),
        hasCaptured: Boolean(p.hasCaptured),
        throws: safeNonNegInt(p.throws),
        finishedRank: safeNonNegInt(p.finishedRank)
      });
    }

    const turnIdx = Number(candidate.currentTurnIndex);
    if (!Number.isInteger(turnIdx) || turnIdx < 0 || turnIdx >= players.length) return null;

    let pendingRoll = null;
    if (candidate.pendingRoll && Array.isArray(candidate.pendingRoll.shells) && candidate.pendingRoll.shells.length === 4) {
      try {
        pendingRoll = root.ChowkaBaraCowrie.evaluateShells(candidate.pendingRoll.shells, rules);
      } catch (err) {
        pendingRoll = null;
      }
    }

    const winnerSeatId =
      Number.isInteger(candidate.winnerSeatId) && seenSeats.has(candidate.winnerSeatId)
        ? candidate.winnerSeatId
        : null;

    const phase =
      winnerSeatId !== null
        ? "GAME_OVER"
        : (pendingRoll ? "AWAITING_MOVE" : "READY_TO_THROW");

    const sanitized = {
      version: Config.SAVE_VERSION,
      mode: modeId,
      playerCount: players.length,
      aiDifficulty,
      rules,
      players,
      currentTurnIndex: turnIdx,
      turnNumber: Math.max(1, safeNonNegInt(candidate.turnNumber || 1)),
      phase,
      pendingRoll,
      extraThrowsRemaining: Math.min(5, safeNonNegInt(candidate.extraThrowsRemaining)),
      winnerSeatId,
      startedAt: Number.isFinite(Number(candidate.startedAt)) ? Number(candidate.startedAt) : Date.now(),
      elapsedMs: safeNonNegInt(candidate.elapsedMs),
      totalThrows: safeNonNegInt(candidate.totalThrows),
      totalCaptures: safeNonNegInt(candidate.totalCaptures),
      lastEvent: null
    };

    return Movement.validateState(sanitized) ? sanitized : null;
  }

  function saveGame(state) {
    if (!state || !Movement.validateState(state)) return { ok: false };
    const payload = {
      version: Config.SAVE_VERSION,
      savedAt: Date.now(),
      state: {
        version: state.version,
        mode: state.mode,
        playerCount: state.playerCount,
        aiDifficulty: state.aiDifficulty,
        rules: state.rules,
        players: state.players,
        currentTurnIndex: state.currentTurnIndex,
        turnNumber: state.turnNumber,
        phase: state.phase,
        pendingRoll: state.pendingRoll,
        extraThrowsRemaining: state.extraThrowsRemaining,
        winnerSeatId: state.winnerSeatId,
        startedAt: state.startedAt,
        elapsedMs: state.elapsedMs,
        totalThrows: state.totalThrows,
        totalCaptures: state.totalCaptures
      }
    };
    return writeJSON(KEYS.save, payload);
  }

  function loadGame() {
    const raw = readJSON(KEYS.save);
    if (!raw) return null;
    const candidate = raw.state && typeof raw.state === "object" ? raw.state : raw;
    const sanitized = sanitizeSavedState(candidate);
    if (!sanitized) return null;
    return {
      state: sanitized,
      savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : Date.now()
    };
  }

  function hasUnfinishedGame() {
    const loaded = loadGame();
    return Boolean(loaded && loaded.state.winnerSeatId === null);
  }

  function clearSavedGame() {
    return removeKey(KEYS.save);
  }

  root.ChowkaBaraStorage = {
    loadSettings,
    saveSettings,
    loadStats,
    saveStats,
    resetStats,
    recordGameCompleted,
    saveGame,
    loadGame,
    hasUnfinishedGame,
    clearSavedGame,
    sanitizeSavedState
  };
})(window);
