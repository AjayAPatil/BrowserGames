/* ============================================================================
   Dice Roll — Safe LocalStorage Persistence
   Uses window.GPG.storage when available with full schema validation and
   graceful fallback for corrupted or unavailable storage.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.DiceRollConfig;
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  function getStore() {
    if (root.GPG && root.GPG.storage) return root.GPG.storage;
    return {
      isPlainObject: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
      safeInt: (v, fb, min, max) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fb;
        let out = Math.floor(n);
        if (typeof min === "number" && out < min) out = min;
        if (typeof max === "number" && out > max) out = max;
        return out;
      },
      getJSON: (key, fallback) => {
        try {
          const raw = root.localStorage.getItem(key);
          if (!raw) return typeof fallback === "function" ? fallback() : fallback;
          return JSON.parse(raw);
        } catch (err) {
          return typeof fallback === "function" ? fallback() : fallback;
        }
      },
      setJSON: (key, val) => {
        try {
          root.localStorage.setItem(key, JSON.stringify(val));
          return { ok: true };
        } catch (err) {
          return { ok: false };
        }
      }
    };
  }

  function createEmptyStats() {
    return {
      totalRolls: 0,
      totalDiceRolled: 0,
      frequencies: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      history: [],
      targetStats: {
        hits: 0,
        misses: 0
      }
    };
  }

  function createDefaultPrefs() {
    return Object.assign({}, C.DEFAULT_PREFS);
  }

  function sanitizePrefs(raw) {
    const store = getStore();
    const out = createDefaultPrefs();
    if (!store.isPlainObject(raw)) return out;

    const validModeIds = C.MODES.map((m) => m.id);
    const validPresetIds = C.DICE_PRESETS.map((p) => p.id);
    const validThemes = C.BG_THEMES.map((t) => t.id);
    const validSpeeds = Object.keys(C.SPEED_SETTINGS);

    out.diceCount = store.safeInt(raw.diceCount, out.diceCount, C.MIN_DICE, C.MAX_DICE);
    out.mode = validModeIds.includes(raw.mode) ? raw.mode : out.mode;
    out.continuousIntervalSec = C.CONTINUOUS_INTERVALS.includes(Number(raw.continuousIntervalSec))
      ? Number(raw.continuousIntervalSec)
      : out.continuousIntervalSec;
    out.targetNumber = store.safeInt(raw.targetNumber, out.targetNumber, 1, 6);
    out.presetId = raw.presetId === "custom" || validPresetIds.includes(raw.presetId)
      ? raw.presetId
      : out.presetId;
    out.diceColor = typeof raw.diceColor === "string" && HEX_RE.test(raw.diceColor)
      ? raw.diceColor.toLowerCase()
      : out.diceColor;
    out.dotColor = typeof raw.dotColor === "string" && HEX_RE.test(raw.dotColor)
      ? raw.dotColor.toLowerCase()
      : out.dotColor;
    out.bgTheme = validThemes.includes(raw.bgTheme) ? raw.bgTheme : out.bgTheme;
    out.speed = validSpeeds.includes(raw.speed) ? raw.speed : out.speed;
    out.soundEnabled = typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : out.soundEnabled;
    out.vibrationEnabled = typeof raw.vibrationEnabled === "boolean" ? raw.vibrationEnabled : out.vibrationEnabled;

    return out;
  }

  function sanitizeHistoryEntry(entry) {
    const store = getStore();
    if (!store.isPlainObject(entry) || !Array.isArray(entry.values)) return null;
    const values = entry.values
      .slice(0, C.MAX_DICE)
      .map((v) => store.safeInt(v, 0, 0, 6))
      .filter((v) => v >= 1 && v <= 6);
    if (!values.length) return null;
    const total = values.reduce((sum, v) => sum + v, 0);
    return {
      id: typeof entry.id === "string" ? entry.id : String(Date.now()) + "-" + Math.random().toString(36).slice(2, 6),
      values,
      total,
      mode: typeof entry.mode === "string" ? entry.mode : "single",
      target: entry.target >= 1 && entry.target <= 6 ? Math.floor(entry.target) : null,
      matched: typeof entry.matched === "boolean" ? entry.matched : null,
      timestamp: Number.isFinite(Number(entry.timestamp)) ? Number(entry.timestamp) : Date.now()
    };
  }

  function sanitizeStats(raw) {
    const store = getStore();
    const out = createEmptyStats();
    if (!store.isPlainObject(raw)) return out;

    out.totalRolls = store.safeInt(raw.totalRolls, 0, 0);
    out.totalDiceRolled = store.safeInt(raw.totalDiceRolled, 0, 0);

    if (store.isPlainObject(raw.frequencies)) {
      for (let f = 1; f <= 6; f++) {
        out.frequencies[f] = store.safeInt(raw.frequencies[f], 0, 0);
      }
    }

    if (Array.isArray(raw.history)) {
      out.history = raw.history
        .map(sanitizeHistoryEntry)
        .filter(Boolean)
        .slice(0, C.MAX_HISTORY);
    }

    if (store.isPlainObject(raw.targetStats)) {
      out.targetStats.hits = store.safeInt(raw.targetStats.hits, 0, 0);
      out.targetStats.misses = store.safeInt(raw.targetStats.misses, 0, 0);
    }

    return out;
  }

  function loadPrefs() {
    const store = getStore();
    const raw = store.getJSON(C.STORAGE_KEY_PREFS, createDefaultPrefs);
    return sanitizePrefs(raw);
  }

  function savePrefs(prefs) {
    const store = getStore();
    return store.setJSON(C.STORAGE_KEY_PREFS, sanitizePrefs(prefs));
  }

  function loadStats() {
    const store = getStore();
    const raw = store.getJSON(C.STORAGE_KEY_STATS, createEmptyStats);
    return sanitizeStats(raw);
  }

  function saveStats(stats) {
    const store = getStore();
    return store.setJSON(C.STORAGE_KEY_STATS, sanitizeStats(stats));
  }

  root.DiceRollStorage = Object.freeze({
    createEmptyStats,
    createDefaultPrefs,
    sanitizePrefs,
    sanitizeStats,
    loadPrefs,
    savePrefs,
    loadStats,
    saveStats
  });
})(window);
