/* ============================================================================
   Dice Roll — Application Controller
   Coordinates 3D CSS dice animations, 4 game modes, customisation modal,
   roll history, statistics persistence, audio, and keyboard accessibility.
   ============================================================================ */
(function () {
  "use strict";

  const C = window.DiceRollConfig;
  const Storage = window.DiceRollStorage;
  const AudioFX = window.DiceRollAudio;
  const Engine = window.DiceRollEngine;

  // Application State
  let prefs = Storage.loadPrefs();
  let stats = Storage.loadStats();
  let isRolling = false;
  let hasRolled = false;
  let lastValues = [];
  let diceNodes = []; // [{ slot, cube, badge, rotation: { x, y }, face }]
  let autoTimerId = null;
  let autoRunning = false;
  let autoRollCount = 0;
  let rollFinishTimer = null;
  let modalFocusTrapCleanup = null;

  // DOM Elements
  const $ = (id) => document.getElementById(id);
  const elHtml = document.documentElement;
  const elApp = $("dr-app");
  const elArena = $("dice-arena");
  const elHeaderModePill = $("header-mode-pill");
  const elSoundBtn = $("sound-toggle-btn");
  const elSoundIcon = $("sound-icon");
  const elSoundLabel = $("sound-label");
  const elFullscreenBtn = $("fullscreen-toggle-btn");
  const elFullscreenIcon = $("fullscreen-icon");
  const elFullscreenLabel = $("fullscreen-label");
  const elSettingsOpen = $("settings-open-btn");
  const elSettingsModal = $("settings-modal");
  const elSettingsClose = $("settings-close-btn");
  const elSettingsDone = $("settings-done-btn");

  const elModeContinuous = $("mode-bar-continuous");
  const elModeTarget = $("mode-bar-target");
  const elModeRelax = $("mode-bar-relax");
  const elAutoStart = $("auto-start-btn");
  const elAutoStop = $("auto-stop-btn");
  const elAutoCount = $("auto-roll-count");
  const elTargetHits = $("target-hits");
  const elTargetMisses = $("target-misses");
  const elTargetFeedback = $("target-feedback");

  const elResultKicker = $("result-kicker");
  const elResultValue = $("result-value");
  const elSummaryGrid = $("summary-grid");
  const elSummaryTotal = $("summary-total");
  const elSummaryHigh = $("summary-high");
  const elSummaryLow = $("summary-low");
  const elIndPills = $("individual-pills");

  const elRollBtn = $("roll-btn");
  const elRollBtnText = $("roll-btn-text");
  const elRollAgainBtn = $("roll-again-btn");
  const elResetRoundBtn = $("reset-round-btn");
  const elResetStatsBtn = $("reset-stats-btn");

  const elTabHistory = $("tab-history");
  const elTabStats = $("tab-stats");
  const elPanelHistory = $("panel-history");
  const elPanelStats = $("panel-stats");
  const elHistoryCountBadge = $("history-count-badge");
  const elHistoryEmpty = $("history-empty");
  const elHistoryList = $("history-list");
  const elStatTotalRolls = $("stat-total-rolls");
  const elStatTotalDice = $("stat-total-dice");
  const elStatMostFreq = $("stat-most-frequent");
  const elFreqChart = $("freq-chart");
  const elStatsPanel = $("stats-panel");
  const elStatsSection = $("stats-section");

  const elPresetGrid = $("preset-grid");
  const elThemeGrid = $("theme-grid");
  const elDiceColorInput = $("dice-color-input");
  const elDiceColorHex = $("dice-color-hex");
  const elDotColorInput = $("dot-color-input");
  const elDotColorHex = $("dot-color-hex");
  const elSettingsSound = $("settings-sound-toggle");
  const elSettingsVib = $("settings-vibration-toggle");
  const elSrAnnouncer = $("sr-announcer");

  function prefersReducedMotion() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (err) {
      return false;
    }
  }

  function announce(msg) {
    if (!elSrAnnouncer) return;
    elSrAnnouncer.textContent = "";
    setTimeout(() => {
      elSrAnnouncer.textContent = msg;
    }, 20);
  }

  function getCurrentDurationMs() {
    if (prefersReducedMotion()) return 80;
    const speedCfg = C.SPEED_SETTINGS[prefs.speed] || C.SPEED_SETTINGS.normal;
    return prefs.mode === "relax" ? Math.round(speedCfg.durationMs * 1.15) : speedCfg.durationMs;
  }

  /* --------------------------------------------------------------------------
     Theme, Colours & Preferences Application
     -------------------------------------------------------------------------- */
  function applyVisualPrefs() {
    elHtml.setAttribute("data-theme", prefs.bgTheme);
    const derived = Engine.deriveDiceColors(prefs.diceColor);
    const rootStyle = elHtml.style;
    rootStyle.setProperty("--die-face", derived.face);
    rootStyle.setProperty("--die-face-alt", derived.faceAlt);
    rootStyle.setProperty("--die-edge", derived.edge);
    rootStyle.setProperty("--die-border", derived.border);
    rootStyle.setProperty("--die-dot", prefs.dotColor);
    rootStyle.setProperty("--roll-duration", getCurrentDurationMs() + "ms");

    // Sound UI
    AudioFX.setEnabled(prefs.soundEnabled);
    AudioFX.setVibrationEnabled(prefs.vibrationEnabled);
    elSoundBtn.setAttribute("aria-pressed", prefs.soundEnabled ? "true" : "false");
    elSoundBtn.setAttribute("aria-label", prefs.soundEnabled ? "Mute sound" : "Unmute sound");
    elSoundIcon.innerHTML = prefs.soundEnabled ? "&#128266;" : "&#128263;";
    elSoundLabel.textContent = prefs.soundEnabled ? "Sound" : "Muted";
    elSettingsSound.checked = prefs.soundEnabled;
    elSettingsVib.checked = prefs.vibrationEnabled;

    // Color pickers
    elDiceColorInput.value = prefs.diceColor;
    elDiceColorHex.textContent = prefs.diceColor.toUpperCase();
    elDotColorInput.value = prefs.dotColor;
    elDotColorHex.textContent = prefs.dotColor.toUpperCase();

    // Dice count buttons (both main controls and modal)
    document.querySelectorAll(".dr-count-btn").forEach((btn) => {
      const n = Number(btn.getAttribute("data-dice-count"));
      btn.setAttribute("aria-pressed", n === prefs.diceCount ? "true" : "false");
    });

    // Mode buttons
    const modeObj = C.MODES.find((m) => m.id === prefs.mode) || C.MODES[0];
    elHeaderModePill.textContent = modeObj.label;
    document.querySelectorAll(".dr-mode-card").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-mode") === prefs.mode ? "true" : "false");
    });

    // Mode inline bars
    elModeContinuous.hidden = prefs.mode !== "continuous";
    elModeTarget.hidden = prefs.mode !== "target";
    elModeRelax.hidden = prefs.mode !== "relax";
    if (prefs.mode !== "target") {
      elTargetFeedback.hidden = true;
    }

    // Relax mode hides stats pressure cleanly and expands stage to full screen
    elApp.setAttribute("data-mode", prefs.mode);
    elStatsPanel.hidden = prefs.mode === "relax";
    if (elStatsSection) elStatsSection.hidden = prefs.mode === "relax";

    // Continuous interval buttons
    document.querySelectorAll("[data-interval]").forEach((btn) => {
      const sec = Number(btn.getAttribute("data-interval"));
      btn.setAttribute("aria-pressed", sec === prefs.continuousIntervalSec ? "true" : "false");
    });

    // Target number buttons
    document.querySelectorAll(".dr-target-btn").forEach((btn) => {
      const n = Number(btn.getAttribute("data-target"));
      btn.setAttribute("aria-pressed", n === prefs.targetNumber ? "true" : "false");
    });

    // Speed buttons
    document.querySelectorAll(".dr-speed-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-speed") === prefs.speed ? "true" : "false");
    });

    // Preset highlights
    elPresetGrid.querySelectorAll(".dr-preset-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-preset") === prefs.presetId ? "true" : "false");
    });

    // Theme highlights
    elThemeGrid.querySelectorAll(".dr-theme-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-theme-id") === prefs.bgTheme ? "true" : "false");
    });

    updateTargetCounters();
  }

  function persistPrefs() {
    Storage.savePrefs(prefs);
  }

  /* --------------------------------------------------------------------------
     3D Dice DOM Creation
     -------------------------------------------------------------------------- */
  function buildFaceElement(faceValue) {
    const face = document.createElement("div");
    face.className = "die-face die-face-" + faceValue;
    face.setAttribute("data-face", String(faceValue));
    const pipPositions = C.PIP_PATTERNS[faceValue] || [];

    // Fill 3x3 grid cells; place pips on authentic positions
    for (let cell = 1; cell <= 9; cell++) {
      const cellEl = document.createElement("span");
      if (pipPositions.includes(cell)) {
        cellEl.className = "die-pip";
      }
      face.appendChild(cellEl);
    }
    return face;
  }

  function renderDicePool(initialValues) {
    elArena.setAttribute("data-count", String(prefs.diceCount));
    elArena.innerHTML = "";
    diceNodes = [];

    for (let i = 0; i < prefs.diceCount; i++) {
      const startFace = initialValues && initialValues[i] ? initialValues[i] : ((i % 6) + 1);
      const baseRot = C.FACE_ROTATIONS[startFace] || C.FACE_ROTATIONS[1];

      const slot = document.createElement("div");
      slot.className = "die-slot" + (hasRolled ? " has-result" : "");
      slot.setAttribute("data-die-index", String(i));
      slot.setAttribute("aria-label", "Die " + (i + 1) + (hasRolled ? " showing " + startFace : ""));

      const badge = document.createElement("span");
      badge.className = "die-badge";
      badge.textContent = String(startFace);

      const bounce = document.createElement("div");
      bounce.className = "die-bounce";

      const cube = document.createElement("div");
      cube.className = "die-cube";
      cube.style.transform = "rotateX(" + baseRot.x + "deg) rotateY(" + baseRot.y + "deg)";

      for (let f = 1; f <= 6; f++) {
        cube.appendChild(buildFaceElement(f));
      }

      bounce.appendChild(cube);
      slot.appendChild(badge);
      slot.appendChild(bounce);
      elArena.appendChild(slot);

      diceNodes.push({
        slot,
        cube,
        badge,
        rotation: { x: baseRot.x, y: baseRot.y },
        face: startFace
      });
    }
  }

  /* --------------------------------------------------------------------------
     Rolling Logic & Animation
     -------------------------------------------------------------------------- */
  function setRollingUiState(active) {
    isRolling = active;
    elRollBtn.disabled = active;
    elRollAgainBtn.disabled = active;
    elRollBtnText.textContent = active ? "ROLLING..." : "ROLL";
    elArena.setAttribute("aria-busy", active ? "true" : "false");
  }

  function triggerRoll() {
    if (isRolling) return;
    AudioFX.unlock();

    const values = Engine.rollDiceSet(prefs.diceCount);
    const durationMs = getCurrentDurationMs();
    const speedCfg = C.SPEED_SETTINGS[prefs.speed] || C.SPEED_SETTINGS.normal;
    const isRelax = prefs.mode === "relax";
    const spinCount = prefersReducedMotion() ? 0 : (isRelax ? 1 : speedCfg.spins);

    elHtml.style.setProperty("--roll-duration", durationMs + "ms");
    setRollingUiState(true);
    elTargetFeedback.hidden = true;

    // Clear previous match highlights
    diceNodes.forEach((node) => {
      node.slot.classList.remove("is-target-match", "is-rolling", "is-relax");
    });

    // Force reflow so CSS keyframe restarts cleanly on every roll
    void elArena.offsetWidth;

    AudioFX.playRollSequence(durationMs, prefs.diceCount, isRelax);

    // Animate each die independently with slight random stagger
    for (let i = 0; i < diceNodes.length; i++) {
      const node = diceNodes[i];
      const face = values[i];
      node.face = face;
      node.slot.classList.add("is-rolling");
      if (isRelax) node.slot.classList.add("is-relax");

      if (prefersReducedMotion()) {
        const base = C.FACE_ROTATIONS[face];
        node.rotation = { x: base.x, y: base.y };
        node.cube.style.transform = "rotateX(" + base.x + "deg) rotateY(" + base.y + "deg)";
      } else {
        const nextRot = Engine.computeNextRotation(node.rotation, face, spinCount);
        node.rotation = nextRot;
        // Slight per-die timing feel
        const stagger = i * 35;
        node.cube.style.transitionDelay = stagger + "ms";
        node.cube.style.transform = "rotateX(" + nextRot.x + "deg) rotateY(" + nextRot.y + "deg)";
      }
    }

    const totalWait = durationMs + (prefersReducedMotion() ? 20 : (diceNodes.length - 1) * 35 + 40);
    if (rollFinishTimer) clearTimeout(rollFinishTimer);
    rollFinishTimer = setTimeout(() => {
      rollFinishTimer = null;
      finishRoll(values);
    }, totalWait);
  }

  function finishRoll(values) {
    hasRolled = true;
    lastValues = values.slice();
    const isRelax = prefs.mode === "relax";

    AudioFX.playStopSound(values.length, isRelax);

    const summary = Engine.summarizeRoll(values);
    const targetResult = prefs.mode === "target" ? Engine.checkTarget(values, prefs.targetNumber) : null;

    // Update dice settled state & badges
    diceNodes.forEach((node, idx) => {
      const v = values[idx];
      node.slot.classList.remove("is-rolling", "is-relax");
      node.slot.classList.add("has-result");
      node.cube.style.transitionDelay = "0ms";
      node.badge.textContent = String(v);
      node.slot.setAttribute("data-face-result", String(v));
      node.slot.setAttribute("aria-label", "Die " + (idx + 1) + " rolled " + v);
      if (targetResult && v === targetResult.target) {
        node.slot.classList.add("is-target-match");
      }
    });

    // Update result readout
    if (values.length === 1) {
      elResultKicker.textContent = isRelax ? "You Rolled" : "Result";
      elResultValue.textContent = String(values[0]);
      elSummaryGrid.hidden = true;
      elIndPills.hidden = true;
    } else {
      elResultKicker.textContent = values.length + " Dice Rolled";
      elResultValue.textContent = String(summary.total);
      elSummaryGrid.hidden = isRelax;
      elSummaryTotal.textContent = String(summary.total);
      elSummaryHigh.textContent = String(summary.max);
      elSummaryLow.textContent = String(summary.min);

      elIndPills.hidden = false;
      elIndPills.innerHTML = "";
      values.forEach((v, idx) => {
        const pill = document.createElement("span");
        pill.className = "dr-ind-pill" + (targetResult && v === targetResult.target ? " is-match" : "");
        pill.textContent = String(v);
        pill.title = "Die " + (idx + 1) + ": " + v;
        elIndPills.appendChild(pill);
      });
    }

    // Mode-specific updates
    if (prefs.mode === "continuous") {
      autoRollCount += 1;
      elAutoCount.textContent = String(autoRollCount);
    }

    if (prefs.mode === "target" && targetResult) {
      AudioFX.playTargetChime(targetResult.matched);
      elTargetFeedback.hidden = false;
      elTargetFeedback.className = "dr-target-feedback " + (targetResult.matched ? "is-hit" : "is-miss");
      if (targetResult.matched) {
        const times = targetResult.matchCount === 1 ? "1 match" : targetResult.matchCount + " matches";
        elTargetFeedback.textContent = "Target " + targetResult.target + " matched! (" + times + ")";
      } else {
        elTargetFeedback.textContent = "No " + targetResult.target + " this roll — try again!";
      }
    }

    // Record history & statistics (skip counting scores in Relax Mode? Actually prompt says
    // Relax Mode has no scores/time limits/pressure; keeping stats hidden in Relax Mode avoids pressure!)
    if (!isRelax) {
      const recorded = Engine.recordRollStats(stats, values, {
        mode: prefs.mode,
        targetNumber: prefs.targetNumber
      });
      stats = recorded.stats;
      Storage.saveStats(stats);
      renderHistory();
      renderStats();
      updateTargetCounters();
    }

    setRollingUiState(false);
    announce(
      values.length === 1
        ? "Rolled " + values[0]
        : "Rolled " + values.join(", ") + ". Total " + summary.total + "."
    );
  }

  /* --------------------------------------------------------------------------
     Continuous Auto-Roll Mode
     -------------------------------------------------------------------------- */
  function startContinuous() {
    if (autoRunning) return;
    autoRunning = true;
    elAutoStart.hidden = true;
    elAutoStop.hidden = false;
    elAutoStart.setAttribute("aria-pressed", "true");

    // Roll immediately on Start, then repeat on selected interval
    triggerRoll();
    const intervalMs = Math.max(1000, prefs.continuousIntervalSec * 1000);
    autoTimerId = setInterval(() => {
      if (!autoRunning) return;
      if (!isRolling) {
        triggerRoll();
      }
    }, intervalMs);
  }

  function stopContinuous() {
    autoRunning = false;
    if (autoTimerId) {
      clearInterval(autoTimerId);
      autoTimerId = null;
    }
    elAutoStart.hidden = false;
    elAutoStop.hidden = true;
    elAutoStart.setAttribute("aria-pressed", "false");
  }

  /* --------------------------------------------------------------------------
     Reset Actions
     -------------------------------------------------------------------------- */
  function resetCurrentRound() {
    stopContinuous();
    if (rollFinishTimer) {
      clearTimeout(rollFinishTimer);
      rollFinishTimer = null;
    }
    AudioFX.clearScheduled();
    setRollingUiState(false);
    hasRolled = false;
    lastValues = [];
    autoRollCount = 0;
    elAutoCount.textContent = "0";
    elTargetFeedback.hidden = true;
    elResultKicker.textContent = "Ready to Roll";
    elResultValue.innerHTML = "&mdash;";
    elSummaryGrid.hidden = true;
    elIndPills.hidden = true;
    elIndPills.innerHTML = "";
    renderDicePool();
    announce("Dice reset.");
  }

  function resetStatistics() {
    stats = Storage.createEmptyStats();
    Storage.saveStats(stats);
    autoRollCount = 0;
    elAutoCount.textContent = "0";
    elTargetFeedback.hidden = true;
    renderHistory();
    renderStats();
    updateTargetCounters();
    announce("Statistics and roll history cleared.");
  }

  /* --------------------------------------------------------------------------
     Rendering History, Stats & Target Counters
     -------------------------------------------------------------------------- */
  function updateTargetCounters() {
    elTargetHits.textContent = String(stats.targetStats ? stats.targetStats.hits : 0);
    elTargetMisses.textContent = String(stats.targetStats ? stats.targetStats.misses : 0);
  }

  function renderHistory() {
    const list = stats.history || [];
    elHistoryCountBadge.textContent = String(list.length);
    elHistoryEmpty.hidden = list.length > 0;
    elHistoryList.innerHTML = "";

    list.forEach((entry, idx) => {
      const li = document.createElement("li");
      li.className = "dr-history-item";

      const left = document.createElement("div");
      left.className = "dr-history-left";

      const indexSpan = document.createElement("span");
      indexSpan.className = "dr-history-idx";
      indexSpan.textContent = "#" + (stats.totalRolls - idx > 0 ? stats.totalRolls - idx : list.length - idx);
      left.appendChild(indexSpan);

      const diceWrap = document.createElement("div");
      diceWrap.className = "dr-history-dice";
      entry.values.forEach((v) => {
        const dieSpan = document.createElement("span");
        dieSpan.className = "dr-mini-die" + (entry.target && v === entry.target ? " is-target-hit" : "");
        dieSpan.textContent = String(v);
        diceWrap.appendChild(dieSpan);
      });
      left.appendChild(diceWrap);

      const totalSpan = document.createElement("span");
      totalSpan.className = "dr-history-total";
      totalSpan.textContent = entry.values.length > 1 ? "Total: " + entry.total : "Face: " + entry.total;

      li.appendChild(left);
      li.appendChild(totalSpan);
      elHistoryList.appendChild(li);
    });
  }

  function renderStats() {
    elStatTotalRolls.textContent = String(stats.totalRolls);
    elStatTotalDice.textContent = String(stats.totalDiceRolled);

    const most = Engine.getMostFrequent(stats.frequencies);
    if (most.count === 0) {
      elStatMostFreq.innerHTML = "&mdash;";
    } else {
      elStatMostFreq.textContent = most.faces.join(", ") + " (" + most.count + ")";
    }

    elFreqChart.innerHTML = "";
    const totalDice = Math.max(1, stats.totalDiceRolled);
    const maxFreq = Math.max(1, most.count);

    for (let f = 1; f <= 6; f++) {
      const count = Number(stats.frequencies[f]) || 0;
      const pct = stats.totalDiceRolled > 0 ? Math.round((count / totalDice) * 100) : 0;
      const barWidth = stats.totalDiceRolled > 0 ? Math.round((count / maxFreq) * 100) : 0;
      const isTop = most.count > 0 && most.faces.includes(f);

      const row = document.createElement("div");
      row.className = "dr-freq-row" + (isTop ? " is-top" : "");

      const faceLabel = document.createElement("span");
      faceLabel.className = "dr-freq-face";
      faceLabel.textContent = String(f);

      const track = document.createElement("div");
      track.className = "dr-freq-track";
      const bar = document.createElement("div");
      bar.className = "dr-freq-bar";
      bar.style.width = barWidth + "%";
      track.appendChild(bar);

      const val = document.createElement("span");
      val.className = "dr-freq-val";
      val.textContent = count + " (" + pct + "%)";

      row.appendChild(faceLabel);
      row.appendChild(track);
      row.appendChild(val);
      elFreqChart.appendChild(row);
    }
  }

  /* --------------------------------------------------------------------------
     Settings Modal (Presets & Theme Swatches)
     -------------------------------------------------------------------------- */
  function buildPresetAndThemeButtons() {
    elPresetGrid.innerHTML = "";
    C.DICE_PRESETS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dr-preset-btn";
      btn.setAttribute("data-preset", p.id);
      btn.setAttribute("aria-pressed", prefs.presetId === p.id ? "true" : "false");

      const swatch = document.createElement("span");
      swatch.className = "dr-preset-swatch";
      swatch.style.background = p.diceColor;
      const dot = document.createElement("span");
      dot.className = "dr-preset-dot";
      dot.style.background = p.dotColor;
      swatch.appendChild(dot);

      const label = document.createElement("span");
      label.textContent = p.name;

      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener("click", () => {
        prefs.presetId = p.id;
        prefs.diceColor = p.diceColor;
        prefs.dotColor = p.dotColor;
        persistPrefs();
        applyVisualPrefs();
      });
      elPresetGrid.appendChild(btn);
    });

    elThemeGrid.innerHTML = "";
    C.BG_THEMES.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dr-theme-btn";
      btn.setAttribute("data-theme-id", t.id);
      btn.setAttribute("aria-pressed", prefs.bgTheme === t.id ? "true" : "false");

      const swatch = document.createElement("span");
      swatch.className = "dr-theme-swatch";
      swatch.style.background = t.swatch;

      const label = document.createElement("span");
      label.textContent = t.name;

      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener("click", () => {
        prefs.bgTheme = t.id;
        persistPrefs();
        applyVisualPrefs();
      });
      elThemeGrid.appendChild(btn);
    });
  }

  function openSettings() {
    elSettingsModal.hidden = false;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.trapFocus) {
      modalFocusTrapCleanup = window.GPG.a11y.trapFocus(elSettingsModal, elSettingsClose);
    } else {
      elSettingsClose.focus();
    }
  }

  function closeSettings() {
    elSettingsModal.hidden = true;
    if (typeof modalFocusTrapCleanup === "function") {
      modalFocusTrapCleanup();
      modalFocusTrapCleanup = null;
    }
    elSettingsOpen.focus();
  }

  function switchTab(tabName) {
    const showHistory = tabName === "history";
    elTabHistory.classList.toggle("is-active", showHistory);
    elTabHistory.setAttribute("aria-selected", showHistory ? "true" : "false");
    elTabStats.classList.toggle("is-active", !showHistory);
    elTabStats.setAttribute("aria-selected", !showHistory ? "true" : "false");
    elPanelHistory.hidden = !showHistory;
    elPanelStats.hidden = showHistory;
  }

  function setDiceCount(count) {
    const next = Math.max(C.MIN_DICE, Math.min(C.MAX_DICE, Math.floor(count)));
    if (next === prefs.diceCount) return;
    prefs.diceCount = next;
    persistPrefs();
    applyVisualPrefs();
    // Preserve settled visual state cleanly when changing dice count
    hasRolled = false;
    elResultKicker.textContent = "Ready to Roll (" + next + (next === 1 ? " die)" : " dice)");
    elResultValue.innerHTML = "&mdash;";
    elSummaryGrid.hidden = true;
    elIndPills.hidden = true;
    elTargetFeedback.hidden = true;
    renderDicePool();
  }

  function setMode(modeId) {
    if (!C.MODES.some((m) => m.id === modeId)) return;
    if (prefs.mode === "continuous" && modeId !== "continuous") {
      stopContinuous();
    }
    prefs.mode = modeId;
    persistPrefs();
    applyVisualPrefs();
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Primary roll actions
    elRollBtn.addEventListener("click", triggerRoll);
    elRollAgainBtn.addEventListener("click", triggerRoll);
    elResetRoundBtn.addEventListener("click", resetCurrentRound);
    elResetStatsBtn.addEventListener("click", resetStatistics);

    // Tapping the dice arena also rolls (convenient on mobile)
    elArena.addEventListener("click", () => {
      if (!isRolling) triggerRoll();
    });

    // Sound toggle in header
    elSoundBtn.addEventListener("click", () => {
      prefs.soundEnabled = !prefs.soundEnabled;
      persistPrefs();
      applyVisualPrefs();
      if (prefs.soundEnabled) AudioFX.unlock();
    });

    // Fullscreen toggle using shared manager
    if (elFullscreenBtn && window.GPG && window.GPG.fullscreen) {
      const fs = window.GPG.fullscreen;
      if (!fs.isSupported(document.documentElement)) {
        elFullscreenBtn.hidden = true;
      } else {
        const syncFsUi = (active) => {
          elFullscreenBtn.setAttribute("aria-pressed", active ? "true" : "false");
          elFullscreenBtn.setAttribute("aria-label", active ? "Exit fullscreen" : "Enter fullscreen");
          if (elFullscreenIcon) elFullscreenIcon.innerHTML = active ? "&#10005;" : "&#9974;";
          if (elFullscreenLabel) elFullscreenLabel.textContent = active ? "Exit" : "Full";
        };
        syncFsUi(fs.isActive());
        fs.onChange(syncFsUi);
        elFullscreenBtn.addEventListener("click", () => {
          fs.toggle(document.documentElement);
        });
      }
    } else if (elFullscreenBtn) {
      elFullscreenBtn.hidden = true;
    }

    // Dice count selectors (main + modal)
    document.querySelectorAll(".dr-count-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setDiceCount(Number(btn.getAttribute("data-dice-count")));
      });
    });

    // Game mode cards
    document.querySelectorAll(".dr-mode-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        setMode(btn.getAttribute("data-mode"));
      });
    });

    // Continuous Roll controls
    document.querySelectorAll("[data-interval]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sec = Number(btn.getAttribute("data-interval"));
        if (!C.CONTINUOUS_INTERVALS.includes(sec)) return;
        prefs.continuousIntervalSec = sec;
        persistPrefs();
        applyVisualPrefs();
        // Restart interval seamlessly if currently running
        if (autoRunning) {
          stopContinuous();
          startContinuous();
        }
      });
    });
    elAutoStart.addEventListener("click", startContinuous);
    elAutoStop.addEventListener("click", stopContinuous);

    // Target number selector
    document.querySelectorAll(".dr-target-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        prefs.targetNumber = Number(btn.getAttribute("data-target"));
        persistPrefs();
        applyVisualPrefs();
      });
    });

    // History / Stats tabs
    elTabHistory.addEventListener("click", () => switchTab("history"));
    elTabStats.addEventListener("click", () => switchTab("stats"));

    // Settings modal
    elSettingsOpen.addEventListener("click", openSettings);
    elSettingsClose.addEventListener("click", closeSettings);
    elSettingsDone.addEventListener("click", closeSettings);
    elSettingsModal.addEventListener("click", (e) => {
      if (e.target === elSettingsModal) closeSettings();
    });

    elDiceColorInput.addEventListener("input", () => {
      prefs.presetId = "custom";
      prefs.diceColor = elDiceColorInput.value.toLowerCase();
      persistPrefs();
      applyVisualPrefs();
    });
    elDotColorInput.addEventListener("input", () => {
      prefs.presetId = "custom";
      prefs.dotColor = elDotColorInput.value.toLowerCase();
      persistPrefs();
      applyVisualPrefs();
    });

    document.querySelectorAll(".dr-speed-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const speed = btn.getAttribute("data-speed");
        if (!C.SPEED_SETTINGS[speed]) return;
        prefs.speed = speed;
        persistPrefs();
        applyVisualPrefs();
      });
    });

    elSettingsSound.addEventListener("change", () => {
      prefs.soundEnabled = elSettingsSound.checked;
      persistPrefs();
      applyVisualPrefs();
      if (prefs.soundEnabled) AudioFX.unlock();
    });

    elSettingsVib.addEventListener("change", () => {
      prefs.vibrationEnabled = elSettingsVib.checked;
      persistPrefs();
      applyVisualPrefs();
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !elSettingsModal.hidden) {
        closeSettings();
        return;
      }
      if (!elSettingsModal.hidden) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if (e.key === " " && tag !== "button" && tag !== "a") {
        e.preventDefault();
        triggerRoll();
      } else if (e.key === "m" || e.key === "M") {
        prefs.soundEnabled = !prefs.soundEnabled;
        persistPrefs();
        applyVisualPrefs();
      } else if (/^[1-6]$/.test(e.key) && tag !== "button") {
        setDiceCount(Number(e.key));
      }
    });

    // Pause continuous roll safely if tab becomes hidden? Keep it neat by cleaning up on unload.
    window.addEventListener("pagehide", () => {
      stopContinuous();
      AudioFX.clearScheduled();
    });
  }

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  function init() {
    buildPresetAndThemeButtons();
    applyVisualPrefs();
    renderDicePool();
    renderHistory();
    renderStats();
    bindEvents();

    // Register Dice Roll's own offline service worker
    if (window.GPG && window.GPG.registerSW) {
      window.addEventListener("load", () => {
        window.GPG.registerSW("./service-worker.js", "./");
      });
    } else if (
      "serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
    ) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
      });
    }
  }

  init();
})();
