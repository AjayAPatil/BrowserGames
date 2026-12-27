/* ============================================================================
   JCB Tractor Transport — Safe LocalStorage Persistence
   Uses window.GPG.storage when available with safe validation & defaults.
   ============================================================================ */
(function (root) {
  "use strict";

  const STORAGE_KEY = "gpg_jcb_tractor_transport_v1";
  const TOTAL_LEVELS = 50;

  function defaultState() {
    return {
      version: 1,
      unlockedLevel: 1,
      lastLevel: 1,
      totalDeliveries: 0,
      totalScore: 0,
      records: {}, // levelId -> { bestScore, bestTimeSec, stars, violations, completedCount }
      settings: {
        muted: false,
        musicMuted: false,
        steeringMode: "buttons", // "buttons" | "wheel"
        controlLayout: "standard", // "standard" | "compact" | "mirrored"
        cameraMode: "follow",    // "follow" | "first_person" | "overhead" (legacy "chase" supported)
        graphicsQuality: "high", // "low" | "medium" | "high"
        showGuide: true,
        showMinimap: true
      }
    };
  }

  function clampInt(val, fallback, min, max) {
    const n = Math.floor(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function sanitize(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;

    base.unlockedLevel = clampInt(raw.unlockedLevel, 1, 1, TOTAL_LEVELS);
    base.lastLevel = clampInt(raw.lastLevel, 1, 1, base.unlockedLevel);
    base.totalDeliveries = clampInt(raw.totalDeliveries, 0, 0, 1000000);
    base.totalScore = clampInt(raw.totalScore, 0, 0, 100000000);

    if (raw.records && typeof raw.records === "object" && !Array.isArray(raw.records)) {
      for (const k of Object.keys(raw.records)) {
        const id = clampInt(k, 0, 1, TOTAL_LEVELS);
        const rec = raw.records[k];
        if (!id || !rec || typeof rec !== "object" || Array.isArray(rec)) continue;
        base.records[id] = {
          bestScore: clampInt(rec.bestScore, 0, 0, 10000000),
          bestTimeSec: Number.isFinite(Number(rec.bestTimeSec)) && Number(rec.bestTimeSec) >= 0 ? Math.round(Number(rec.bestTimeSec)) : 0,
          stars: clampInt(rec.stars, 1, 1, 3),
          violations: clampInt(rec.violations, 0, 0, 9999),
          completedCount: clampInt(rec.completedCount, 1, 1, 99999),
          bestDeliveries: clampInt(rec.bestDeliveries, id, 0, id)
        };
      }
    }

    if (raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings)) {
      base.settings.muted = Boolean(raw.settings.muted);
      base.settings.musicMuted = Boolean(raw.settings.musicMuted);
      base.settings.steeringMode = raw.settings.steeringMode === "wheel" ? "wheel" : "buttons";
      base.settings.controlLayout =
        raw.settings.controlLayout === "compact" || raw.settings.controlLayout === "mirrored"
          ? raw.settings.controlLayout
          : "standard";
      base.settings.cameraMode =
        raw.settings.cameraMode === "chase" || raw.settings.cameraMode === "overhead" || raw.settings.cameraMode === "first_person"
          ? raw.settings.cameraMode
          : "follow";
      base.settings.graphicsQuality =
        raw.settings.graphicsQuality === "low" || raw.settings.graphicsQuality === "medium"
          ? raw.settings.graphicsQuality
          : "high";
      base.settings.showGuide = raw.settings.showGuide !== false;
      base.settings.showMinimap = raw.settings.showMinimap !== false;
    }

    return base;
  }

  function loadRaw() {
    if (root.GPG && root.GPG.storage) {
      return root.GPG.storage.getJSON(STORAGE_KEY, null);
    }
    try {
      const txt = window.localStorage.getItem(STORAGE_KEY);
      return txt ? JSON.parse(txt) : null;
    } catch (err) {
      return null;
    }
  }

  function saveRaw(state) {
    if (root.GPG && root.GPG.storage) {
      root.GPG.storage.setJSON(STORAGE_KEY, state);
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Ignore storage quota/blocked errors safely
    }
  }

  function load() {
    return sanitize(loadRaw());
  }

  function save(state) {
    const clean = sanitize(state);
    saveRaw(clean);
    return clean;
  }

  function recordLevelComplete(levelId, stats) {
    const state = load();
    const id = clampInt(levelId, 1, 1, TOTAL_LEVELS);
    const prev = state.records[id];
    const score = Math.max(0, Math.round(Number(stats.score) || 0));
    const timeSec = Math.max(0, Math.round(Number(stats.timeSec) || 0));
    const stars = clampInt(stats.stars, 1, 1, 3);
    const violations = clampInt(stats.violations, 0, 0, 9999);

    if (!prev) {
      state.records[id] = {
        bestScore: score,
        bestTimeSec: timeSec,
        stars,
        violations,
        completedCount: 1,
        bestDeliveries: clampInt(stats.deliveries, id, 0, id)
      };
    } else {
      state.records[id] = {
        bestScore: Math.max(prev.bestScore, score),
        bestTimeSec: prev.bestTimeSec > 0 ? Math.min(prev.bestTimeSec, timeSec) : timeSec,
        stars: Math.max(prev.stars, stars),
        violations: Math.min(prev.violations, violations),
        completedCount: prev.completedCount + 1,
        bestDeliveries: Math.max(prev.bestDeliveries || 0, clampInt(stats.deliveries, id, 0, id))
      };
    }

    state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(TOTAL_LEVELS, id + 1));
    state.lastLevel = Math.min(TOTAL_LEVELS, id + 1);
    state.totalDeliveries += clampInt(stats.deliveries, 1, 0, TOTAL_LEVELS);
    state.totalScore += score;
    return save(state);
  }

  function updateSettings(patch) {
    const state = load();
    Object.assign(state.settings, patch || {});
    return save(state);
  }

  function setLastLevel(levelId) {
    const state = load();
    state.lastLevel = clampInt(levelId, 1, 1, TOTAL_LEVELS);
    return save(state);
  }

  function resetProgress() {
    const current = load();
    const fresh = defaultState();
    fresh.settings = Object.assign({}, current.settings);
    return save(fresh);
  }

  root.JCBStorage = {
    STORAGE_KEY,
    TOTAL_LEVELS,
    load,
    save,
    sanitize,
    recordLevelComplete,
    updateSettings,
    setLastLevel,
    resetProgress
  };
})(window);
