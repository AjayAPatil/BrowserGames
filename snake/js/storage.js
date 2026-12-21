/* ============================================================================
   Graph Paper Snake — Versioned Persistent Storage & Migration
   Migrates legacy snake-v9-best & snake-v9-settings safely without data loss.
   Handles corrupted JSON, invalid fields, and unavailable localStorage.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var DATA_KEY = 'gpg-snake-v2-data';
  var LEGACY_BEST_KEY = 'snake-v9-best';
  var LEGACY_SETTINGS_KEY = 'snake-v9-settings';
  var SCHEMA_VERSION = 2;

  var VALID_MODES = ['classic', 'endless', 'time', 'obstacle', 'survival'];
  var VALID_DIFFICULTIES = ['easy', 'normal', 'hard', 'expert'];
  var VALID_CONTROL_MODES = ['swipe', 'buttons', 'both'];

  var memFallback = new Map();
  var storageOk = null;

  function checkStorage() {
    if (storageOk !== null) return storageOk;
    if (root.GPG && root.GPG.storage && typeof root.GPG.storage.isAvailable === 'function') {
      storageOk = root.GPG.storage.isAvailable();
      return storageOk;
    }
    try {
      var probe = '__snake_probe__';
      root.localStorage.setItem(probe, '1');
      root.localStorage.removeItem(probe);
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
    return storageOk;
  }

  function rawGet(key) {
    if (root.GPG && root.GPG.storage) return root.GPG.storage.getItem(key);
    if (checkStorage()) {
      try { return root.localStorage.getItem(key); } catch (e) {}
    }
    return memFallback.has(key) ? memFallback.get(key) : null;
  }

  function rawSet(key, val) {
    var str = String(val);
    if (root.GPG && root.GPG.storage) {
      root.GPG.storage.setItem(key, str);
      return;
    }
    memFallback.set(key, str);
    if (checkStorage()) {
      try { root.localStorage.setItem(key, str); } catch (e) {}
    }
  }

  function isPlainObj(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function safeInt(v, fallback, min, max) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    n = Math.floor(n);
    if (typeof min === 'number' && n < min) n = min;
    if (typeof max === 'number' && n > max) n = max;
    return n;
  }

  function safeNum(v, fallback, min, max) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    if (typeof min === 'number' && n < min) n = min;
    if (typeof max === 'number' && n > max) n = max;
    return n;
  }

  function createDefaults() {
    var bestByMode = {};
    for (var i = 0; i < VALID_MODES.length; i++) bestByMode[VALID_MODES[i]] = 0;
    return {
      version: SCHEMA_VERSION,
      settings: {
        mode: 'classic',
        difficulty: 'normal',
        controlMode: isTouchDefault() ? 'swipe' : 'swipe',
        mouseSteer: true,
        autoPauseOnLeave: true,
        powerupsEnabled: true,
        sound: true,
        reducedMotion: false,
        highContrast: false
      },
      stats: {
        bestScore: 0,
        bestByMode: bestByMode,
        bestSurvivalSec: 0,
        bestTimeScore: 0,
        gamesPlayed: 0,
        totalFood: 0,
        totalGolden: 0,
        totalPowerups: 0,
        totalPlayTimeSec: 0,
        longestSnake: 3,
        modesPlayed: []
      },
      achievements: {},
      savedSession: null
    };
  }

  function isTouchDefault() {
    try { return !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches); }
    catch (e) { return false; }
  }

  function sanitizeSettings(src, dest) {
    if (!isPlainObj(src)) return;
    if (VALID_MODES.indexOf(src.mode) !== -1) dest.mode = src.mode;
    if (VALID_DIFFICULTIES.indexOf(src.difficulty) !== -1) dest.difficulty = src.difficulty;
    if (VALID_CONTROL_MODES.indexOf(src.controlMode) !== -1) dest.controlMode = src.controlMode;
    else if (typeof src.showDpad === 'boolean') dest.controlMode = src.showDpad ? 'both' : 'swipe';
    if (typeof src.mouseSteer === 'boolean') dest.mouseSteer = src.mouseSteer;
    if (typeof src.autoPauseOnLeave === 'boolean') dest.autoPauseOnLeave = src.autoPauseOnLeave;
    if (typeof src.powerupsEnabled === 'boolean') dest.powerupsEnabled = src.powerupsEnabled;
    if (typeof src.sound === 'boolean') dest.sound = src.sound;
    if (typeof src.reducedMotion === 'boolean') dest.reducedMotion = src.reducedMotion;
    if (typeof src.highContrast === 'boolean') dest.highContrast = src.highContrast;
  }

  function sanitizeStats(src, dest) {
    if (!isPlainObj(src)) return;
    dest.bestScore = safeInt(src.bestScore, 0, 0, 10000000);
    if (isPlainObj(src.bestByMode)) {
      for (var i = 0; i < VALID_MODES.length; i++) {
        var m = VALID_MODES[i];
        dest.bestByMode[m] = safeInt(src.bestByMode[m], 0, 0, 10000000);
        if (dest.bestByMode[m] > dest.bestScore) dest.bestScore = dest.bestByMode[m];
      }
    }
    dest.bestSurvivalSec = safeNum(src.bestSurvivalSec, 0, 0, 86400 * 7);
    dest.bestTimeScore = safeInt(src.bestTimeScore, 0, 0, 10000000);
    dest.gamesPlayed = safeInt(src.gamesPlayed, 0, 0, 10000000);
    dest.totalFood = safeInt(src.totalFood, 0, 0, 100000000);
    dest.totalGolden = safeInt(src.totalGolden, 0, 0, 100000000);
    dest.totalPowerups = safeInt(src.totalPowerups, 0, 0, 100000000);
    dest.totalPlayTimeSec = safeNum(src.totalPlayTimeSec, 0, 0, 100000000);
    dest.longestSnake = safeInt(src.longestSnake, 3, 3, 10000);
    if (Array.isArray(src.modesPlayed)) {
      var seen = {};
      var cleaned = [];
      for (var j = 0; j < src.modesPlayed.length; j++) {
        var id = src.modesPlayed[j];
        if (VALID_MODES.indexOf(id) !== -1 && !seen[id]) {
          seen[id] = true;
          cleaned.push(id);
        }
      }
      dest.modesPlayed = cleaned;
    }
  }

  function sanitizeAchievements(src) {
    var out = {};
    if (!isPlainObj(src)) return out;
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var ts = Number(src[k]);
      if (Number.isFinite(ts) && ts > 0) out[k] = Math.floor(ts);
    }
    return out;
  }

  function isValidCellPair(p, cols, rows) {
    return Array.isArray(p) && p.length === 2 &&
      Number.isInteger(p[0]) && Number.isInteger(p[1]) &&
      p[0] >= 0 && p[1] >= 0 && p[0] < cols && p[1] < rows;
  }

  function validateSession(s) {
    if (!isPlainObj(s)) return null;
    if (VALID_MODES.indexOf(s.mode) === -1) return null;
    if (VALID_DIFFICULTIES.indexOf(s.difficulty) === -1) return null;
    var cols = safeInt(s.cols, 0, 10, 80);
    var rows = safeInt(s.rows, 0, 10, 80);
    if (cols < 10 || rows < 10) return null;
    if (!Array.isArray(s.snake) || s.snake.length < 3 || s.snake.length > cols * rows) return null;
    for (var i = 0; i < s.snake.length; i++) {
      if (!isValidCellPair(s.snake[i], cols, rows)) return null;
    }
    if (!Array.isArray(s.dir) || s.dir.length !== 2) return null;
    var dx = s.dir[0], dy = s.dir[1];
    if (Math.abs(dx) + Math.abs(dy) !== 1 || !Number.isInteger(dx) || !Number.isInteger(dy)) return null;
    if (typeof s.score !== 'number' || !Number.isFinite(s.score) || s.score < 0) return null;
    if (s.normalFood && !isValidCellPair(s.normalFood, cols, rows)) return null;
    return {
      mode: s.mode,
      difficulty: s.difficulty,
      cols: cols,
      rows: rows,
      snake: s.snake.map(function (seg) { return [seg[0], seg[1]]; }),
      dir: [dx, dy],
      score: Math.floor(s.score),
      foodEaten: safeInt(s.foodEaten, 0, 0, 100000),
      normalFoodEaten: safeInt(s.normalFoodEaten, 0, 0, 100000),
      goldenEaten: safeInt(s.goldenEaten, 0, 0, 100000),
      combo: safeInt(s.combo, 0, 0, 10000),
      maxCombo: safeInt(s.maxCombo, 0, 0, 10000),
      comboRemaining: safeNum(s.comboRemaining, 0, 0, 10),
      elapsedSec: safeNum(s.elapsedSec, 0, 0, 86400 * 7),
      remainingSec: safeNum(s.remainingSec, 0, 0, 3600),
      obstacleWave: safeInt(s.obstacleWave, 0, 0, 100),
      speedStep: safeInt(s.speedStep, 0, 0, 50),
      pendingGrowth: safeInt(s.pendingGrowth, 0, 0, 20),
      blocks: Array.isArray(s.blocks)
        ? s.blocks.filter(function (b) { return isValidCellPair(b, cols, rows); }).map(function (b) { return [b[0], b[1]]; })
        : [],
      normalFood: s.normalFood ? [s.normalFood[0], s.normalFood[1]] : null,
      activePowerups: isPlainObj(s.activePowerups) ? {
        slow: safeNum(s.activePowerups.slow, 0, 0, 30),
        double: safeNum(s.activePowerups.double, 0, 0, 30),
        shield: safeInt(s.activePowerups.shield, 0, 0, 3),
        shieldGrace: safeNum(s.activePowerups.shieldGrace, 0, 0, 5)
      } : { slow: 0, double: 0, shield: 0, shieldGrace: 0 },
      powerupsEnabled: typeof s.powerupsEnabled === 'boolean' ? s.powerupsEnabled : true,
      savedAt: safeInt(s.savedAt, Date.now(), 0)
    };
  }

  function migrateLegacy(data) {
    // Preserve legacy v9 best score safely (read-only)
    try {
      var legacyBestRaw = rawGet(LEGACY_BEST_KEY);
      if (legacyBestRaw !== null) {
        var legacyBest = Number(legacyBestRaw);
        if (Number.isFinite(legacyBest) && legacyBest > 0) {
          var lb = Math.floor(legacyBest);
          if (lb > data.stats.bestScore) data.stats.bestScore = lb;
          if (lb > data.stats.bestByMode.classic) data.stats.bestByMode.classic = lb;
        }
      }
    } catch (e) {}

    // Migrate legacy v9 settings if no v2 data existed yet
    try {
      var legacySettingsRaw = rawGet(LEGACY_SETTINGS_KEY);
      if (legacySettingsRaw) {
        var ls = JSON.parse(legacySettingsRaw);
        if (isPlainObj(ls)) {
          if (typeof ls.mouseSteer === 'boolean') data.settings.mouseSteer = ls.mouseSteer;
          if (typeof ls.autoPauseOnLeave === 'boolean') data.settings.autoPauseOnLeave = ls.autoPauseOnLeave;
          if (typeof ls.sound === 'boolean') data.settings.sound = ls.sound;
          if (typeof ls.showDpad === 'boolean') data.settings.controlMode = ls.showDpad ? 'both' : 'swipe';
          // Map old speed slider (1..10) softly to difficulty
          if (Number.isFinite(Number(ls.speedLevel))) {
            var sl = Math.floor(Number(ls.speedLevel));
            if (sl <= 2) data.settings.difficulty = 'easy';
            else if (sl <= 5) data.settings.difficulty = 'normal';
            else if (sl <= 8) data.settings.difficulty = 'hard';
            else data.settings.difficulty = 'expert';
          }
        }
      }
    } catch (e) {}
  }

  function load() {
    var data = createDefaults();
    var raw = rawGet(DATA_KEY);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (isPlainObj(parsed)) {
          sanitizeSettings(parsed.settings, data.settings);
          sanitizeStats(parsed.stats, data.stats);
          data.achievements = sanitizeAchievements(parsed.achievements);
          data.savedSession = validateSession(parsed.savedSession);
        }
      } catch (e) {
        console.warn('[Snake Storage] Corrupted v2 data; falling back safely:', e);
        migrateLegacy(data);
        return data;
      }
      // Still ensure legacy best is never lost if higher
      try {
        var legacyBestRaw = rawGet(LEGACY_BEST_KEY);
        if (legacyBestRaw !== null) {
          var lb = Math.floor(Number(legacyBestRaw));
          if (Number.isFinite(lb) && lb > data.stats.bestByMode.classic) {
            data.stats.bestByMode.classic = lb;
            if (lb > data.stats.bestScore) data.stats.bestScore = lb;
          }
        }
      } catch (e) {}
      return data;
    }

    migrateLegacy(data);
    return data;
  }

  function save(data) {
    try {
      rawSet(DATA_KEY, JSON.stringify({
        version: SCHEMA_VERSION,
        settings: data.settings,
        stats: data.stats,
        achievements: data.achievements,
        savedSession: data.savedSession || null
      }));
      return true;
    } catch (e) {
      console.warn('[Snake Storage] Save failed:', e);
      return false;
    }
  }

  function resetStats(data) {
    var fresh = createDefaults();
    data.stats = fresh.stats;
    data.achievements = {};
    data.savedSession = null;
    save(data);
    return data;
  }

  SG.storage = {
    DATA_KEY: DATA_KEY,
    VALID_MODES: VALID_MODES,
    VALID_DIFFICULTIES: VALID_DIFFICULTIES,
    VALID_CONTROL_MODES: VALID_CONTROL_MODES,
    createDefaults: createDefaults,
    load: load,
    save: save,
    resetStats: resetStats,
    validateSession: validateSession,
    isAvailable: checkStorage
  };
})(window);
