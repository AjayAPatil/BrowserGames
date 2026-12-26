/* ============================================================================
   Connect Pipe — Safe LocalStorage Progress & Settings Manager
   Uses shared window.GPG.storage with strict sanitization & fallback.
   Exposed on window.ConnectPipeStorage.
   ============================================================================ */
(function (root) {
  "use strict";

  const STORAGE_KEY = "gpg_connect_pipe_v1";
  const TOTAL_LEVELS = 50;
  const SCHEMA_VERSION = 1;

  function createDefaults() {
    return {
      version: SCHEMA_VERSION,
      unlockedLevel: 1,
      completedLevels: {}, // { "1": true, ... }
      bestParts: {},       // { "1": 4, ... } fewest player components used
      lastPlayedLevel: 1,
      settings: {
        soundEnabled: true,
        animationsEnabled: true,
        showLabels: true,
        showTips: true,
        flowSpeed: 1
      }
    };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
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

  function sanitize(raw) {
    const def = createDefaults();
    if (!isPlainObject(raw)) return def;

    const completed = {};
    let highestCompleted = 0;
    if (isPlainObject(raw.completedLevels)) {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const k = String(i);
        if (raw.completedLevels[k] === true) {
          completed[k] = true;
          if (i > highestCompleted) highestCompleted = i;
        }
      }
    }

    const bestParts = {};
    if (isPlainObject(raw.bestParts)) {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const k = String(i);
        const p = safeInt(raw.bestParts[k], 0, 0, 999);
        if (p > 0) bestParts[k] = p;
      }
    }

    const rawUnlocked = safeInt(raw.unlockedLevel, 1, 1, TOTAL_LEVELS);
    const derivedUnlocked = Math.min(TOTAL_LEVELS, Math.max(1, highestCompleted + 1));
    const unlockedLevel = Math.min(TOTAL_LEVELS, Math.max(rawUnlocked, derivedUnlocked));
    const lastPlayedLevel = safeInt(raw.lastPlayedLevel, 1, 1, unlockedLevel);

    const rs = isPlainObject(raw.settings) ? raw.settings : {};
    const speedRaw = Number(rs.flowSpeed);
    const flowSpeed = speedRaw === 1.5 || speedRaw === 2 || speedRaw === 0.75 ? speedRaw : 1;

    return {
      version: SCHEMA_VERSION,
      unlockedLevel,
      completedLevels: completed,
      bestParts,
      lastPlayedLevel,
      settings: {
        soundEnabled: typeof rs.soundEnabled === "boolean" ? rs.soundEnabled : true,
        animationsEnabled: typeof rs.animationsEnabled === "boolean" ? rs.animationsEnabled : true,
        showLabels: typeof rs.showLabels === "boolean" ? rs.showLabels : true,
        showTips: typeof rs.showTips === "boolean" ? rs.showTips : true,
        flowSpeed
      }
    };
  }

  function load() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.getJSON) {
      return root.GPG.storage.getJSON(STORAGE_KEY, createDefaults, {
        validate: isPlainObject,
        sanitize
      });
    }
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaults();
      return sanitize(JSON.parse(raw));
    } catch (err) {
      return createDefaults();
    }
  }

  let state = load();

  function save() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.setJSON) {
      root.GPG.storage.setJSON(STORAGE_KEY, state);
      return;
    }
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[Connect Pipe] Unable to save progress:", err);
    }
  }

  function getState() {
    return state;
  }

  function getSettings() {
    return state.settings;
  }

  function getCompletedCount() {
    return Object.keys(state.completedLevels).length;
  }

  function isLevelCompleted(num) {
    return state.completedLevels[String(num)] === true;
  }

  function isLevelUnlocked(num) {
    return num >= 1 && num <= state.unlockedLevel;
  }

  function getNextPlayableLevel() {
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      if (!isLevelCompleted(i) && isLevelUnlocked(i)) return i;
    }
    return state.lastPlayedLevel || 1;
  }

  function setLastPlayedLevel(num) {
    const n = safeInt(num, 1, 1, TOTAL_LEVELS);
    state.lastPlayedLevel = n;
    save();
  }

  function markLevelComplete(num, partsUsed) {
    if (num < 1 || num > TOTAL_LEVELS) return false;
    const k = String(num);
    const firstClear = state.completedLevels[k] !== true;
    state.completedLevels[k] = true;

    const p = safeInt(partsUsed, 0, 0, 999);
    if (p > 0 && (!state.bestParts[k] || p < state.bestParts[k])) {
      state.bestParts[k] = p;
    }

    if (num >= state.unlockedLevel && num < TOTAL_LEVELS) {
      state.unlockedLevel = num + 1;
    }
    state.lastPlayedLevel = Math.min(TOTAL_LEVELS, num + 1);
    save();
    return firstClear;
  }

  function updateSettings(partial) {
    if (!isPlainObject(partial)) return state.settings;
    if (typeof partial.soundEnabled === "boolean") state.settings.soundEnabled = partial.soundEnabled;
    if (typeof partial.animationsEnabled === "boolean") state.settings.animationsEnabled = partial.animationsEnabled;
    if (typeof partial.showLabels === "boolean") state.settings.showLabels = partial.showLabels;
    if (typeof partial.showTips === "boolean") state.settings.showTips = partial.showTips;
    if ([0.75, 1, 1.5, 2].indexOf(partial.flowSpeed) !== -1) state.settings.flowSpeed = partial.flowSpeed;
    save();
    return state.settings;
  }

  function resetProgress() {
    const keepSettings = Object.assign({}, state.settings);
    state = createDefaults();
    state.settings = keepSettings;
    save();
  }

  root.ConnectPipeStorage = {
    STORAGE_KEY,
    TOTAL_LEVELS,
    getState,
    getSettings,
    getCompletedCount,
    isLevelCompleted,
    isLevelUnlocked,
    getNextPlayableLevel,
    setLastPlayedLevel,
    markLevelComplete,
    updateSettings,
    resetProgress
  };
})(window);
