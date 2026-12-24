/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Storage Manager
   Resilient localStorage persistence with validation & corruption recovery.
   ============================================================================ */
(function (global) {
  "use strict";

  const STORAGE_KEY = "gpg_racing_ultimate_v1";
  const TOTAL_LEVELS = 50;

  const DEFAULT_DATA = {
    version: 1,
    selectedVehicle: "car",
    unlockedLevel: 1,
    completedLevels: {}, // { [levelId]: { bestTime, bestStars, bestCollisions, vehicleId, completions } }
    settings: {
      soundEnabled: true,
      engineSound: true,
      ambientSound: true,
      steerMode: "wheel", // "wheel" | "buttons" | "sensor"
      steerSensitivity: 1.0,
      sensorEnabled: false,
      sensorSensitivity: 1.2,
      sensorDeadzone: 3.0,
      sensorOffset: 0,
      showMinimap: true,
      units: "kmh", // "kmh" | "mph"
      graphicsQuality: "high" // "high" | "balanced"
    }
  };

  function cloneDefaults() {
    return {
      version: DEFAULT_DATA.version,
      selectedVehicle: DEFAULT_DATA.selectedVehicle,
      unlockedLevel: DEFAULT_DATA.unlockedLevel,
      completedLevels: {},
      settings: Object.assign({}, DEFAULT_DATA.settings)
    };
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function sanitizeData(raw) {
    const out = cloneDefaults();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;

    if (typeof raw.selectedVehicle === "string" && raw.selectedVehicle.length > 0 && raw.selectedVehicle.length < 40) {
      out.selectedVehicle = raw.selectedVehicle;
    }

    out.unlockedLevel = Math.round(clampNumber(raw.unlockedLevel, 1, TOTAL_LEVELS, 1));

    if (raw.completedLevels && typeof raw.completedLevels === "object" && !Array.isArray(raw.completedLevels)) {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const rec = raw.completedLevels[String(i)];
        if (!rec || typeof rec !== "object" || Array.isArray(rec)) continue;
        const bestTime = Number(rec.bestTime);
        if (!Number.isFinite(bestTime) || bestTime <= 0 || bestTime > 36000) continue;
        out.completedLevels[String(i)] = {
          bestTime: Math.round(bestTime * 100) / 100,
          bestStars: Math.round(clampNumber(rec.bestStars, 1, 3, 1)),
          bestCollisions: Math.max(0, Math.round(clampNumber(rec.bestCollisions, 0, 9999, 0))),
          vehicleId: typeof rec.vehicleId === "string" ? rec.vehicleId : "car",
          completions: Math.max(1, Math.round(clampNumber(rec.completions, 1, 99999, 1)))
        };
      }
    }

    if (raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings)) {
      const s = raw.settings;
      if (typeof s.soundEnabled === "boolean") out.settings.soundEnabled = s.soundEnabled;
      if (typeof s.engineSound === "boolean") out.settings.engineSound = s.engineSound;
      if (typeof s.ambientSound === "boolean") out.settings.ambientSound = s.ambientSound;
      if (s.steerMode === "wheel" || s.steerMode === "buttons" || s.steerMode === "sensor") {
        out.settings.steerMode = s.steerMode;
      }
      out.settings.steerSensitivity = clampNumber(s.steerSensitivity, 0.4, 2.0, 1.0);
      if (typeof s.sensorEnabled === "boolean") out.settings.sensorEnabled = s.sensorEnabled;
      out.settings.sensorSensitivity = clampNumber(s.sensorSensitivity, 0.5, 2.5, 1.2);
      out.settings.sensorDeadzone = clampNumber(s.sensorDeadzone, 0.5, 10, 3.0);
      out.settings.sensorOffset = clampNumber(s.sensorOffset, -45, 45, 0);
      if (typeof s.showMinimap === "boolean") out.settings.showMinimap = s.showMinimap;
      if (s.units === "kmh" || s.units === "mph") out.settings.units = s.units;
      if (s.graphicsQuality === "high" || s.graphicsQuality === "balanced") {
        out.settings.graphicsQuality = s.graphicsQuality;
      }
    }

    // Ensure unlocked level reflects completed levels
    let maxCompleted = 0;
    Object.keys(out.completedLevels).forEach((k) => {
      const num = parseInt(k, 10);
      if (num > maxCompleted) maxCompleted = num;
    });
    if (maxCompleted + 1 > out.unlockedLevel) {
      out.unlockedLevel = Math.min(TOTAL_LEVELS, maxCompleted + 1);
    }

    return out;
  }

  let cache = null;

  function load() {
    if (cache) return cache;
    try {
      const rawStr = global.localStorage.getItem(STORAGE_KEY);
      if (!rawStr) {
        cache = cloneDefaults();
        return cache;
      }
      const parsed = JSON.parse(rawStr);
      cache = sanitizeData(parsed);
    } catch (_err) {
      cache = cloneDefaults();
    }
    return cache;
  }

  function save() {
    if (!cache) cache = cloneDefaults();
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function recordCompletion(levelId, timeSec, stars, collisions, vehicleId) {
    const data = load();
    const id = Math.round(clampNumber(levelId, 1, TOTAL_LEVELS, 1));
    const key = String(id);
    const cleanTime = Math.max(0.5, Math.round(Number(timeSec) * 100) / 100);
    const cleanStars = Math.round(clampNumber(stars, 1, 3, 1));
    const cleanCol = Math.max(0, Math.round(Number(collisions) || 0));

    const prev = data.completedLevels[key];
    let isNewBest = false;
    if (!prev) {
      isNewBest = true;
      data.completedLevels[key] = {
        bestTime: cleanTime,
        bestStars: cleanStars,
        bestCollisions: cleanCol,
        vehicleId: vehicleId || data.selectedVehicle,
        completions: 1
      };
    } else {
      isNewBest = cleanTime < prev.bestTime;
      data.completedLevels[key] = {
        bestTime: Math.min(prev.bestTime, cleanTime),
        bestStars: Math.max(prev.bestStars, cleanStars),
        bestCollisions: Math.min(prev.bestCollisions, cleanCol),
        vehicleId: isNewBest ? (vehicleId || data.selectedVehicle) : prev.vehicleId,
        completions: (prev.completions || 1) + 1
      };
    }

    if (id >= data.unlockedLevel && id < TOTAL_LEVELS) {
      data.unlockedLevel = id + 1;
    }
    save();
    return { record: data.completedLevels[key], isNewBest: isNewBest };
  }

  function setSelectedVehicle(vehicleId) {
    const data = load();
    data.selectedVehicle = vehicleId;
    save();
  }

  function updateSettings(partial) {
    const data = load();
    Object.assign(data.settings, partial);
    cache = sanitizeData(data);
    save();
    return cache.settings;
  }

  function resetProgress() {
    const data = load();
    const keptSettings = Object.assign({}, data.settings);
    const keptVehicle = data.selectedVehicle;
    cache = cloneDefaults();
    cache.settings = keptSettings;
    cache.selectedVehicle = keptVehicle;
    save();
    return cache;
  }

  function getTotalStars() {
    const data = load();
    let total = 0;
    Object.keys(data.completedLevels).forEach((k) => {
      total += data.completedLevels[k].bestStars || 0;
    });
    return total;
  }

  function getCompletedCount() {
    const data = load();
    return Object.keys(data.completedLevels).length;
  }

  global.RacingStorage = {
    STORAGE_KEY,
    TOTAL_LEVELS,
    load,
    save,
    recordCompletion,
    setSelectedVehicle,
    updateSettings,
    resetProgress,
    getTotalStars,
    getCompletedCount
  };
})(window);
