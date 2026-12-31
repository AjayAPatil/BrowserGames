/* ============================================================================
   Music Chair — LocalAudioProvider
   Manages local audio files selected by the user via File API + Blob URLs
   and plays them via a single HTMLAudioElement.
   Standard interface: initialize(), play(song, callbacks), stop(), getStatus(), dispose()
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.MusicChairConfig;

  function getFileExtension(name) {
    const parts = String(name || "").toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
  }

  function cleanDisplayTitle(filename) {
    const base = String(filename || "Local Audio").replace(/\.[^/.]+$/, "");
    return base.replace(/[_]+/g, " ").trim() || "Local Audio";
  }

  function isSupportedAudioFile(file) {
    if (!file) return false;
    const ext = getFileExtension(file.name);
    if (ext && C.SUPPORTED_EXTENSIONS.includes(ext)) return true;
    if (typeof file.type === "string" && file.type.startsWith("audio/")) return true;
    return false;
  }

  class LocalAudioProvider {
    constructor(options) {
      const opts = options || {};
      this.name = "local";
      this._songs = [];
      this._objectUrls = new Map();
      this._audio = null;
      this._activeSessionId = 0;
      this._activeSongId = null;
      this._status = "IDLE";
      this._lastError = null;
      this._listeners = [];
      this._probeAudios = new Set();
      this._onLibraryChange = typeof opts.onLibraryChange === "function" ? opts.onLibraryChange : null;
      this._nextId = 1;
    }

    async initialize() {
      if (!this._audio) {
        this._audio = new Audio();
        this._audio.preload = "auto";
        this._audio.crossOrigin = null;
      }
      return { ok: true };
    }

    _detachListeners() {
      if (!this._audio) {
        this._listeners = [];
        return;
      }
      while (this._listeners.length) {
        const entry = this._listeners.pop();
        try {
          this._audio.removeEventListener(entry.event, entry.handler);
        } catch (err) {
          // Ignore detach failure on disposed element
        }
      }
    }

    _emitLibraryChange() {
      if (this._onLibraryChange) {
        try {
          this._onLibraryChange(this.getSongs());
        } catch (err) {
          console.warn("[LocalAudioProvider] Library listener error:", err);
        }
      }
    }

    _createSongEntry(file, existingId) {
      const ext = getFileExtension(file.name).toUpperCase();
      const id = existingId || ("local_" + (this._nextId++));
      const objectUrl = URL.createObjectURL(file);
      this._objectUrls.set(id, objectUrl);

      const song = {
        id,
        title: cleanDisplayTitle(file.name),
        filename: file.name,
        artist: "My Device",
        album: ext ? ext + " Audio" : "Local File",
        category: "Local",
        thumbnail: "",
        source: "local",
        provider: "local",
        format: ext || (file.type || "audio"),
        mimeType: file.type || "",
        fileSize: Number(file.size) || 0,
        duration: null,
        availability: "available",
        availabilityReason: ""
      };

      this._probeMetadata(song, objectUrl);
      return song;
    }

    _probeMetadata(song, objectUrl) {
      if (!objectUrl) return;
      let probe;
      try {
        probe = new Audio();
      } catch (err) {
        return;
      }
      this._probeAudios.add(probe);
      let settled = false;

      const cleanup = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        probe.removeEventListener("loadedmetadata", onLoaded);
        probe.removeEventListener("error", onError);
        try {
          probe.removeAttribute("src");
          probe.load();
        } catch (err) {
          // Ignore
        }
        this._probeAudios.delete(probe);
      };

      const onLoaded = () => {
        const target = this._songs.find((s) => s.id === song.id);
        if (target && Number.isFinite(probe.duration) && probe.duration > 0) {
          target.duration = probe.duration;
          this._emitLibraryChange();
        }
        cleanup();
      };

      const onError = () => {
        const target = this._songs.find((s) => s.id === song.id);
        if (target && probe.error) {
          // MEDIA_ERR_SRC_NOT_SUPPORTED (4) or MEDIA_ERR_DECODE (3)
          if (probe.error.code === 3 || probe.error.code === 4) {
            target.availability = "unavailable";
            target.availabilityReason = "Unsupported or unreadable audio format";
            this._emitLibraryChange();
          }
        }
        cleanup();
      };

      const timer = setTimeout(cleanup, 6000);
      probe.preload = "metadata";
      probe.addEventListener("loadedmetadata", onLoaded);
      probe.addEventListener("error", onError);
      probe.src = objectUrl;
    }

    addFiles(fileList) {
      const files = Array.from(fileList || []);
      const added = [];
      const rejected = [];
      let limitReached = false;

      for (const file of files) {
        if (this._songs.length >= C.MAX_LOCAL_SONGS) {
          limitReached = true;
          rejected.push({
            filename: file.name || "Unknown file",
            reason: "Maximum of " + C.MAX_LOCAL_SONGS + " local songs reached."
          });
          continue;
        }
        if (!isSupportedAudioFile(file)) {
          rejected.push({
            filename: file.name || "Unknown file",
            reason: "Unsupported file format. Choose MP3, WAV, M4A, AAC, OGG, FLAC, or another browser-supported audio file."
          });
          continue;
        }
        const entry = this._createSongEntry(file);
        this._songs.push(entry);
        added.push(Object.assign({}, entry));
      }

      if (added.length > 0) {
        this._emitLibraryChange();
      }
      return { added, rejected, limitReached, total: this._songs.length };
    }

    replaceSong(songId, file) {
      const idx = this._songs.findIndex((s) => s.id === songId);
      if (idx === -1) {
        return { ok: false, error: "Song not found in local library." };
      }
      if (!isSupportedAudioFile(file)) {
        return {
          ok: false,
          error: "Unsupported file format. Choose MP3, WAV, M4A, AAC, OGG, or another browser-supported audio file."
        };
      }
      if (this._activeSongId === songId) {
        this.stop();
      }
      const oldUrl = this._objectUrls.get(songId);
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
        this._objectUrls.delete(songId);
      }
      const replacement = this._createSongEntry(file, songId);
      this._songs[idx] = replacement;
      this._emitLibraryChange();
      return { ok: true, song: Object.assign({}, replacement) };
    }

    removeSong(songId) {
      const idx = this._songs.findIndex((s) => s.id === songId);
      if (idx === -1) return { ok: false, wasActive: false };

      const wasActive = this._activeSongId === songId;
      if (wasActive) {
        this.stop();
      }
      const url = this._objectUrls.get(songId);
      if (url) {
        URL.revokeObjectURL(url);
        this._objectUrls.delete(songId);
      }
      this._songs.splice(idx, 1);
      this._emitLibraryChange();
      return { ok: true, wasActive };
    }

    clearAll() {
      this.stop();
      for (const url of this._objectUrls.values()) {
        URL.revokeObjectURL(url);
      }
      this._objectUrls.clear();
      this._songs = [];
      this._emitLibraryChange();
    }

    getSongs() {
      return this._songs.map((s) => Object.assign({}, s));
    }

    getSongById(songId) {
      const found = this._songs.find((s) => s.id === songId);
      return found ? Object.assign({}, found) : null;
    }

    markSongUnavailable(songId, reason) {
      const target = this._songs.find((s) => s.id === songId);
      if (!target) return;
      target.availability = "unavailable";
      target.availabilityReason = reason || "Unable to decode audio file";
      this._emitLibraryChange();
    }

    resetFailedAvailability() {
      let changed = false;
      for (const song of this._songs) {
        if (song.availability === "unavailable") {
          song.availability = "available";
          song.availabilityReason = "";
          changed = true;
        }
      }
      if (changed) this._emitLibraryChange();
    }

    async play(song, callbacks) {
      const cb = callbacks || {};
      const sessionId = cb.sessionId || Date.now();
      await this.initialize();
      await this.stop();

      const objectUrl = song && this._objectUrls.get(song.id);
      if (!song || !objectUrl) {
        this._status = "ERROR";
        const err = new Error("Local audio file is no longer available. Please select it again using LOAD MY SONGS.");
        this._lastError = err.message;
        if (cb.onError) cb.onError(err.message, { sessionId, songId: song && song.id, markUnavailable: true });
        return { ok: false, error: err.message };
      }

      this._activeSessionId = sessionId;
      this._activeSongId = song.id;
      this._status = "LOADING";
      this._lastError = null;

      const audio = this._audio;
      const isCurrent = () => this._activeSessionId === sessionId;

      const onPlaying = () => {
        if (!isCurrent()) return;
        this._status = "PLAYING";
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          const target = this._songs.find((s) => s.id === song.id);
          if (target && target.duration !== audio.duration) {
            target.duration = audio.duration;
            this._emitLibraryChange();
          }
        }
        if (cb.onPlaying) cb.onPlaying({ sessionId, songId: song.id, duration: audio.duration });
      };

      const onEnded = () => {
        if (!isCurrent()) return;
        this._detachListeners();
        this._activeSongId = null;
        this._status = "IDLE";
        if (cb.onEnded) cb.onEnded({ sessionId, songId: song.id });
      };

      const onError = () => {
        if (!isCurrent()) return;
        let msg = "This local audio file could not be decoded by your browser.";
        let markUnavailable = true;
        const code = audio.error ? audio.error.code : 0;
        if (code === 1) {
          msg = "Audio loading was interrupted.";
          markUnavailable = false;
        } else if (code === 2) {
          msg = "File reading failed. Re-select the song from your device.";
        } else if (code === 3) {
          msg = "Audio decoding failed. The file may be corrupted or unsupported.";
        } else if (code === 4) {
          msg = "Unsupported audio format for this browser.";
        }
        this._detachListeners();
        this._activeSongId = null;
        this._status = "ERROR";
        this._lastError = msg;
        if (markUnavailable) {
          this.markSongUnavailable(song.id, msg);
        }
        if (cb.onError) cb.onError(msg, { sessionId, songId: song.id, markUnavailable });
      };

      this._listeners.push(
        { event: "playing", handler: onPlaying },
        { event: "ended", handler: onEnded },
        { event: "error", handler: onError }
      );
      for (const entry of this._listeners) {
        audio.addEventListener(entry.event, entry.handler);
      }

      try {
        audio.src = objectUrl;
        audio.currentTime = 0;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === "function") {
          await playPromise;
        }
        if (!isCurrent()) {
          return { ok: false, aborted: true };
        }
        // In case the browser started playback before firing "playing"
        if (this._status === "LOADING" && !audio.paused) {
          onPlaying();
        }
        return { ok: true };
      } catch (err) {
        if (!isCurrent()) {
          return { ok: false, aborted: true };
        }
        const errName = err && err.name ? err.name : "";
        if (errName === "AbortError") {
          return { ok: false, aborted: true };
        }
        let msg = "Unable to play local audio file.";
        let markUnavailable = false;
        if (errName === "NotAllowedError") {
          msg = "Audio playback was blocked by the browser. Tap PLAY MUSIC again to allow playback.";
        } else if (errName === "NotSupportedError") {
          msg = "This audio format is not supported by your browser.";
          markUnavailable = true;
        } else if (err && err.message) {
          msg = err.message;
        }
        this._detachListeners();
        this._activeSongId = null;
        this._status = "ERROR";
        this._lastError = msg;
        if (markUnavailable) {
          this.markSongUnavailable(song.id, msg);
        }
        if (cb.onError) cb.onError(msg, { sessionId, songId: song.id, markUnavailable });
        return { ok: false, error: msg };
      }
    }

    async stop() {
      this._activeSessionId = 0;
      this._activeSongId = null;
      this._detachListeners();
      if (this._audio) {
        try {
          this._audio.pause();
          this._audio.currentTime = 0;
          this._audio.removeAttribute("src");
          this._audio.load();
        } catch (err) {
          // Safe cleanup on older mobile WebViews
        }
      }
      this._status = "IDLE";
      return { ok: true };
    }

    getStatus() {
      return {
        provider: this.name,
        status: this._status,
        activeSongId: this._activeSongId,
        songCount: this._songs.length,
        playableCount: this._songs.filter((s) => s.availability === "available").length,
        error: this._lastError
      };
    }

    dispose() {
      this.stop();
      for (const probe of Array.from(this._probeAudios)) {
        try {
          probe.pause();
          probe.removeAttribute("src");
          probe.load();
        } catch (err) {
          // Ignore
        }
      }
      this._probeAudios.clear();
      for (const url of this._objectUrls.values()) {
        URL.revokeObjectURL(url);
      }
      this._objectUrls.clear();
      this._songs = [];
      this._audio = null;
      this._onLibraryChange = null;
    }
  }

  root.LocalAudioProvider = LocalAudioProvider;
})(window);
