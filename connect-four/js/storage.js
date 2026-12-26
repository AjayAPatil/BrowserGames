/* ============================================================================
   Connect Four — Safe LocalStorage Manager
   Uses shared window.GPG.storage with strict sanitization, corruption safety,
   and non-destructive campaign progression.
   Exposed on window.ConnectFourStorage.
   ============================================================================ */
(function (root) {
  "use strict";

  const STORAGE_KEY = "gpg_connect_four_v1";
  const TOTAL_LEVELS = 100;
  const SCHEMA_VERSION = 1;

  function createDefaults() {
    return {
      version: SCHEMA_VERSION,
      campaign: {
        unlockedLevel: 1,
        completedLevels: {}, // { "1": true, "2": true, ... }
        bestMoves: {}        // { "1": 7, ... } fewest moves used to win
      },
      stats: {
        winsVsAi: 0,
        lossesVsAi: 0,
        drawsVsAi: 0,
        twoPlayerGames: 0
      },
      settings: {
        soundEnabled: true,
        animationsEnabled: true,
        showLastMove: true,
        lastDifficulty: "normal"
      }
    };
  }

  function safeInt(val, fallback, min, max) {
    if (root.GPG && root.GPG.storage && root.GPG.storage.safeInt) {
      return root.GPG.storage.safeInt(val, fallback, min, max);
    }
    const n = Math.floor(Number(val));
    if (!Number.isFinite(n)) return fallback;
    let out = n;
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function sanitizeData(raw) {
    const def = createDefaults();
    if (!isPlainObject(raw)) return def;

    const rawCamp = isPlainObject(raw.campaign) ? raw.campaign : {};
    const completed = {};
    let highestCompleted = 0;
    if (isPlainObject(rawCamp.completedLevels)) {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        if (rawCamp.completedLevels[String(i)] === true) {
          completed[String(i)] = true;
          if (i > highestCompleted) highestCompleted = i;
        }
      }
    }

    const bestMoves = {};
    if (isPlainObject(rawCamp.bestMoves)) {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const key = String(i);
        const mv = safeInt(rawCamp.bestMoves[key], 0, 0, 42);
        if (mv >= 4) bestMoves[key] = mv;
      }
    }

    const rawUnlocked = safeInt(rawCamp.unlockedLevel, 1, 1, TOTAL_LEVELS);
    const derivedUnlocked = Math.min(TOTAL_LEVELS, Math.max(1, highestCompleted + 1));
    const unlockedLevel = Math.min(TOTAL_LEVELS, Math.max(rawUnlocked, derivedUnlocked));

    const rawStats = isPlainObject(raw.stats) ? raw.stats : {};
    const rawSettings = isPlainObject(raw.settings) ? raw.settings : {};
    const validDiffs = ["easy", "normal", "smart"];
    const lastDiff = validDiffs.indexOf(rawSettings.lastDifficulty) !== -1
      ? rawSettings.lastDifficulty
      : "normal";

    return {
      version: SCHEMA_VERSION,
      campaign: {
        unlockedLevel,
        completedLevels: completed,
        bestMoves
      },
      stats: {
        winsVsAi: safeInt(rawStats.winsVsAi, 0, 0),
        lossesVsAi: safeInt(rawStats.lossesVsAi, 0, 0),
        drawsVsAi: safeInt(rawStats.drawsVsAi, 0, 0),
        twoPlayerGames: safeInt(rawStats.twoPlayerGames, 0, 0)
      },
      settings: {
        soundEnabled: typeof rawSettings.soundEnabled === "boolean" ? rawSettings.soundEnabled : true,
        animationsEnabled: typeof rawSettings.animationsEnabled === "boolean" ? rawSettings.animationsEnabled : true,
        showLastMove: typeof rawSettings.showLastMove === "boolean" ? rawSettings.showLastMove : true,
        lastDifficulty: lastDiff
      }
    };
  }

  let state = loadState();

  function loadState() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.getJSON) {
      return root.GPG.storage.getJSON(STORAGE_KEY, createDefaults, {
        validate: isPlainObject,
        sanitize: sanitizeData
      });
    }
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaults();
      return sanitizeData(JSON.parse(raw));
    } catch (err) {
      return createDefaults();
    }
  }

  function saveState() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.setJSON) {
      root.GPG.storage.setJSON(STORAGE_KEY, state);
      return;
    }
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[Connect Four] Unable to save progress:", err);
    }
  }

  function syncSharedAudio(enabled) {
    if (root.GPG && root.GPG.audio && root.GPG.audio.setMuted) {
      // Keep Connect Four's sound toggle working cleanly without forcing global mute unless user toggles
      void enabled;
    }
  }

  function getState() {
    return state;
  }

  function getCompletedCount() {
    return Object.keys(state.campaign.completedLevels).length;
  }

  function getProgressPercent() {
    return Math.round((getCompletedCount() / TOTAL_LEVELS) * 100);
  }

  function isLevelCompleted(levelNum) {
    return state.campaign.completedLevels[String(levelNum)] === true;
  }

  function isLevelUnlocked(levelNum) {
    return levelNum >= 1 && levelNum <= state.campaign.unlockedLevel;
  }

  function getCurrentCampaignLevel() {
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      if (!isLevelCompleted(i) && isLevelUnlocked(i)) return i;
    }
    return state.campaign.unlockedLevel;
  }

  function markLevelComplete(levelNum, playerMoves) {
    if (levelNum < 1 || levelNum > TOTAL_LEVELS) return false;
    const key = String(levelNum);
    const wasAlreadyCompleted = state.campaign.completedLevels[key] === true;
    state.campaign.completedLevels[key] = true;

    if (Number.isFinite(playerMoves) && playerMoves >= 4) {
      const prev = state.campaign.bestMoves[key];
      if (!prev || playerMoves < prev) {
        state.campaign.bestMoves[key] = Math.floor(playerMoves);
      }
    }

    if (levelNum >= state.campaign.unlockedLevel && levelNum < TOTAL_LEVELS) {
      state.campaign.unlockedLevel = levelNum + 1;
    }
    saveState();
    return !wasAlreadyCompleted;
  }

  function recordMatchResult(mode, outcome) {
    if (mode === "2p") {
      state.stats.twoPlayerGames += 1;
    } else if (mode === "ai" || mode === "campaign") {
      if (outcome === "win") state.stats.winsVsAi += 1;
      else if (outcome === "loss") state.stats.lossesVsAi += 1;
      else if (outcome === "draw") state.stats.drawsVsAi += 1;
    }
    saveState();
  }

  function updateSettings(partial) {
    if (!isPlainObject(partial)) return state.settings;
    if (typeof partial.soundEnabled === "boolean") {
      state.settings.soundEnabled = partial.soundEnabled;
      syncSharedAudio(partial.soundEnabled);
    }
    if (typeof partial.animationsEnabled === "boolean") {
      state.settings.animationsEnabled = partial.animationsEnabled;
    }
    if (typeof partial.showLastMove === "boolean") {
      state.settings.showLastMove = partial.showLastMove;
    }
    if (["easy", "normal", "smart"].indexOf(partial.lastDifficulty) !== -1) {
      state.settings.lastDifficulty = partial.lastDifficulty;
    }
    saveState();
    return state.settings;
  }

  function resetCampaignProgress() {
    state.campaign = {
      unlockedLevel: 1,
      completedLevels: {},
      bestMoves: {}
    };
    saveState();
  }

  root.ConnectFourStorage = {
    STORAGE_KEY,
    TOTAL_LEVELS,
    getState,
    getCompletedCount,
    getProgressPercent,
    isLevelCompleted,
    isLevelUnlocked,
    getCurrentCampaignLevel,
    markLevelComplete,
    recordMatchResult,
    updateSettings,
    resetCampaignProgress
  };
})(window);
