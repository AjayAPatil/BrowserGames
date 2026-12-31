/* ============================================================================
   Music Chair — MusicChairController
   Central playback & round coordinator for local device songs.
   Owns state machine, round/session ID protection, and stop timers.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.MusicChairConfig;
  const Selector = root.MusicChairSongSelector;

  class MusicChairController {
    constructor(options) {
      const opts = options || {};
      this.localProvider = opts.localProvider;
      this._settings = Object.assign({}, C.DEFAULT_SETTINGS, opts.settings || {});
      this._rng = typeof opts.rng === "function" ? opts.rng : Math.random;
      this._onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : null;

      this._state = C.PLAYBACK_STATES.IDLE;
      this._statusMessage = "Ready to play";
      this._errorMessage = "";
      this._currentSong = null;
      this._lastSongId = null;
      this._failedSongIds = new Set();

      this._roundId = 0;
      this._isTransitioning = false;
      this._stopTimerId = null;
      this._countdownIntervalId = null;
      this._plannedDurationSec = null;
      this._timerEndsAtMs = null;
      this._remainingSec = null;
      this._disposed = false;
    }

    getSettings() {
      return Object.assign({}, this._settings);
    }

    updateSettings(partial) {
      const prevMode = this._settings.playbackMode;
      const prevSpecific = this._settings.specificSongId;
      const next = Object.assign({}, this._settings, partial || {});
      next.fixedDurationSec = C.clampTimerSec(next.fixedDurationSec, this._settings.fixedDurationSec);

      const modeChanged = next.playbackMode !== prevMode;
      const specificChanged = next.playbackMode === C.PLAYBACK_MODES.SPECIFIC && next.specificSongId !== prevSpecific;

      this._settings = next;

      if ((modeChanged || specificChanged) && this._state !== C.PLAYBACK_STATES.IDLE && this._state !== C.PLAYBACK_STATES.ERROR) {
        this.stop("Selection changed — round stopped.");
        return this.getSettings();
      }
      this._emit();
      return this.getSettings();
    }

    _clearTimers() {
      if (this._stopTimerId !== null) {
        clearTimeout(this._stopTimerId);
        this._stopTimerId = null;
      }
      if (this._countdownIntervalId !== null) {
        clearInterval(this._countdownIntervalId);
        this._countdownIntervalId = null;
      }
      this._timerEndsAtMs = null;
      this._remainingSec = null;
    }

    _startStopTimer(roundId) {
      this._clearTimers();
      const durationSec = this._settings.timerMode === C.TIMER_MODES.FIXED
        ? C.clampTimerSec(this._settings.fixedDurationSec, C.DEFAULT_SETTINGS.fixedDurationSec)
        : Selector.generateRandomDurationSec(this._rng);

      this._plannedDurationSec = durationSec;
      this._timerEndsAtMs = performance.now() + durationSec * 1000;
      this._remainingSec = durationSec;

      this._stopTimerId = setTimeout(() => {
        if (this._disposed || this._roundId !== roundId) return;
        if (this._state !== C.PLAYBACK_STATES.PLAYING) return;
        this.stop("MUSIC STOPPED", { automatic: true });
      }, durationSec * 1000);

      this._countdownIntervalId = setInterval(() => {
        if (this._disposed || this._roundId !== roundId) {
          this._clearTimers();
          return;
        }
        const leftMs = Math.max(0, this._timerEndsAtMs - performance.now());
        const nextSec = Math.ceil(leftMs / 1000);
        if (nextSec !== this._remainingSec) {
          this._remainingSec = nextSec;
          if (this._settings.countdownVisible) {
            this._emit();
          }
        }
      }, 250);
    }

    _getCounts() {
      const localSongs = this.localProvider ? this.localProvider.getSongs() : [];
      const eligible = Selector.getEligibleSongs({
        mode: this._settings.playbackMode,
        localSongs,
        specificSongId: this._settings.specificSongId,
        failedIds: this._failedSongIds
      });
      return {
        localCount: localSongs.length,
        eligibleCount: eligible.length,
        localSongs
      };
    }

    async _stopProvider() {
      if (this.localProvider && typeof this.localProvider.stop === "function") {
        try {
          await this.localProvider.stop();
        } catch (err) {
          // Ignore stop errors during cleanup
        }
      }
    }

    async _abortWithError(message, opts) {
      const options = opts || {};
      const song = this._currentSong;
      this._roundId += 1;
      this._clearTimers();
      this._isTransitioning = true;
      this._state = C.PLAYBACK_STATES.STOPPING;
      this._emit();

      await this._stopProvider();

      if (song && options.markUnavailable) {
        this._failedSongIds.add(song.id);
        if (this.localProvider && this.localProvider.markSongUnavailable) {
          this.localProvider.markSongUnavailable(song.id, message);
        }
      }

      this._isTransitioning = false;
      this._state = C.PLAYBACK_STATES.ERROR;
      this._errorMessage = message || "Playback failed.";
      this._statusMessage = "ERROR";
      this._plannedDurationSec = null;
      this._emit();
    }

    async play() {
      if (this._disposed) return { ok: false, error: "Controller disposed." };
      if (
        this._isTransitioning ||
        this._state === C.PLAYBACK_STATES.LOADING ||
        this._state === C.PLAYBACK_STATES.PLAYING ||
        this._state === C.PLAYBACK_STATES.STOPPING
      ) {
        return { ok: false, ignored: true };
      }

      const counts = this._getCounts();
      const selection = Selector.selectSong({
        mode: this._settings.playbackMode,
        localSongs: counts.localSongs,
        specificSongId: this._settings.specificSongId,
        lastSongId: this._lastSongId,
        failedIds: this._failedSongIds,
        rng: this._rng
      });

      if (!selection.song) {
        this._state = C.PLAYBACK_STATES.ERROR;
        this._statusMessage = "ERROR";
        this._errorMessage = selection.error || "No songs available to play.";
        this._currentSong = null;
        this._plannedDurationSec = null;
        this._emit();
        return { ok: false, error: this._errorMessage, code: selection.code };
      }

      if (!this.localProvider) {
        await this._abortWithError("Local audio player is not available.");
        return { ok: false, error: this._errorMessage };
      }

      const song = selection.song;
      const roundId = ++this._roundId;
      this._isTransitioning = true;
      this._clearTimers();
      this._errorMessage = "";
      this._currentSong = song;
      this._plannedDurationSec = null;
      this._state = C.PLAYBACK_STATES.LOADING;
      this._statusMessage = "LOADING...";
      this._emit();

      await this._stopProvider();
      if (this._disposed || this._roundId !== roundId) {
        this._isTransitioning = false;
        return { ok: false, aborted: true };
      }

      this._isTransitioning = false;

      const callbacks = {
        sessionId: roundId,
        onPlaying: () => {
          if (this._disposed || this._roundId !== roundId) return;
          if (this._state === C.PLAYBACK_STATES.PLAYING) return;
          this._state = C.PLAYBACK_STATES.PLAYING;
          this._lastSongId = song.id;
          this._statusMessage = "PLAYING";
          this._errorMessage = "";
          // Start automatic stop timer ONLY after playback actually begins
          this._startStopTimer(roundId);
          this._emit();
        },
        onEnded: () => {
          if (this._disposed || this._roundId !== roundId) return;
          this._clearTimers();
          this._lastSongId = song.id;
          this._state = C.PLAYBACK_STATES.IDLE;
          this._statusMessage = "SONG ENDED";
          this._plannedDurationSec = null;
          this._emit();
        },
        onError: (msg, details) => {
          if (this._disposed || this._roundId !== roundId) return;
          this._abortWithError(msg, { markUnavailable: Boolean(details && details.markUnavailable) });
        }
      };

      try {
        const res = await this.localProvider.play(song, callbacks);
        if (this._disposed || this._roundId !== roundId) {
          return { ok: false, aborted: true };
        }
        return res || { ok: true };
      } catch (err) {
        if (this._disposed || this._roundId !== roundId) {
          return { ok: false, aborted: true };
        }
        const msg = err && err.message ? err.message : "Unexpected playback failure.";
        await this._abortWithError(msg, { markUnavailable: false });
        return { ok: false, error: msg };
      }
    }

    async stop(statusText, opts) {
      const options = opts || {};
      if (this._disposed) return { ok: false };
      if (this._state === C.PLAYBACK_STATES.STOPPING) {
        return { ok: false, ignored: true };
      }

      // Increment roundId immediately so any stale timer or async callback is ignored
      this._roundId += 1;
      this._clearTimers();

      const wasActive =
        this._state === C.PLAYBACK_STATES.PLAYING ||
        this._state === C.PLAYBACK_STATES.LOADING;

      if (!wasActive) {
        this._state = C.PLAYBACK_STATES.IDLE;
        this._statusMessage = statusText || "Ready to play";
        this._plannedDurationSec = null;
        this._emit();
        return { ok: true };
      }

      this._isTransitioning = true;
      this._state = C.PLAYBACK_STATES.STOPPING;
      this._statusMessage = "STOPPING...";
      this._emit();

      await this._stopProvider();

      this._isTransitioning = false;
      this._state = C.PLAYBACK_STATES.IDLE;
      this._plannedDurationSec = null;
      this._errorMessage = "";
      this._statusMessage = statusText || (options.automatic ? "MUSIC STOPPED" : "STOPPED");
      this._emit();
      return { ok: true };
    }

    async handlePrimaryAction() {
      if (this._state === C.PLAYBACK_STATES.PLAYING || this._state === C.PLAYBACK_STATES.LOADING) {
        return this.stop("STOPPED");
      }
      if (this._state === C.PLAYBACK_STATES.STOPPING) {
        return { ok: false, ignored: true };
      }
      return this.play();
    }

    handleSongRemoved(songId) {
      this._failedSongIds.delete(songId);
      if (this._settings.specificSongId === songId) {
        this._settings.specificSongId = null;
      }
      if (this._currentSong && this._currentSong.id === songId) {
        this._currentSong = null;
        if (this._state === C.PLAYBACK_STATES.PLAYING || this._state === C.PLAYBACK_STATES.LOADING) {
          this.stop("Current song was removed.");
          return;
        }
      }
      this._emit();
    }

    recheckFailedSongs() {
      this._failedSongIds.clear();
      if (this.localProvider && this.localProvider.resetFailedAvailability) {
        this.localProvider.resetFailedAvailability();
      }
      this._emit();
    }

    notifyLibraryUpdated() {
      this._emit();
    }

    getSnapshot() {
      const counts = this._getCounts();
      const countdownVisible = Boolean(this._settings.countdownVisible);
      return {
        state: this._state,
        statusMessage: this._statusMessage,
        errorMessage: this._errorMessage,
        currentSong: this._currentSong ? Object.assign({}, this._currentSong) : null,
        lastSongId: this._lastSongId,
        roundId: this._roundId,
        settings: this.getSettings(),
        eligibleCount: counts.eligibleCount,
        localCount: counts.localCount,
        failedCount: this._failedSongIds.size,
        // Never leak the secret stopping duration into the UI snapshot when hidden
        remainingSec: (countdownVisible && this._state === C.PLAYBACK_STATES.PLAYING) ? this._remainingSec : null
      };
    }

    _emit() {
      if (this._onStateChange) {
        try {
          this._onStateChange(this.getSnapshot());
        } catch (err) {
          console.warn("[MusicChairController] State listener error:", err);
        }
      }
    }

    dispose() {
      this._disposed = true;
      this._roundId += 1;
      this._clearTimers();
      if (this.localProvider && typeof this.localProvider.dispose === "function") {
        this.localProvider.dispose();
      }
      this._onStateChange = null;
    }
  }

  root.MusicChairController = MusicChairController;
})(window);
