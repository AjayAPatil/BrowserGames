/* ============================================================================
   Music Chair — Shared Configuration
   Local device audio only (100% client-side, offline-ready).
   ============================================================================ */
(function (root) {
  "use strict";

  const PLAYBACK_STATES = Object.freeze({
    IDLE: "IDLE",
    LOADING: "LOADING",
    PLAYING: "PLAYING",
    STOPPING: "STOPPING",
    ERROR: "ERROR"
  });

  const PLAYBACK_MODES = Object.freeze({
    RANDOM: "random",
    SPECIFIC: "specific"
  });

  const MODE_LABELS = Object.freeze({
    random: "Random Song",
    specific: "Specific Song"
  });

  const TIMER_MODES = Object.freeze({
    RANDOM: "random",
    FIXED: "fixed"
  });

  const TIMER_MIN_SEC = 5;
  const TIMER_MAX_SEC = 120;
  const FIXED_TIMER_PRESETS = Object.freeze([5, 10, 15, 30, 45, 60, 90, 120]);

  const MAX_LOCAL_SONGS = 10;

  const SUPPORTED_EXTENSIONS = Object.freeze([
    "mp3",
    "wav",
    "m4a",
    "aac",
    "ogg",
    "oga",
    "flac",
    "opus",
    "webm",
    "mp4"
  ]);

  const STORAGE_KEY = "gpg_music_chair_v2";

  const DEFAULT_SETTINGS = Object.freeze({
    playbackMode: PLAYBACK_MODES.RANDOM,
    timerMode: TIMER_MODES.RANDOM,
    fixedDurationSec: 30,
    countdownVisible: false,
    animationsEnabled: true,
    specificSongId: null
  });

  function clampTimerSec(val, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) {
      return Number.isFinite(fallback)
        ? clampTimerSec(fallback, DEFAULT_SETTINGS.fixedDurationSec)
        : DEFAULT_SETTINGS.fixedDurationSec;
    }
    const rounded = Math.round(num);
    if (rounded < TIMER_MIN_SEC) return TIMER_MIN_SEC;
    if (rounded > TIMER_MAX_SEC) return TIMER_MAX_SEC;
    return rounded;
  }

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "--:--";
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + (s < 10 ? "0" + s : String(s));
  }

  root.MusicChairConfig = Object.freeze({
    PLAYBACK_STATES,
    PLAYBACK_MODES,
    MODE_LABELS,
    TIMER_MODES,
    TIMER_MIN_SEC,
    TIMER_MAX_SEC,
    FIXED_TIMER_PRESETS,
    MAX_LOCAL_SONGS,
    SUPPORTED_EXTENSIONS,
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    clampTimerSec,
    formatDuration
  });
})(window);
