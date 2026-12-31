/* ============================================================================
   Music Chair — Independent Song Selection Utility
   Decoupled from LocalAudioProvider. Enforces availability checks,
   specific-song strictness, and no-repeat selection.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.MusicChairConfig;

  function isSongPlayable(song, failedIds) {
    if (!song || !song.id) return false;
    if (song.availability === "unavailable") return false;
    if (failedIds && failedIds.has(song.id)) return false;
    return true;
  }

  function getEligibleSongs(opts) {
    const mode = opts.mode || C.PLAYBACK_MODES.RANDOM;
    const localSongs = Array.isArray(opts.localSongs) ? opts.localSongs : [];
    const failedIds = opts.failedIds instanceof Set ? opts.failedIds : new Set();
    const specificSongId = opts.specificSongId || null;

    if (mode === C.PLAYBACK_MODES.SPECIFIC) {
      if (!specificSongId) return [];
      const match = localSongs.find((s) => s.id === specificSongId);
      if (!match) return [];
      return isSongPlayable(match, failedIds) ? [match] : [];
    }

    return localSongs.filter((s) => isSongPlayable(s, failedIds));
  }

  function selectSong(opts) {
    const mode = opts.mode || C.PLAYBACK_MODES.RANDOM;
    const localSongs = Array.isArray(opts.localSongs) ? opts.localSongs : [];
    const failedIds = opts.failedIds instanceof Set ? opts.failedIds : new Set();
    const specificSongId = opts.specificSongId || null;
    const lastSongId = opts.lastSongId || null;
    const rng = typeof opts.rng === "function" ? opts.rng : Math.random;

    if (localSongs.length === 0) {
      return {
        song: null,
        code: "NO_SONGS",
        error: "No songs loaded yet. Tap LOAD MY SONGS to pick audio files from your device."
      };
    }

    if (mode === C.PLAYBACK_MODES.SPECIFIC) {
      if (!specificSongId) {
        return {
          song: null,
          code: "SPECIFIC_NOT_SELECTED",
          error: "Choose a specific song from My Songs before pressing PLAY MUSIC."
        };
      }
      const target = localSongs.find((s) => s.id === specificSongId);
      if (!target) {
        return {
          song: null,
          code: "SPECIFIC_REMOVED",
          error: "The selected song is no longer in your list. Pick another song or switch to Random Song."
        };
      }
      if (target.availability === "unavailable" || failedIds.has(target.id)) {
        const reason = target.availabilityReason ? ` (${target.availabilityReason})` : "";
        return {
          song: null,
          code: "SPECIFIC_UNAVAILABLE",
          error: `"${target.title}" is currently unplayable${reason}. Another song will not be played automatically.`
        };
      }
      return { song: target, code: null, error: null };
    }

    const eligible = getEligibleSongs({
      mode,
      localSongs,
      specificSongId,
      failedIds
    });

    if (eligible.length === 0) {
      return {
        song: null,
        code: "ALL_FAILED",
        error: "None of your loaded songs can be played right now. Try Recheck Failed or load different audio files."
      };
    }

    // Avoid immediate repetition when at least two eligible songs exist
    let pool = eligible;
    if (eligible.length >= 2 && lastSongId) {
      const withoutLast = eligible.filter((s) => s.id !== lastSongId);
      if (withoutLast.length > 0) {
        pool = withoutLast;
      }
    }

    const rawIdx = Math.floor(rng() * pool.length);
    const idx = Math.max(0, Math.min(pool.length - 1, rawIdx));
    return { song: pool[idx], code: null, error: null };
  }

  function generateRandomDurationSec(rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const span = C.TIMER_MAX_SEC - C.TIMER_MIN_SEC + 1;
    const raw = Math.floor(fn() * span);
    return Math.max(C.TIMER_MIN_SEC, Math.min(C.TIMER_MAX_SEC, C.TIMER_MIN_SEC + raw));
  }

  root.MusicChairSongSelector = Object.freeze({
    isSongPlayable,
    getEligibleSongs,
    selectSong,
    generateRandomDurationSec
  });
})(window);
