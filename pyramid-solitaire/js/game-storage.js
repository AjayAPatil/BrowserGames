/* ============================================================================
   Pyramid Solitaire — Local Storage & Persistence Manager
   Reuses window.GPG.storage when available, with safe JSON validation and
   in-memory fallback so corrupted storage can never crash the game.
   ============================================================================ */
(function (root) {
  "use strict";

  const STORAGE_KEYS = {
    SETTINGS: "gpg_pyramid_solitaire_settings_v1",
    PROGRESS: "gpg_pyramid_solitaire_progress_v1",
    STATS: "gpg_pyramid_solitaire_stats_v1",
    ACTIVE_GAME: "gpg_pyramid_solitaire_active_v1"
  };

  const DEFAULT_SETTINGS = {
    cardBack: "graph-navy",
    cardFace: "classic",
    animationSpeed: "normal", // "fast" | "normal" | "off"
    sound: false,
    background: "graph-paper",
    showTimer: true,
    showHintPenalty: true,
    allowWastePair: false,
    stockRecycles: "2", // "0" | "1" | "2" | "3" | "unlimited"
    autoRemoveKings: true,
    confirmRestart: true
  };

  const DEFAULT_PROGRESS = {
    unlockedLevel: 1,
    completedLevels: {} // { "1": { stars: 3, bestScore: 1850, bestTime: 74, bestMoves: 28, clears: 1 } }
  };

  const DEFAULT_STATS = {
    gamesPlayed: 0,
    gamesCompleted: 0,
    gamesWon: 0,
    gamesLost: 0,
    bestScore: 0,
    endlessBestScore: 0,
    bestTimeSec: null,
    totalWinTimeSec: 0,
    cardsRemoved: 0,
    hintsUsed: 0,
    undosUsed: 0
  };

  const memFallback = new Map();

  function getRaw(key) {
    if (root.GPG && root.GPG.storage && root.GPG.storage.getItem) {
      return root.GPG.storage.getItem(key);
    }
    try {
      return root.localStorage ? root.localStorage.getItem(key) : (memFallback.get(key) || null);
    } catch (e) {
      return memFallback.get(key) || null;
    }
  }

  function setRaw(key, value) {
    if (root.GPG && root.GPG.storage && root.GPG.storage.setItem) {
      return root.GPG.storage.setItem(key, value);
    }
    try {
      if (root.localStorage) root.localStorage.setItem(key, value);
    } catch (e) {
      // Ignore quota/sandbox failures
    }
    memFallback.set(key, value);
    return { ok: true };
  }

  function removeRaw(key) {
    if (root.GPG && root.GPG.storage && root.GPG.storage.removeItem) {
      return root.GPG.storage.removeItem(key);
    }
    try {
      if (root.localStorage) root.localStorage.removeItem(key);
    } catch (e) {
      // Ignore
    }
    memFallback.delete(key);
    return true;
  }

  function safeParse(raw) {
    if (!raw || typeof raw !== "string") return null;
    try {
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function safeNonNegInt(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.floor(n);
  }

  function loadSettings() {
    const data = safeParse(getRaw(STORAGE_KEYS.SETTINGS));
    if (!data) return Object.assign({}, DEFAULT_SETTINGS);

    const validBacks = ["graph-navy", "crimson-lattice", "emerald-crest", "amber-pyramid"];
    const validFaces = ["classic", "bold"];
    const validSpeeds = ["fast", "normal", "off"];
    const validBgs = ["graph-paper", "classic-green", "light-wood", "dark-table"];
    const validRec = ["0", "1", "2", "3", "unlimited"];

    return {
      cardBack: validBacks.indexOf(data.cardBack) !== -1 ? data.cardBack : DEFAULT_SETTINGS.cardBack,
      cardFace: validFaces.indexOf(data.cardFace) !== -1 ? data.cardFace : DEFAULT_SETTINGS.cardFace,
      animationSpeed: validSpeeds.indexOf(data.animationSpeed) !== -1 ? data.animationSpeed : DEFAULT_SETTINGS.animationSpeed,
      sound: typeof data.sound === "boolean" ? data.sound : DEFAULT_SETTINGS.sound,
      background: validBgs.indexOf(data.background) !== -1 ? data.background : DEFAULT_SETTINGS.background,
      showTimer: typeof data.showTimer === "boolean" ? data.showTimer : DEFAULT_SETTINGS.showTimer,
      showHintPenalty: typeof data.showHintPenalty === "boolean" ? data.showHintPenalty : DEFAULT_SETTINGS.showHintPenalty,
      allowWastePair: typeof data.allowWastePair === "boolean" ? data.allowWastePair : DEFAULT_SETTINGS.allowWastePair,
      stockRecycles: validRec.indexOf(String(data.stockRecycles)) !== -1 ? String(data.stockRecycles) : DEFAULT_SETTINGS.stockRecycles,
      autoRemoveKings: typeof data.autoRemoveKings === "boolean" ? data.autoRemoveKings : DEFAULT_SETTINGS.autoRemoveKings,
      confirmRestart: typeof data.confirmRestart === "boolean" ? data.confirmRestart : DEFAULT_SETTINGS.confirmRestart
    };
  }

  function saveSettings(settings) {
    const merged = Object.assign({}, DEFAULT_SETTINGS, settings);
    setRaw(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
    return merged;
  }

  function loadProgress() {
    const data = safeParse(getRaw(STORAGE_KEYS.PROGRESS));
    if (!data) return { unlockedLevel: 1, completedLevels: {} };
    const unlocked = Math.min(50, Math.max(1, safeNonNegInt(data.unlockedLevel, 1)));
    const completed = {};
    if (data.completedLevels && typeof data.completedLevels === "object" && !Array.isArray(data.completedLevels)) {
      Object.keys(data.completedLevels).forEach((k) => {
        const id = Number(k);
        const rec = data.completedLevels[k];
        if (Number.isInteger(id) && id >= 1 && id <= 50 && rec && typeof rec === "object") {
          completed[String(id)] = {
            stars: Math.min(3, Math.max(1, safeNonNegInt(rec.stars, 1))),
            bestScore: safeNonNegInt(rec.bestScore, 0),
            bestTime: rec.bestTime === null ? null : safeNonNegInt(rec.bestTime, 0),
            bestMoves: safeNonNegInt(rec.bestMoves, 0),
            clears: Math.max(1, safeNonNegInt(rec.clears, 1))
          };
        }
      });
    }
    return { unlockedLevel: unlocked, completedLevels: completed };
  }

  function saveProgress(progress) {
    setRaw(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
    return progress;
  }

  function recordLevelCompletion(levelId, summary) {
    const progress = loadProgress();
    const key = String(levelId);
    const existing = progress.completedLevels[key];
    const stars = Math.min(3, Math.max(1, safeNonNegInt(summary.stars, 1)));
    const score = safeNonNegInt(summary.score, 0);
    const time = safeNonNegInt(summary.elapsedSec, 0);
    const moves = safeNonNegInt(summary.moves, 0);

    if (!existing) {
      progress.completedLevels[key] = {
        stars: stars,
        bestScore: score,
        bestTime: time,
        bestMoves: moves,
        clears: 1
      };
    } else {
      progress.completedLevels[key] = {
        stars: Math.max(existing.stars, stars),
        bestScore: Math.max(existing.bestScore, score),
        bestTime: existing.bestTime === null ? time : Math.min(existing.bestTime, time),
        bestMoves: existing.bestMoves > 0 ? Math.min(existing.bestMoves, moves) : moves,
        clears: existing.clears + 1
      };
    }

    if (levelId < 50 && levelId + 1 > progress.unlockedLevel) {
      progress.unlockedLevel = levelId + 1;
    }
    saveProgress(progress);
    return progress;
  }

  function loadStats() {
    const data = safeParse(getRaw(STORAGE_KEYS.STATS));
    if (!data) return Object.assign({}, DEFAULT_STATS);
    return {
      gamesPlayed: safeNonNegInt(data.gamesPlayed, 0),
      gamesCompleted: safeNonNegInt(data.gamesCompleted, 0),
      gamesWon: safeNonNegInt(data.gamesWon, 0),
      gamesLost: safeNonNegInt(data.gamesLost, 0),
      bestScore: safeNonNegInt(data.bestScore, 0),
      endlessBestScore: safeNonNegInt(data.endlessBestScore, 0),
      bestTimeSec: (typeof data.bestTimeSec === "number" && Number.isFinite(data.bestTimeSec) && data.bestTimeSec >= 0)
        ? Math.floor(data.bestTimeSec)
        : null,
      totalWinTimeSec: safeNonNegInt(data.totalWinTimeSec, 0),
      cardsRemoved: safeNonNegInt(data.cardsRemoved, 0),
      hintsUsed: safeNonNegInt(data.hintsUsed, 0),
      undosUsed: safeNonNegInt(data.undosUsed, 0)
    };
  }

  function saveStats(stats) {
    setRaw(STORAGE_KEYS.STATS, JSON.stringify(stats));
    return stats;
  }

  function recordGameStart() {
    const stats = loadStats();
    stats.gamesPlayed += 1;
    return saveStats(stats);
  }

  function recordGameResult(result) {
    const stats = loadStats();
    const won = Boolean(result.won);
    const score = safeNonNegInt(result.score, 0);
    const elapsedSec = safeNonNegInt(result.elapsedSec, 0);

    stats.gamesCompleted += 1;
    if (won) {
      stats.gamesWon += 1;
      stats.totalWinTimeSec += elapsedSec;
      if (stats.bestTimeSec === null || elapsedSec < stats.bestTimeSec) {
        stats.bestTimeSec = elapsedSec;
      }
    } else if (result.mode !== "relaxed") {
      stats.gamesLost += 1;
    }

    if (score > stats.bestScore) stats.bestScore = score;
    if (result.mode === "endless" && score > stats.endlessBestScore) {
      stats.endlessBestScore = score;
    }
    stats.cardsRemoved += safeNonNegInt(result.cardsRemoved, 0);
    stats.hintsUsed += safeNonNegInt(result.hintsUsed, 0);
    stats.undosUsed += safeNonNegInt(result.undosUsed, 0);

    return saveStats(stats);
  }

  function resetStats() {
    saveStats(Object.assign({}, DEFAULT_STATS));
    return Object.assign({}, DEFAULT_STATS);
  }

  function resetProgress() {
    const fresh = { unlockedLevel: 1, completedLevels: {} };
    saveProgress(fresh);
    return fresh;
  }

  function saveActiveGame(snapshot) {
    if (!snapshot) {
      removeRaw(STORAGE_KEYS.ACTIVE_GAME);
      return;
    }
    // Convert Infinity to "unlimited" for JSON serialization
    const serialized = Object.assign({}, snapshot, {
      hintLimit: snapshot.hintLimit === Infinity ? "unlimited" : snapshot.hintLimit,
      undoLimit: snapshot.undoLimit === Infinity ? "unlimited" : snapshot.undoLimit,
      rules: Object.assign({}, snapshot.rules, {
        maxRecycles: snapshot.rules && snapshot.rules.maxRecycles === Infinity
          ? "unlimited"
          : (snapshot.rules ? snapshot.rules.maxRecycles : 2)
      })
    });
    setRaw(STORAGE_KEYS.ACTIVE_GAME, JSON.stringify(serialized));
  }

  function loadActiveGame() {
    const data = safeParse(getRaw(STORAGE_KEYS.ACTIVE_GAME));
    if (!data || !Array.isArray(data.pyramid)) return null;
    if (data.hintLimit === "unlimited") data.hintLimit = Infinity;
    if (data.undoLimit === "unlimited") data.undoLimit = Infinity;
    if (data.rules && data.rules.maxRecycles === "unlimited") {
      data.rules.maxRecycles = Infinity;
    }
    return data;
  }

  function clearActiveGame() {
    removeRaw(STORAGE_KEYS.ACTIVE_GAME);
  }

  function parseRecycleSetting(val) {
    if (val === "unlimited" || val === Infinity) return Infinity;
    const n = Number(val);
    return (Number.isFinite(n) && n >= 0) ? Math.floor(n) : 2;
  }

  const api = {
    STORAGE_KEYS: STORAGE_KEYS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_PROGRESS: DEFAULT_PROGRESS,
    DEFAULT_STATS: DEFAULT_STATS,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    recordLevelCompletion: recordLevelCompletion,
    loadStats: loadStats,
    saveStats: saveStats,
    recordGameStart: recordGameStart,
    recordGameResult: recordGameResult,
    resetStats: resetStats,
    resetProgress: resetProgress,
    saveActiveGame: saveActiveGame,
    loadActiveGame: loadActiveGame,
    clearActiveGame: clearActiveGame,
    parseRecycleSetting: parseRecycleSetting
  };

  root.PyramidStorage = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
