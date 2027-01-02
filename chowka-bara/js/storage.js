/* ============================================================================
   चौका बारा (Chowka Bara) — Save/Load Manager (v1 -> v2 Migration) & Per-Player Stats
   Reuses window.GPG.storage with strict board-variant and rule validation.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.ChowkaBaraConfig;
  const Rules = root.ChowkaBaraRules;
  const Movement = root.ChowkaBaraMovement;
  const BoardData = root.ChowkaBaraBoardData;
  const Cowrie = root.ChowkaBaraCowrie;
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
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(value));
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
      totalDurationMs: 0,
      byPlayer: {}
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
        passTheDevice: def.passTheDevice,
        privacyCover: def.privacyCover,
        lastBoardVariant: def.lastBoardVariant,
        lastMode: def.lastMode,
        lastPlayerCount: def.lastPlayerCount,
        aiDifficulty: def.aiDifficulty,
        rulesProfile: def.rulesProfile,
        customRules: Rules.sanitizeRules(Object.assign({}, def.customRules, { profile: "custom" })),
        playerNames: Object.assign({}, def.playerNames),
        playerColors: Object.assign({}, def.playerColors)
      };
    }

    const customInput = Object.assign({}, raw.customRules || {}, { profile: "custom" });
    const playerNames = {};
    const playerColors = {};
    for (let s = 0; s < 4; s++) {
      playerNames[s] = raw.playerNames && typeof raw.playerNames[s] === "string"
        ? Movement.sanitizePlayerName(raw.playerNames[s])
        : "";
      const c = raw.playerColors && raw.playerColors[s];
      playerColors[s] = Config.COLOR_PALETTE[c] ? c : Config.PLAYERS[s].colorKey;
    }

    return {
      language: Config.LANGUAGES.includes(raw.language) ? raw.language : def.language,
      soundEnabled: typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : def.soundEnabled,
      animationsEnabled: typeof raw.animationsEnabled === "boolean" ? raw.animationsEnabled : def.animationsEnabled,
      showPathArrows: typeof raw.showPathArrows === "boolean" ? raw.showPathArrows : def.showPathArrows,
      passTheDevice: typeof raw.passTheDevice === "boolean" ? raw.passTheDevice : def.passTheDevice,
      privacyCover: typeof raw.privacyCover === "boolean" ? raw.privacyCover : def.privacyCover,
      lastBoardVariant: BoardData.isValidVariant(raw.lastBoardVariant) ? raw.lastBoardVariant : def.lastBoardVariant,
      lastMode: Config.GAME_MODES[raw.lastMode] ? raw.lastMode : def.lastMode,
      lastPlayerCount: [2, 3, 4].includes(Number(raw.lastPlayerCount)) ? Number(raw.lastPlayerCount) : def.lastPlayerCount,
      aiDifficulty: Config.AI_DIFFICULTIES.includes(raw.aiDifficulty) ? raw.aiDifficulty : def.aiDifficulty,
      rulesProfile: Config.RULE_PROFILES.includes(raw.rulesProfile) ? raw.rulesProfile : def.rulesProfile,
      customRules: Rules.sanitizeRules(customInput),
      playerNames,
      playerColors
    };
  }

  function saveSettings(settings) {
    return writeJSON(KEYS.settings, settings);
  }

  function loadStats() {
    const raw = readJSON(KEYS.stats);
    if (!raw) return defaultStats();
    const byPlayer = {};
    if (raw.byPlayer && typeof raw.byPlayer === "object" && !Array.isArray(raw.byPlayer)) {
      Object.keys(raw.byPlayer).slice(0, 32).forEach((nameKey) => {
        const entry = raw.byPlayer[nameKey];
        if (!entry || typeof entry !== "object") return;
        byPlayer[nameKey] = {
          gamesPlayed: safeNonNegInt(entry.gamesPlayed),
          gamesWon: safeNonNegInt(entry.gamesWon),
          captures: safeNonNegInt(entry.captures),
          completedTokens: safeNonNegInt(entry.completedTokens),
          throws: safeNonNegInt(entry.throws),
          totalDurationMs: safeNonNegInt(entry.totalDurationMs)
        };
      });
    }
    return {
      gamesPlayed: safeNonNegInt(raw.gamesPlayed),
      gamesWon: safeNonNegInt(raw.gamesWon),
      totalCaptures: safeNonNegInt(raw.totalCaptures),
      totalThrows: safeNonNegInt(raw.totalThrows),
      completedTokens: safeNonNegInt(raw.completedTokens),
      totalDurationMs: safeNonNegInt(raw.totalDurationMs),
      byPlayer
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

  function recordGameCompleted(state, durationMs, nameResolver) {
    const stats = loadStats();
    const boardCfg = BoardData.getBoardConfig(state.boardVariant || "5x5");
    stats.gamesPlayed++;

    const winner = state.players.find((p) => p.seatId === state.winnerSeatId);
    const hasHuman = state.players.some((p) => p.type === "human");
    if (winner && (hasHuman ? winner.type === "human" : winner.seatId === state.players[0].seatId)) {
      stats.gamesWon++;
    }

    stats.totalCaptures += safeNonNegInt(state.totalCaptures);
    stats.totalThrows += safeNonNegInt(state.totalThrows);
    const totalHome = state.players.reduce(
      (sum, p) => sum + p.tokens.filter((pos) => pos === boardCfg.homeIndex).length,
      0
    );
    stats.completedTokens += totalHome;
    stats.totalDurationMs += safeNonNegInt(durationMs);

    // Record independent per-player local stats for human players
    state.players.forEach((p) => {
      if (p.type !== "human") return;
      const label = (p.name && p.name.trim()) || (typeof nameResolver === "function" ? nameResolver(p) : p.colorKey);
      const key = String(label).slice(0, 24);
      if (!stats.byPlayer[key]) {
        stats.byPlayer[key] = {
          gamesPlayed: 0,
          gamesWon: 0,
          captures: 0,
          completedTokens: 0,
          throws: 0,
          totalDurationMs: 0
        };
      }
      const rec = stats.byPlayer[key];
      rec.gamesPlayed++;
      if (p.seatId === state.winnerSeatId) rec.gamesWon++;
      rec.captures += safeNonNegInt(p.captures);
      rec.completedTokens += p.tokens.filter((pos) => pos === boardCfg.homeIndex).length;
      rec.throws += safeNonNegInt(p.throws);
      rec.totalDurationMs += safeNonNegInt(durationMs);
    });

    saveStats(stats);
    return stats;
  }

  // Migrates v1 (5×5 only) and validates v2 (5×5 / 7×7) saved game states safely
  function sanitizeSavedState(candidate) {
    if (!candidate || typeof candidate !== "object") return null;
    const savedVer = Number(candidate.version);
    if (savedVer !== 1 && savedVer !== Config.SAVE_VERSION) return null;
    if (!Array.isArray(candidate.players) || candidate.players.length < 2 || candidate.players.length > 4) {
      return null;
    }

    // Strict guard: v1 saves ALWAYS migrate to 5×5; never load a 5×5 save as 7×7
    const boardVariant = savedVer === 1
      ? "5x5"
      : (BoardData.isValidVariant(candidate.boardVariant) ? candidate.boardVariant : "5x5");
    const boardCfg = BoardData.getBoardConfig(boardVariant);
    const boardVersion = safeNonNegInt(candidate.boardVersion || boardCfg.version) || boardCfg.version;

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
        if (!Number.isInteger(pos) || pos < BoardData.YARD_INDEX || pos > boardCfg.homeIndex) {
          return null;
        }
        tokens.push(pos);
      }
      const colorKey = Config.COLOR_PALETTE[p.colorKey] ? p.colorKey : Config.PLAYERS[seatId].colorKey;
      players.push({
        seatId,
        colorKey,
        name: typeof p.name === "string" ? Movement.sanitizePlayerName(p.name) : "",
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
    if (
      candidate.pendingRoll &&
      Array.isArray(candidate.pendingRoll.shells) &&
      (candidate.pendingRoll.shells.length === 4 || candidate.pendingRoll.shells.length === 5)
    ) {
      try {
        pendingRoll = Cowrie.evaluateShells(candidate.pendingRoll.shells, rules);
      } catch (err) {
        pendingRoll = null;
      }
    }

    const winnerSeatId =
      Number.isInteger(candidate.winnerSeatId) && seenSeats.has(candidate.winnerSeatId)
        ? candidate.winnerSeatId
        : null;

    const sanitized = {
      version: Config.SAVE_VERSION,
      boardVariant,
      boardVersion,
      mode: modeId,
      playerCount: players.length,
      aiDifficulty,
      passTheDevice: Boolean(candidate.passTheDevice),
      privacyCover: candidate.privacyCover !== undefined ? Boolean(candidate.privacyCover) : true,
      rules,
      players,
      currentTurnIndex: turnIdx,
      turnNumber: Math.max(1, safeNonNegInt(candidate.turnNumber || 1)),
      phase: winnerSeatId !== null ? "GAME_OVER" : (pendingRoll ? "AWAITING_MOVE" : "READY_TO_THROW"),
      pendingRoll,
      extraThrowsRemaining: Math.min(8, safeNonNegInt(candidate.extraThrowsRemaining)),
      consecutiveExtraThrows: Math.min(10, safeNonNegInt(candidate.consecutiveExtraThrows)),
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
        version: Config.SAVE_VERSION,
        boardVariant: state.boardVariant || "5x5",
        boardVersion: state.boardVersion || 1,
        mode: state.mode,
        playerCount: state.playerCount,
        aiDifficulty: state.aiDifficulty,
        passTheDevice: Boolean(state.passTheDevice),
        privacyCover: Boolean(state.privacyCover),
        rules: state.rules,
        players: state.players,
        currentTurnIndex: state.currentTurnIndex,
        turnNumber: state.turnNumber,
        phase: state.phase,
        pendingRoll: state.pendingRoll,
        extraThrowsRemaining: state.extraThrowsRemaining,
        consecutiveExtraThrows: state.consecutiveExtraThrows || 0,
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
