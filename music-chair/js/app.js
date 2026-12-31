/* ============================================================================
   Music Chair — Application UI Wiring (Local Device Audio Only)
   Connects DOM controls cleanly to LocalAudioProvider and MusicChairController.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.MusicChairConfig;
  const Storage = root.MusicChairStorage;

  const settings = Storage.loadSettings();
  let replaceTargetSongId = null;
  let lastLocalFeedbackTimer = null;

  const els = {
    app: document.getElementById("mc-app"),
    tabPlay: document.getElementById("tab-play"),
    tabLibrary: document.getElementById("tab-library"),
    panelPlay: document.getElementById("panel-play"),
    panelLibrary: document.getElementById("panel-library"),

    stateBadge: document.getElementById("state-badge"),
    mainBtn: document.getElementById("main-play-btn"),
    mainBtnIcon: document.getElementById("main-btn-icon"),
    mainBtnText: document.getElementById("main-btn-text"),
    countdownChip: document.getElementById("countdown-chip"),
    countdownValue: document.getElementById("countdown-value"),
    playingIndicator: document.getElementById("playing-indicator"),

    alertBanner: document.getElementById("alert-banner"),
    alertText: document.getElementById("alert-text"),
    alertLoadBtn: document.getElementById("alert-load-btn"),
    alertLibBtn: document.getElementById("alert-lib-btn"),

    nowTitle: document.getElementById("now-title"),
    nowArtist: document.getElementById("now-artist"),
    metaMode: document.getElementById("meta-mode"),
    metaAvailable: document.getElementById("meta-available"),
    metaTimer: document.getElementById("meta-timer"),

    quickLoadBtn: document.getElementById("quick-load-btn"),
    quickSettingsBtn: document.getElementById("quick-settings-btn"),

    localFilesInput: document.getElementById("local-files-input"),
    replaceFileInput: document.getElementById("replace-file-input"),
    loadLocalBtn: document.getElementById("load-local-btn"),
    recheckFailedBtn: document.getElementById("recheck-failed-btn"),
    clearLocalBtn: document.getElementById("clear-local-btn"),
    localCountLabel: document.getElementById("local-count-label"),
    localFeedback: document.getElementById("local-feedback"),
    localSongsList: document.getElementById("local-songs-list"),
    localEmpty: document.getElementById("local-empty"),

    modeButtons: Array.from(document.querySelectorAll(".mc-choice-btn[data-mode]")),
    timerModeButtons: Array.from(document.querySelectorAll(".mc-seg-btn[data-timer-mode]")),
    fixedTimerConfig: document.getElementById("fixed-timer-config"),
    presetButtons: Array.from(document.querySelectorAll(".mc-preset-btn[data-sec]")),
    customTimerInput: document.getElementById("custom-timer-input"),
    applyCustomTimerBtn: document.getElementById("apply-custom-timer-btn"),
    toggleCountdown: document.getElementById("toggle-countdown"),
    toggleAnimations: document.getElementById("toggle-animations")
  };

  function persist() {
    Storage.saveSettings(controller.getSettings());
  }

  function showTab(tabName) {
    const isPlay = tabName === "play";
    els.tabPlay.classList.toggle("is-active", isPlay);
    els.tabLibrary.classList.toggle("is-active", !isPlay);
    els.tabPlay.setAttribute("aria-selected", isPlay ? "true" : "false");
    els.tabLibrary.setAttribute("aria-selected", !isPlay ? "true" : "false");
    els.panelPlay.hidden = !isPlay;
    els.panelLibrary.hidden = isPlay;
    if (!isPlay) {
      renderLocalLibrary();
    }
  }

  function showLocalFeedback(message, kind) {
    clearTimeout(lastLocalFeedbackTimer);
    if (!message) {
      els.localFeedback.hidden = true;
      return;
    }
    els.localFeedback.textContent = message;
    els.localFeedback.className = "mc-inline-feedback" + (kind === "ok" ? " is-ok" : kind === "error" ? " is-error" : "");
    els.localFeedback.hidden = false;
    lastLocalFeedbackTimer = setTimeout(() => {
      els.localFeedback.hidden = true;
    }, 6500);
  }

  function renderSettingsControls(curSettings) {
    els.modeButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.mode === curSettings.playbackMode ? "true" : "false");
    });

    const isFixed = curSettings.timerMode === C.TIMER_MODES.FIXED;
    els.timerModeButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.timerMode === curSettings.timerMode ? "true" : "false");
    });
    els.fixedTimerConfig.hidden = !isFixed;
    els.customTimerInput.value = String(curSettings.fixedDurationSec);

    els.presetButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", Number(btn.dataset.sec) === curSettings.fixedDurationSec ? "true" : "false");
    });

    els.toggleCountdown.checked = Boolean(curSettings.countdownVisible);
    els.toggleAnimations.checked = Boolean(curSettings.animationsEnabled);
    els.app.classList.toggle("no-anim", !curSettings.animationsEnabled);
  }

  function renderLocalLibrary() {
    const songs = localProvider.getSongs();
    const curSettings = controller.getSettings();
    const hasFailed = songs.some((s) => s.availability === "unavailable");

    els.localCountLabel.textContent = songs.length + " / " + C.MAX_LOCAL_SONGS + " songs loaded";
    els.clearLocalBtn.hidden = songs.length === 0;
    els.recheckFailedBtn.hidden = !hasFailed;
    els.localEmpty.hidden = songs.length > 0;
    els.localSongsList.innerHTML = "";

    songs.forEach((song) => {
      const li = document.createElement("li");
      const isSelected = curSettings.playbackMode === C.PLAYBACK_MODES.SPECIFIC && curSettings.specificSongId === song.id;
      const isBad = song.availability === "unavailable";
      li.className = "mc-song-item" + (isSelected ? " is-selected" : "") + (isBad ? " is-unavailable" : "");

      const icon = document.createElement("div");
      icon.className = "mc-local-badge-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "\u266B";

      const meta = document.createElement("div");
      meta.className = "mc-song-meta";
      const title = document.createElement("p");
      title.className = "mc-song-title";
      title.textContent = song.title;
      title.title = song.filename || song.title;

      const sub = document.createElement("p");
      sub.className = "mc-song-sub";
      const dur = song.duration ? C.formatDuration(song.duration) : "Duration loading\u2026";
      sub.textContent = (song.filename || song.title) + " \u2022 " + dur;

      const tags = document.createElement("div");
      tags.className = "mc-song-tags";
      const fmtTag = document.createElement("span");
      fmtTag.className = "mc-tag";
      fmtTag.textContent = song.format || "AUDIO";
      tags.appendChild(fmtTag);

      const avTag = document.createElement("span");
      avTag.className = "mc-tag " + (isBad ? "is-bad" : "is-ok");
      avTag.textContent = isBad ? (song.availabilityReason || "Unplayable") : "Offline Ready";
      tags.appendChild(avTag);

      meta.appendChild(title);
      meta.appendChild(sub);
      meta.appendChild(tags);

      const actions = document.createElement("div");
      actions.className = "mc-song-actions";

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "mc-icon-btn" + (isSelected ? " is-selected" : "");
      selectBtn.textContent = isSelected ? "Selected" : "Select";
      selectBtn.disabled = isBad;
      selectBtn.addEventListener("click", () => {
        controller.updateSettings({
          playbackMode: C.PLAYBACK_MODES.SPECIFIC,
          specificSongId: song.id
        });
        persist();
        renderLocalLibrary();
        showTab("play");
      });

      const replaceBtn = document.createElement("button");
      replaceBtn.type = "button";
      replaceBtn.className = "mc-icon-btn";
      replaceBtn.textContent = "Replace";
      replaceBtn.addEventListener("click", () => {
        replaceTargetSongId = song.id;
        els.replaceFileInput.value = "";
        els.replaceFileInput.click();
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "mc-icon-btn is-danger";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        const res = localProvider.removeSong(song.id);
        if (res.ok) {
          controller.handleSongRemoved(song.id);
          persist();
          showLocalFeedback(`Removed "${song.title}".`, "ok");
        }
      });

      actions.appendChild(selectBtn);
      actions.appendChild(replaceBtn);
      actions.appendChild(removeBtn);

      li.appendChild(icon);
      li.appendChild(meta);
      li.appendChild(actions);
      els.localSongsList.appendChild(li);
    });
  }

  function renderSnapshot(snap) {
    const S = C.PLAYBACK_STATES;
    const isPlaying = snap.state === S.PLAYING;
    const isLoading = snap.state === S.LOADING;
    const isStopping = snap.state === S.STOPPING;
    const isError = snap.state === S.ERROR;
    const isStoppedMsg = snap.state === S.IDLE && (
      snap.statusMessage === "MUSIC STOPPED" ||
      snap.statusMessage === "STOPPED" ||
      snap.statusMessage === "SONG ENDED"
    );

    els.app.classList.toggle("is-playing", isPlaying);
    renderSettingsControls(snap.settings);

    // State badge
    let badgeClass = "mc-state-badge ";
    if (isPlaying) badgeClass += "state-playing";
    else if (isLoading) badgeClass += "state-loading";
    else if (isStopping) badgeClass += "state-stopping";
    else if (isError) badgeClass += "state-error";
    else if (isStoppedMsg) badgeClass += "state-stopped";
    else badgeClass += "state-idle";
    els.stateBadge.className = badgeClass;
    els.stateBadge.textContent = snap.statusMessage === "Ready to play" ? "READY" : snap.statusMessage;

    // Prominent central button
    let btnClass = "mc-main-btn ";
    if (isPlaying) {
      btnClass += "state-playing";
      els.mainBtnIcon.textContent = "\u25A0";
      els.mainBtnText.textContent = "STOP MUSIC";
      els.mainBtn.disabled = false;
    } else if (isLoading) {
      btnClass += "state-loading";
      els.mainBtnIcon.textContent = "\u23F3";
      els.mainBtnText.textContent = "LOADING...";
      els.mainBtn.disabled = false;
    } else if (isStopping) {
      btnClass += "state-stopping";
      els.mainBtnIcon.textContent = "\u25A0";
      els.mainBtnText.textContent = "STOPPING...";
      els.mainBtn.disabled = true;
    } else {
      btnClass += "state-idle";
      els.mainBtnIcon.textContent = "\u25B6";
      els.mainBtnText.textContent = "PLAY MUSIC";
      els.mainBtn.disabled = false;
    }
    els.mainBtn.className = btnClass;

    // Countdown visibility (never revealed when hidden)
    if (isPlaying && snap.settings.countdownVisible && Number.isFinite(snap.remainingSec)) {
      els.countdownChip.hidden = false;
      els.countdownValue.textContent = C.formatDuration(snap.remainingSec);
    } else {
      els.countdownChip.hidden = true;
    }
    els.playingIndicator.hidden = !isPlaying;

    // Now Playing info
    if (snap.currentSong) {
      els.nowTitle.textContent = snap.currentSong.title;
      els.nowArtist.textContent = snap.currentSong.filename || "My Device";
    } else if (snap.settings.playbackMode === C.PLAYBACK_MODES.SPECIFIC && snap.settings.specificSongId) {
      const picked = localProvider.getSongById(snap.settings.specificSongId);
      if (picked) {
        els.nowTitle.textContent = picked.title;
        els.nowArtist.textContent = "Selected: " + (picked.filename || "My Device");
      } else {
        els.nowTitle.textContent = "No song selected";
        els.nowArtist.textContent = "Pick a song in My Songs & Settings";
      }
    } else if (snap.localCount === 0) {
      els.nowTitle.textContent = "Load songs from your device to begin";
      els.nowArtist.textContent = "Tap LOAD MY SONGS below (up to 10 songs)";
    } else {
      els.nowTitle.textContent = isStoppedMsg ? snap.statusMessage : "Press PLAY MUSIC to start";
      els.nowArtist.textContent = snap.eligibleCount > 0
        ? snap.eligibleCount + " playable song" + (snap.eligibleCount === 1 ? "" : "s") + " ready"
        : "No playable songs available right now";
    }

    // Meta grid
    els.metaMode.textContent = C.MODE_LABELS[snap.settings.playbackMode] || "Random Song";
    els.metaAvailable.textContent = String(snap.eligibleCount);
    els.metaTimer.textContent = snap.settings.timerMode === C.TIMER_MODES.FIXED
      ? "Fixed (" + snap.settings.fixedDurationSec + "s)"
      : "Random (5\u2013120s)";

    // Error banner
    if (isError && snap.errorMessage) {
      els.alertBanner.hidden = false;
      els.alertText.textContent = snap.errorMessage;
    } else {
      els.alertBanner.hidden = true;
    }
  }

  // Instantiate local audio provider
  const localProvider = new root.LocalAudioProvider({
    onLibraryChange: () => {
      renderLocalLibrary();
      controller.notifyLibraryUpdated();
    }
  });

  // Instantiate central controller
  const controller = new root.MusicChairController({
    localProvider,
    settings,
    onStateChange: renderSnapshot
  });

  // Wire UI Events
  els.tabPlay.addEventListener("click", () => showTab("play"));
  els.tabLibrary.addEventListener("click", () => showTab("library"));
  els.quickSettingsBtn.addEventListener("click", () => showTab("library"));
  els.alertLibBtn.addEventListener("click", () => showTab("library"));

  function triggerLocalPicker() {
    els.localFilesInput.value = "";
    els.localFilesInput.click();
  }

  els.quickLoadBtn.addEventListener("click", triggerLocalPicker);
  els.alertLoadBtn.addEventListener("click", triggerLocalPicker);
  els.loadLocalBtn.addEventListener("click", triggerLocalPicker);

  els.localFilesInput.addEventListener("change", () => {
    const files = els.localFilesInput.files;
    if (!files || files.length === 0) return;
    const res = localProvider.addFiles(files);
    const parts = [];
    if (res.added.length > 0) {
      parts.push("Added " + res.added.length + " song" + (res.added.length === 1 ? "" : "s") + ".");
    }
    if (res.limitReached) {
      parts.push("Maximum limit of " + C.MAX_LOCAL_SONGS + " local songs reached.");
    }
    if (res.rejected.length > 0) {
      const bad = res.rejected.filter((r) => !/Maximum of/.test(r.reason));
      if (bad.length > 0) {
        parts.push("Skipped " + bad.length + " unsupported file" + (bad.length === 1 ? "" : "s") + ".");
      }
    }
    showLocalFeedback(parts.join(" "), res.added.length > 0 ? (res.rejected.length > 0 ? "" : "ok") : "error");
    renderLocalLibrary();
    controller.notifyLibraryUpdated();
  });

  els.replaceFileInput.addEventListener("change", () => {
    const file = els.replaceFileInput.files && els.replaceFileInput.files[0];
    const targetId = replaceTargetSongId;
    replaceTargetSongId = null;
    if (!file || !targetId) return;
    const res = localProvider.replaceSong(targetId, file);
    if (res.ok) {
      controller.notifyLibraryUpdated();
      showLocalFeedback(`Replaced song with "${res.song.title}".`, "ok");
    } else {
      showLocalFeedback(res.error || "Could not replace song.", "error");
    }
    renderLocalLibrary();
  });

  els.recheckFailedBtn.addEventListener("click", () => {
    controller.recheckFailedSongs();
    renderLocalLibrary();
  });

  els.clearLocalBtn.addEventListener("click", () => {
    const cur = controller.getSnapshot().currentSong;
    localProvider.clearAll();
    if (cur) {
      controller.handleSongRemoved(cur.id);
    } else {
      controller.notifyLibraryUpdated();
    }
    showLocalFeedback("Cleared all local songs.", "ok");
  });

  // Main PLAY/STOP button
  els.mainBtn.addEventListener("click", () => {
    controller.handlePrimaryAction();
  });

  // Keyboard support: Space when focus is on body toggles Play/Stop
  document.addEventListener("keydown", (ev) => {
    if (ev.key === " " && ev.target === document.body) {
      ev.preventDefault();
      controller.handlePrimaryAction();
    }
  });

  // Selection mode buttons
  els.modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      controller.updateSettings({ playbackMode: btn.dataset.mode });
      persist();
      renderLocalLibrary();
    });
  });

  // Timer mode buttons
  els.timerModeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      controller.updateSettings({ timerMode: btn.dataset.timerMode });
      persist();
    });
  });

  // Preset duration chips
  els.presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sec = C.clampTimerSec(btn.dataset.sec, 30);
      controller.updateSettings({ timerMode: C.TIMER_MODES.FIXED, fixedDurationSec: sec });
      persist();
    });
  });

  // Custom duration apply
  els.applyCustomTimerBtn.addEventListener("click", () => {
    const sec = C.clampTimerSec(els.customTimerInput.value, 30);
    els.customTimerInput.value = String(sec);
    controller.updateSettings({ timerMode: C.TIMER_MODES.FIXED, fixedDurationSec: sec });
    persist();
  });

  els.customTimerInput.addEventListener("change", () => {
    const sec = C.clampTimerSec(els.customTimerInput.value, 30);
    els.customTimerInput.value = String(sec);
    controller.updateSettings({ fixedDurationSec: sec });
    persist();
  });

  // Toggles
  els.toggleCountdown.addEventListener("change", () => {
    controller.updateSettings({ countdownVisible: els.toggleCountdown.checked });
    persist();
  });

  els.toggleAnimations.addEventListener("change", () => {
    controller.updateSettings({ animationsEnabled: els.toggleAnimations.checked });
    persist();
  });

  // Clean up Blob URLs on page unload
  window.addEventListener("beforeunload", () => {
    controller.dispose();
  });

  // Initial render
  renderLocalLibrary();
  renderSnapshot(controller.getSnapshot());

  // Service worker registration (subpath-safe)
  if (
    "serviceWorker" in navigator &&
    (window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", () => {
      if (root.GPG && root.GPG.registerSW) {
        root.GPG.registerSW("./service-worker.js", "./");
      } else {
        navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch((err) => {
          console.warn("[Music Chair] Service worker registration failed:", err);
        });
      }
    });
  }

  root.MusicChairApp = {
    controller,
    localProvider,
    showTab
  };
})(window);
