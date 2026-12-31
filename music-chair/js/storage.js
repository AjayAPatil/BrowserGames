/* ============================================================================
   Music Chair — Safe Settings Storage
   Persists ONLY non-sensitive playback settings.
   NEVER persists Blob URLs, local File objects, or temporary song IDs.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.MusicChairConfig;
  const VALID_MODES = Object.values(C.PLAYBACK_MODES);
  const VALID_TIMER_MODES = Object.values(C.TIMER_MODES);

  function getMemoryStore() {
    if (!getMemoryStore._map) getMemoryStore._map = new Map();
    return getMemoryStore._map;
  }

  function readRaw(key) {
    if (root.GPG && root.GPG.storage) {
      return root.GPG.storage.getItem(key);
    }
    try {
      return root.localStorage.getItem(key);
    } catch (err) {
      return getMemoryStore().get(key) || null;
    }
  }

  function writeRaw(key, value) {
    const str = String(value);
    if (root.GPG && root.GPG.storage) {
      root.GPG.storage.setItem(key, str);
      return;
    }
    try {
      root.localStorage.setItem(key, str);
    } catch (err) {
      getMemoryStore().set(key, str);
    }
  }

  function sanitizeSettings(raw) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const playbackMode = VALID_MODES.includes(src.playbackMode)
      ? src.playbackMode
      : C.DEFAULT_SETTINGS.playbackMode;
    const timerMode = VALID_TIMER_MODES.includes(src.timerMode)
      ? src.timerMode
      : C.DEFAULT_SETTINGS.timerMode;
    const fixedDurationSec = C.clampTimerSec(src.fixedDurationSec, C.DEFAULT_SETTINGS.fixedDurationSec);
    const countdownVisible = typeof src.countdownVisible === "boolean"
      ? src.countdownVisible
      : C.DEFAULT_SETTINGS.countdownVisible;
    const animationsEnabled = typeof src.animationsEnabled === "boolean"
      ? src.animationsEnabled
      : C.DEFAULT_SETTINGS.animationsEnabled;

    // Never persist temporary local Blob song IDs across reloads
    return {
      playbackMode: playbackMode === C.PLAYBACK_MODES.SPECIFIC ? C.PLAYBACK_MODES.RANDOM : playbackMode,
      timerMode,
      fixedDurationSec,
      countdownVisible,
      animationsEnabled,
      specificSongId: null
    };
  }

  function loadSettings() {
    const raw = readRaw(C.STORAGE_KEY);
    if (!raw) {
      return sanitizeSettings(C.DEFAULT_SETTINGS);
    }
    try {
      const parsed = JSON.parse(raw);
      return sanitizeSettings(parsed && parsed.settings ? parsed.settings : parsed);
    } catch (err) {
      console.warn("[Music Chair Storage] Corrupt saved settings ignored:", err);
      return sanitizeSettings(C.DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    const payload = {
      version: 2,
      settings: sanitizeSettings(settings)
    };
    writeRaw(C.STORAGE_KEY, JSON.stringify(payload));
    return payload.settings;
  }

  root.MusicChairStorage = Object.freeze({
    loadSettings,
    saveSettings,
    sanitizeSettings
  });
})(window);
