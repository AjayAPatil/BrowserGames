/* ============================================================================
   Mendikot — Safe Local Storage Persistence
   Uses window.GPG.storage when available, with validation & memory fallback.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.MendikotConfig;
  const KEYS = Config.STORAGE_KEYS;
  const MAX_HISTORY = 30;
  const mem = new Map();

  function getStorage() {
    if (root.GPG && root.GPG.storage) return root.GPG.storage;
    return null;
  }

  function readJSON(key, fallback) {
    const s = getStorage();
    if (s) {
      return s.getJSON(key, fallback, {
        validate: (v) => v !== null && typeof v === "object"
      });
    }
    try {
      const raw = root.localStorage ? root.localStorage.getItem(key) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (err) {
      // Fall through to memory fallback
    }
    return mem.has(key) ? mem.get(key) : fallback;
  }

  function writeJSON(key, val) {
    mem.set(key, val);
    const s = getStorage();
    if (s) return s.setJSON(key, val);
    try {
      if (root.localStorage) {
        root.localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (err) {
      // Ignore quota / blocked storage
    }
    return { ok: true };
  }

  function defaultStats() {
    return {
      played: 0,
      winsA: 0,
      winsB: 0,
      draws: 0,
      mendikotsA: 0,
      mendikotsB: 0,
      blackCoatsA: 0,
      blackCoatsB: 0,
      totalTensA: 0,
      totalTensB: 0,
      totalTricksA: 0,
      totalTricksB: 0,
      currentStreakA: 0,
      bestStreakA: 0
    };
  }

  function sanitizeSettings(raw) {
    const def = Config.DEFAULT_SETTINGS;
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const validModes = ["ai", "local", "practice"];
    const validDiffs = ["easy", "medium", "hard"];
    const validPairs = ["opponents", "partners"];
    const validSorts = ["suit-desc", "suit-asc", "rank-desc", "rank-asc"];
    const validSpeeds = Object.keys(Config.SPEED_PRESETS);
    const validFixedSuits = ["random"].concat(Config.SUITS);

    const names = Array.isArray(obj.playerNames) ? obj.playerNames : [];
    const safeNames = [0, 1, 2, 3].map((i) => {
      const n = typeof names[i] === "string" ? names[i].trim() : "";
      return n ? n.slice(0, 18) : def.playerNames[i];
    });

    return {
      mode: validModes.includes(obj.mode) ? obj.mode : def.mode,
      difficulty: validDiffs.includes(obj.difficulty) ? obj.difficulty : def.difficulty,
      localHumanCount: [2, 3, 4].includes(Number(obj.localHumanCount))
        ? Number(obj.localHumanCount)
        : def.localHumanCount,
      localPairMode: validPairs.includes(obj.localPairMode) ? obj.localPairMode : def.localPairMode,
      rulesetId: Config.RULESETS[obj.rulesetId] ? obj.rulesetId : def.rulesetId,
      winModeId: Config.WIN_MODES[obj.winModeId] ? obj.winModeId : def.winModeId,
      endOnFourTens: typeof obj.endOnFourTens === "boolean" ? obj.endOnFourTens : def.endOnFourTens,
      fixedTrumpSuit: validFixedSuits.includes(obj.fixedTrumpSuit) ? obj.fixedTrumpSuit : def.fixedTrumpSuit,
      playerNames: safeNames,
      sortOrder: validSorts.includes(obj.sortOrder) ? obj.sortOrder : def.sortOrder,
      soundEnabled: typeof obj.soundEnabled === "boolean" ? obj.soundEnabled : def.soundEnabled,
      musicEnabled: typeof obj.musicEnabled === "boolean" ? obj.musicEnabled : def.musicEnabled,
      animationsEnabled: typeof obj.animationsEnabled === "boolean" ? obj.animationsEnabled : def.animationsEnabled,
      animSpeed: validSpeeds.includes(obj.animSpeed) ? obj.animSpeed : def.animSpeed,
      showHints: typeof obj.showHints === "boolean" ? obj.showHints : def.showHints,
      showValidMoves: typeof obj.showValidMoves === "boolean" ? obj.showValidMoves : def.showValidMoves
    };
  }

  function sanitizeStats(raw) {
    const base = defaultStats();
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    for (const k of Object.keys(base)) {
      const n = Number(obj[k]);
      base[k] = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    }
    return base;
  }

  function loadSettings() {
    return sanitizeSettings(readJSON(KEYS.settings, Config.DEFAULT_SETTINGS));
  }

  function saveSettings(settings) {
    const clean = sanitizeSettings(settings);
    writeJSON(KEYS.settings, clean);
    return clean;
  }

  function loadStats() {
    return sanitizeStats(readJSON(KEYS.stats, defaultStats()));
  }

  function saveStats(stats) {
    const clean = sanitizeStats(stats);
    writeJSON(KEYS.stats, clean);
    return clean;
  }

  function loadHistory() {
    const raw = readJSON(KEYS.history, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => item && typeof item === "object").slice(0, MAX_HISTORY);
  }

  function recordRoundResult(outcome, state) {
    // Practice mode does not record competitive scores
    if (state.mode === "practice") {
      return { stats: loadStats(), history: loadHistory(), recorded: false };
    }
    const stats = loadStats();
    stats.played += 1;
    stats.totalTensA += outcome.tensA;
    stats.totalTensB += outcome.tensB;
    stats.totalTricksA += outcome.tricksA;
    stats.totalTricksB += outcome.tricksB;

    if (outcome.winner === "A") {
      stats.winsA += 1;
      stats.currentStreakA += 1;
      if (stats.currentStreakA > stats.bestStreakA) stats.bestStreakA = stats.currentStreakA;
      if (outcome.resultType === "mendikot" || outcome.resultType === "black-coat") stats.mendikotsA += 1;
      if (outcome.resultType === "black-coat") stats.blackCoatsA += 1;
    } else if (outcome.winner === "B") {
      stats.winsB += 1;
      stats.currentStreakA = 0;
      if (outcome.resultType === "mendikot" || outcome.resultType === "black-coat") stats.mendikotsB += 1;
      if (outcome.resultType === "black-coat") stats.blackCoatsB += 1;
    } else {
      stats.draws += 1;
    }
    saveStats(stats);

    const history = loadHistory();
    history.unshift({
      ts: Date.now(),
      mode: state.mode,
      difficulty: state.mode === "local" ? "local" : state.difficulty,
      ruleset: state.ruleset.shortName,
      winner: outcome.winner,
      resultType: outcome.resultType,
      tensA: outcome.tensA,
      tensB: outcome.tensB,
      tricksA: outcome.tricksA,
      tricksB: outcome.tricksB,
      trump: state.trumpRevealed ? state.trumpSuit : null
    });
    const trimmed = history.slice(0, MAX_HISTORY);
    writeJSON(KEYS.history, trimmed);

    return { stats, history: trimmed, recorded: true };
  }

  function clearStats() {
    const fresh = defaultStats();
    saveStats(fresh);
    writeJSON(KEYS.history, []);
    return { stats: fresh, history: [] };
  }

  root.MendikotStorage = Object.freeze({
    defaultStats,
    loadSettings,
    saveSettings,
    loadStats,
    saveStats,
    loadHistory,
    recordRoundResult,
    clearStats
  });
})(window);
