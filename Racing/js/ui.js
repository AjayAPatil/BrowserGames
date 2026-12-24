/* ============================================================================
   Racing – Ultimate Vehicle Adventure — UI Screen & HUD Manager
   Handles Home, Vehicle Selection (with live 3D-style preview), 50-Level
   Selection, Gameplay HUD, Pause, Settings, and Level Complete screens.
   Minimizes DOM writes during active gameplay.
   ============================================================================ */
(function (global) {
  "use strict";

  function formatTime(sec) {
    const t = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(t / 60);
    const rem = t - mins * 60;
    const s = Math.floor(rem);
    const cs = Math.floor((rem - s) * 10);
    return `${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}.${cs}`;
  }

  function starsHtml(count, size) {
    const sz = size || 16;
    let html = "";
    for (let i = 1; i <= 3; i++) {
      const filled = i <= count;
      html += `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" class="star-svg ${filled ? "filled" : ""}" aria-hidden="true"><path d="M12 2.5l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.39l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.5z"/></svg>`;
    }
    return html;
  }

  function createUI(actions) {
    const els = {
      screens: {
        home: document.getElementById("screen-home"),
        vehicles: document.getElementById("screen-vehicles"),
        levels: document.getElementById("screen-levels"),
        hud: document.getElementById("screen-hud")
      },
      modals: {
        pause: document.getElementById("modal-pause"),
        settings: document.getElementById("modal-settings"),
        complete: document.getElementById("modal-complete")
      },
      // Home
      homeVehicleChip: document.getElementById("home-vehicle-chip"),
      homeProgressText: document.getElementById("home-progress-text"),
      homeSoundBtn: document.getElementById("btn-home-sound"),
      // Vehicle Selection
      vehicleGrid: document.getElementById("vehicle-grid"),
      previewCanvas: document.getElementById("vehicle-preview-canvas"),
      previewName: document.getElementById("preview-name"),
      previewCat: document.getElementById("preview-category"),
      previewDesc: document.getElementById("preview-desc"),
      previewHandling: document.getElementById("preview-handling"),
      statSpeed: document.getElementById("stat-speed"),
      statAccel: document.getElementById("stat-accel"),
      statSteer: document.getElementById("stat-steer"),
      statWeight: document.getElementById("stat-weight"),
      statClimb: document.getElementById("stat-climb"),
      valSpeed: document.getElementById("val-speed"),
      valWeight: document.getElementById("val-weight"),
      btnSelectVehicle: document.getElementById("btn-select-vehicle"),
      // Level Selection
      levelsContainer: document.getElementById("levels-container"),
      levelsSummary: document.getElementById("levels-summary"),
      // HUD
      hudLevel: document.getElementById("hud-level"),
      hudLevelName: document.getElementById("hud-level-name"),
      hudVehicle: document.getElementById("hud-vehicle"),
      hudSpeed: document.getElementById("hud-speed"),
      hudUnit: document.getElementById("hud-unit"),
      hudSpeedArc: document.getElementById("speed-arc-fill"),
      hudTimer: document.getElementById("hud-timer"),
      hudDist: document.getElementById("hud-dist"),
      hudHits: document.getElementById("hud-hits"),
      hudProgress: document.getElementById("hud-progress-fill"),
      hudLoopBadge: document.getElementById("hud-loop-badge"),
      hudSoundBtn: document.getElementById("btn-hud-sound"),
      steerWheelWrap: document.getElementById("steer-wheel-wrap"),
      steerBtnsWrap: document.getElementById("steer-btns-wrap"),
      sensorHudRow: document.getElementById("sensor-hud-row"),
      sensorIndicator: document.getElementById("sensor-hud-indicator"),
      btnHudCalibrate: document.getElementById("btn-hud-calibrate"),
      sensorFallbackBanner: document.getElementById("sensor-fallback-banner"),
      sensorFallbackText: document.getElementById("sensor-fallback-text"),
      btnHudSensorRetry: document.getElementById("btn-hud-sensor-retry"),
      // Settings
      setSound: document.getElementById("set-sound"),
      setEngine: document.getElementById("set-engine"),
      setAmbient: document.getElementById("set-ambient"),
      setSteerMode: document.getElementById("set-steer-mode"),
      setSteerSens: document.getElementById("set-steer-sens"),
      setSteerSensVal: document.getElementById("set-steer-sens-val"),
      setSensorToggle: document.getElementById("set-sensor-toggle"),
      setSensorStatus: document.getElementById("set-sensor-status"),
      setSensorLive: document.getElementById("set-sensor-live"),
      setSensorSens: document.getElementById("set-sensor-sens"),
      setSensorSensVal: document.getElementById("set-sensor-sens-val"),
      setSensorDeadzone: document.getElementById("set-sensor-deadzone"),
      setSensorDeadzoneVal: document.getElementById("set-sensor-deadzone-val"),
      btnSensorEnable: document.getElementById("btn-sensor-enable"),
      btnSensorRetry: document.getElementById("btn-sensor-retry"),
      setMinimap: document.getElementById("set-minimap"),
      setUnits: document.getElementById("set-units"),
      setQuality: document.getElementById("set-quality"),
      // Complete modal
      compTitle: document.getElementById("complete-title"),
      compLevelName: document.getElementById("complete-level-name"),
      compStars: document.getElementById("complete-stars"),
      compTime: document.getElementById("complete-time"),
      compBest: document.getElementById("complete-best"),
      compNewBest: document.getElementById("complete-new-best"),
      compCollisions: document.getElementById("complete-collisions"),
      compVehicle: document.getElementById("complete-vehicle"),
      btnNextLevel: document.getElementById("btn-complete-next"),
      // Orientation banner (non-blocking recommendation)
      rotateBanner: document.getElementById("portrait-hint")
    };

    let activeScreen = "home";
    let previewVehicleId = global.RacingStorage.load().selectedVehicle || "car";
    let previewRafId = null;
    let previewStart = performance.now();
    let settingsReturnTarget = "home";
    let lastCompleteLevelId = 1;
    let sensorLiveTimer = null;

    // Last rendered HUD text cache to avoid unnecessary DOM mutations
    const hudCache = { speed: "", timer: "", dist: "", hits: "", loop: false };

    function showScreen(name) {
      activeScreen = name;
      Object.keys(els.screens).forEach((k) => {
        if (els.screens[k]) els.screens[k].classList.toggle("active", k === name);
      });
      if (name === "vehicles") {
        renderVehicleGrid();
        selectPreviewVehicle(global.RacingStorage.load().selectedVehicle || "car");
        startPreviewLoop();
      } else {
        stopPreviewLoop();
      }
      if (name === "levels") {
        renderLevels();
      }
      if (name === "home") {
        refreshHome();
      }
      updateControlModeVisibility();
    }

    function stopSensorLiveReadout() {
      if (sensorLiveTimer !== null) {
        global.clearInterval(sensorLiveTimer);
        sensorLiveTimer = null;
      }
    }

    function updateSensorLiveReadout() {
      if (!els.setSensorLive || !global.SensorControls) return;
      const st = global.SensorControls.getStatus();
      if (!st.enabled) {
        els.setSensorLive.classList.add("hidden");
        return;
      }
      els.setSensorLive.classList.remove("hidden");
      if (!st.hasReading) {
        els.setSensorLive.textContent = "Waiting for tilt readings… (move phone gently)";
        return;
      }
      const adjDeg = st.smoothedTiltDeg - st.calibratedOffset;
      const steerPct = Math.round(st.steerValue * 100);
      const src = st.activeSource === "motion" ? "Accel" : st.activeSource === "orientation-absolute" ? "Abs" : "Gyro";
      els.setSensorLive.textContent = `${src} | Tilt: ${adjDeg.toFixed(1)}° | Steer: ${steerPct}%`;
    }

    function startSensorLiveReadout() {
      stopSensorLiveReadout();
      updateSensorLiveReadout();
      sensorLiveTimer = global.setInterval(updateSensorLiveReadout, 100);
    }

    function syncSensorActionButtons(st) {
      const showRetry = Boolean(st && (st.fallbackRecommended || st.permissionDenied || st.permissionState === "no-readings"));
      const showEnable = Boolean(!st || (!st.enabled && !showRetry));
      if (els.btnSensorRetry) {
        els.btnSensorRetry.classList.toggle("hidden", !showRetry);
      }
      if (els.btnSensorEnable) {
        els.btnSensorEnable.classList.toggle("hidden", !showEnable);
      }
    }

    function showModal(name, visible) {
      const m = els.modals[name];
      if (!m) return;
      m.classList.toggle("open", Boolean(visible));
      m.setAttribute("aria-hidden", visible ? "false" : "true");
      if (name === "settings") {
        if (visible) startSensorLiveReadout();
        else stopSensorLiveReadout();
      }
    }

    function closeAllModals() {
      Object.keys(els.modals).forEach((k) => showModal(k, false));
    }

    function refreshHome() {
      const data = global.RacingStorage.load();
      const veh = global.VehicleConfig.getVehicleById(data.selectedVehicle);
      const completed = global.RacingStorage.getCompletedCount();
      const stars = global.RacingStorage.getTotalStars();
      if (els.homeVehicleChip) els.homeVehicleChip.textContent = veh.name;
      if (els.homeProgressText) {
        els.homeProgressText.textContent = `${completed}/50 Levels • ${stars}/150 ★`;
      }
      syncSoundButtons(data.settings.soundEnabled);
    }

    function syncSoundButtons(enabled) {
      [els.homeSoundBtn, els.hudSoundBtn].forEach((btn) => {
        if (!btn) return;
        btn.setAttribute("aria-pressed", enabled ? "true" : "false");
        btn.classList.toggle("muted", !enabled);
        const onI = btn.querySelector(".ico-on");
        const offI = btn.querySelector(".ico-off");
        if (onI) onI.classList.toggle("hidden", !enabled);
        if (offI) offI.classList.toggle("hidden", enabled);
      });
    }

    // ── Vehicle Selection ──────────────────────────────────────────────────
    function renderVehicleGrid() {
      if (!els.vehicleGrid) return;
      const selectedId = global.RacingStorage.load().selectedVehicle;
      const list = global.VehicleConfig.getAllVehicles();
      els.vehicleGrid.innerHTML = list.map((v) => {
        const isSel = v.id === selectedId;
        const isPrev = v.id === previewVehicleId;
        return `
          <button type="button" class="vehicle-card ${isSel ? "equipped" : ""} ${isPrev ? "active" : ""}" data-vehicle-id="${v.id}">
            <span class="vc-swatch" style="background:${v.colors.primary}"></span>
            <span class="vc-info">
              <strong class="vc-name">${v.name}</strong>
              <small class="vc-cat">${v.category}</small>
            </span>
            ${isSel ? '<span class="vc-badge">Selected</span>' : ""}
          </button>`;
      }).join("");

      els.vehicleGrid.querySelectorAll(".vehicle-card").forEach((btn) => {
        btn.addEventListener("click", () => {
          global.RacingAudio.playClick();
          selectPreviewVehicle(btn.dataset.vehicleId);
        });
      });
    }

    function selectPreviewVehicle(id) {
      previewVehicleId = id;
      const v = global.VehicleConfig.getVehicleById(id);
      const equippedId = global.RacingStorage.load().selectedVehicle;

      if (els.vehicleGrid) {
        els.vehicleGrid.querySelectorAll(".vehicle-card").forEach((el) => {
          el.classList.toggle("active", el.dataset.vehicleId === id);
        });
      }
      if (els.previewName) els.previewName.textContent = v.name;
      if (els.previewCat) els.previewCat.textContent = v.category;
      if (els.previewDesc) els.previewDesc.textContent = v.description;
      if (els.previewHandling) {
        els.previewHandling.textContent = v.handlingLabel;
        els.previewHandling.dataset.diff = v.handlingLabel.toLowerCase().replace(/\s+/g, "-");
      }

      if (els.statSpeed) els.statSpeed.style.width = `${v.stats.maxSpeed}%`;
      if (els.statAccel) els.statAccel.style.width = `${v.stats.acceleration}%`;
      if (els.statSteer) els.statSteer.style.width = `${v.stats.steering}%`;
      if (els.statWeight) els.statWeight.style.width = `${v.stats.weight}%`;
      if (els.statClimb) els.statClimb.style.width = `${v.stats.climbing}%`;

      if (els.valSpeed) els.valSpeed.textContent = `${Math.round(v.maxSpeedMs * 3.6)} km/h`;
      if (els.valWeight) els.valWeight.textContent = `${v.massKg.toLocaleString()} kg`;

      if (els.btnSelectVehicle) {
        if (equippedId === id) {
          els.btnSelectVehicle.textContent = "✓ Selected";
          els.btnSelectVehicle.classList.add("is-selected");
        } else {
          els.btnSelectVehicle.textContent = `Select ${v.name}`;
          els.btnSelectVehicle.classList.remove("is-selected");
        }
      }
    }

    function startPreviewLoop() {
      if (previewRafId !== null || !els.previewCanvas) return;
      const pCtx = els.previewCanvas.getContext("2d");
      const loop = (now) => {
        if (activeScreen !== "vehicles") {
          previewRafId = null;
          return;
        }
        const rect = els.previewCanvas.getBoundingClientRect();
        const w = Math.max(240, Math.floor(rect.width || 340));
        const h = Math.max(160, Math.floor(rect.height || 220));
        const dpr = Math.min(2, global.devicePixelRatio || 1);
        if (els.previewCanvas.width !== Math.floor(w * dpr) || els.previewCanvas.height !== Math.floor(h * dpr)) {
          els.previewCanvas.width = Math.floor(w * dpr);
          els.previewCanvas.height = Math.floor(h * dpr);
        }
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const v = global.VehicleConfig.getVehicleById(previewVehicleId);
        global.VehicleRenderer.drawShowroomPreview(pCtx, v, w, h, (now - previewStart) / 1000);
        previewRafId = global.requestAnimationFrame(loop);
      };
      previewRafId = global.requestAnimationFrame(loop);
    }

    function stopPreviewLoop() {
      if (previewRafId !== null) {
        global.cancelAnimationFrame(previewRafId);
        previewRafId = null;
      }
    }

    // ── Level Selection (All 50 Levels grouped by 10 Stages) ───────────────
    function renderLevels() {
      if (!els.levelsContainer) return;
      const data = global.RacingStorage.load();
      const totalStars = global.RacingStorage.getTotalStars();
      const completedCount = global.RacingStorage.getCompletedCount();
      if (els.levelsSummary) {
        els.levelsSummary.textContent = `${completedCount}/50 Completed • ${totalStars}/150 ★`;
      }

      const html = global.LevelSystem.STAGES.map((stage) => {
        const levels = global.LevelSystem.getLevelsByStage(stage.id);
        const cards = levels.map((lvl) => {
          const unlocked = lvl.id <= data.unlockedLevel;
          const rec = data.completedLevels[String(lvl.id)];
          const stars = rec ? rec.bestStars : 0;
          const timeStr = rec ? formatTime(rec.bestTime) : "--:--.-";
          const tags = [];
          if (lvl.hasLoop) tags.push("Loop");
          if (lvl.trafficCount > 0) tags.push("Traffic");
          if (lvl.weather !== "clear") tags.push(lvl.weather);
          return `
            <button type="button" class="level-card ${unlocked ? "" : "locked"} ${rec ? "done" : ""}" data-level-id="${lvl.id}" ${unlocked ? "" : "disabled"} aria-label="Level ${lvl.id}: ${lvl.name}${unlocked ? "" : " (Locked)"}">
              <div class="lc-top">
                <span class="lc-num">#${lvl.id}</span>
                <span class="lc-stars">${unlocked ? starsHtml(stars, 13) : "🔒"}</span>
              </div>
              <strong class="lc-name">${lvl.name}</strong>
              <div class="lc-meta">
                <span>${lvl.estLengthM}m</span>
                <span>${timeStr}</span>
              </div>
              ${tags.length ? `<div class="lc-tags">${tags.map((t) => `<span>${t}</span>`).join("")}</div>` : ""}
            </button>`;
        }).join("");

        return `
          <section class="stage-group">
            <h3 class="stage-heading" style="--stage-color:${stage.color}">
              <span>Stage ${stage.id}: ${stage.name}</span>
              <small>Levels ${stage.range}</small>
            </h3>
            <div class="levels-grid">${cards}</div>
          </section>`;
      }).join("");

      els.levelsContainer.innerHTML = html;
      els.levelsContainer.querySelectorAll(".level-card:not(:disabled)").forEach((btn) => {
        btn.addEventListener("click", () => {
          global.RacingAudio.playClick();
          const lvlId = parseInt(btn.dataset.levelId, 10);
          if (actions.onStartLevel) actions.onStartLevel(lvlId);
        });
      });
    }

    // ── HUD Update ─────────────────────────────────────────────────────────
    function updateHud(info) {
      if (info.force) {
        if (els.hudLevel) els.hudLevel.textContent = `LV ${info.levelId}/50`;
        if (els.hudLevelName) els.hudLevelName.textContent = info.levelName;
        if (els.hudVehicle) els.hudVehicle.textContent = info.vehicleName;
        if (els.hudUnit) els.hudUnit.textContent = info.unitLabel;
        hudCache.speed = "";
        hudCache.timer = "";
        hudCache.dist = "";
        hudCache.hits = "";
      }

      const spdStr = String(info.speed);
      if (spdStr !== hudCache.speed && els.hudSpeed) {
        hudCache.speed = spdStr;
        els.hudSpeed.textContent = spdStr;
      }
      if (els.hudSpeedArc) {
        const arcLen = 141.4; // SVG half-circle circumference
        const offset = arcLen * (1 - Math.max(0, Math.min(1, info.speedRatio)));
        els.hudSpeedArc.style.strokeDashoffset = offset.toFixed(1);
      }

      const timeStr = formatTime(info.timer);
      if (timeStr !== hudCache.timer && els.hudTimer) {
        hudCache.timer = timeStr;
        els.hudTimer.textContent = timeStr;
      }

      const distStr = `${info.distLeft}m`;
      if (distStr !== hudCache.dist && els.hudDist) {
        hudCache.dist = distStr;
        els.hudDist.textContent = distStr;
      }

      const hitStr = String(info.collisions);
      if (hitStr !== hudCache.hits && els.hudHits) {
        hudCache.hits = hitStr;
        els.hudHits.textContent = hitStr;
      }

      if (els.hudProgress) {
        els.hudProgress.style.width = `${(info.progress * 100).toFixed(1)}%`;
      }

      if (info.inLoop !== hudCache.loop && els.hudLoopBadge) {
        hudCache.loop = info.inLoop;
        els.hudLoopBadge.classList.toggle("visible", info.inLoop);
      }
    }

    function updateControlModeVisibility() {
      const s = global.RacingStorage.load().settings;
      const mode = s.steerMode || "wheel";
      const sensorActive = mode === "sensor" && global.SensorControls && global.SensorControls.getStatus().enabled;
      if (els.steerWheelWrap) {
        els.steerWheelWrap.classList.toggle("hidden", mode === "buttons");
      }
      if (els.steerBtnsWrap) {
        els.steerBtnsWrap.classList.toggle("hidden", mode !== "buttons");
      }
      if (els.sensorHudRow) {
        els.sensorHudRow.classList.toggle("hidden", !sensorActive);
      }
      if (els.sensorIndicator) {
        els.sensorIndicator.classList.toggle("hidden", !sensorActive);
      }
      if (els.btnHudCalibrate) {
        els.btnHudCalibrate.classList.toggle("hidden", !sensorActive);
      }
    }

    function showSensorFallbackBanner(message) {
      if (!els.sensorFallbackBanner) return;
      if (els.sensorFallbackText) {
        els.sensorFallbackText.textContent = message || "Tilt unavailable — touch steering buttons enabled.";
      }
      els.sensorFallbackBanner.classList.remove("hidden");
    }

    function hideSensorFallbackBanner() {
      if (els.sensorFallbackBanner) {
        els.sensorFallbackBanner.classList.add("hidden");
      }
    }

    function activateTouchButtonsFallback(message) {
      global.RacingStorage.updateSettings({ steerMode: "buttons", sensorEnabled: false });
      if (global.RacingControls) global.RacingControls.setSteerMode("buttons");
      if (els.setSteerMode) els.setSteerMode.value = "buttons";
      if (els.setSensorToggle) els.setSensorToggle.checked = false;
      if (els.setSensorStatus) els.setSensorStatus.textContent = message;
      if (els.btnSensorRetry) els.btnSensorRetry.classList.remove("hidden");
      if (els.btnSensorEnable) els.btnSensorEnable.classList.add("hidden");
      updateSensorLiveReadout();
      updateControlModeVisibility();
      showSensorFallbackBanner(message);
    }

    function handleSensorStatus(st) {
      if (els.setSensorStatus) {
        els.setSensorStatus.textContent = st.statusText;
      }
      syncSensorActionButtons(st);
      if (els.sensorIndicator) {
        if (st.hasReading) {
          els.sensorIndicator.textContent = st.activeSource === "motion" ? "Tilt Active (Accel)" : "Tilt Active";
        } else {
          els.sensorIndicator.textContent = "Tilt Waiting…";
        }
        els.sensorIndicator.classList.toggle("waiting", !st.hasReading);
      }
      updateSensorLiveReadout();
      if (st.fallbackRecommended && global.RacingStorage.load().settings.steerMode === "sensor") {
        activateTouchButtonsFallback(st.statusText);
      } else if (st.enabled && st.hasReading) {
        hideSensorFallbackBanner();
      }
      updateControlModeVisibility();
    }

    async function requestTiltMode(isRetry) {
      if (!global.SensorControls) {
        activateTouchButtonsFallback("Tilt sensor is unavailable — touch steering buttons enabled.");
        return { ok: false };
      }
      const res = isRetry
        ? await global.SensorControls.retryPermission()
        : await global.SensorControls.enable();
      if (!res.ok) {
        activateTouchButtonsFallback(res.message);
        return res;
      }
      hideSensorFallbackBanner();
      global.RacingStorage.updateSettings({ steerMode: "sensor", sensorEnabled: true });
      if (global.RacingControls) global.RacingControls.setSteerMode("sensor");
      if (els.setSteerMode) els.setSteerMode.value = "sensor";
      if (els.setSensorToggle) els.setSensorToggle.checked = true;
      if (els.setSensorStatus) els.setSensorStatus.textContent = res.message;
      syncSensorActionButtons(global.SensorControls.getStatus());
      updateSensorLiveReadout();
      updateControlModeVisibility();
      return res;
    }

    function populateSettingsForm() {
      const s = global.RacingStorage.load().settings;
      if (els.setSound) els.setSound.checked = s.soundEnabled;
      if (els.setEngine) els.setEngine.checked = s.engineSound;
      if (els.setAmbient) els.setAmbient.checked = s.ambientSound;
      if (els.setSteerMode) els.setSteerMode.value = s.steerMode;
      if (els.setSteerSens) els.setSteerSens.value = String(s.steerSensitivity);
      if (els.setSteerSensVal) els.setSteerSensVal.textContent = `${s.steerSensitivity.toFixed(1)}×`;
      if (els.setSensorToggle) els.setSensorToggle.checked = s.sensorEnabled;
      if (els.setSensorSens) els.setSensorSens.value = String(s.sensorSensitivity);
      if (els.setSensorSensVal) els.setSensorSensVal.textContent = `${s.sensorSensitivity.toFixed(1)}×`;
      if (els.setSensorDeadzone) els.setSensorDeadzone.value = String(s.sensorDeadzone || 3.0);
      if (els.setSensorDeadzoneVal) els.setSensorDeadzoneVal.textContent = `${(s.sensorDeadzone || 3.0).toFixed(1)}°`;
      if (els.setMinimap) els.setMinimap.checked = s.showMinimap;
      if (els.setUnits) els.setUnits.value = s.units;
      if (els.setQuality) els.setQuality.value = s.graphicsQuality;

      if (global.SensorControls) {
        const st = global.SensorControls.getStatus();
        if (els.setSensorStatus) {
          els.setSensorStatus.textContent = st.statusText;
        }
        syncSensorActionButtons(st);
        updateSensorLiveReadout();
      }
    }

    function showCompleteModal(result) {
      lastCompleteLevelId = result.level.id;
      if (els.compTitle) els.compTitle.textContent = result.level.id === 50 ? "Championship Complete!" : "Level Complete!";
      if (els.compLevelName) els.compLevelName.textContent = `Level ${result.level.id} — ${result.level.name}`;
      if (els.compStars) els.compStars.innerHTML = starsHtml(result.stars, 36);
      if (els.compTime) els.compTime.textContent = formatTime(result.time);
      if (els.compBest) els.compBest.textContent = formatTime(result.bestTime);
      if (els.compNewBest) els.compNewBest.classList.toggle("hidden", !result.isNewBest);
      if (els.compCollisions) els.compCollisions.textContent = String(result.collisions);
      if (els.compVehicle) els.compVehicle.textContent = result.vehicle.name;
      if (els.btnNextLevel) {
        const hasNext = result.level.id < global.LevelSystem.TOTAL_LEVELS;
        els.btnNextLevel.classList.toggle("hidden", !hasNext);
      }
      showModal("complete", true);
    }

    function bindButtons() {
      const on = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", (e) => {
          global.RacingAudio.playClick();
          fn(e);
        });
      };

      // Home buttons
      on("btn-home-play", () => {
        const data = global.RacingStorage.load();
        if (actions.onStartLevel) actions.onStartLevel(data.unlockedLevel);
      });
      on("btn-home-vehicles", () => showScreen("vehicles"));
      on("btn-home-levels", () => showScreen("levels"));
      on("btn-home-settings", () => {
        settingsReturnTarget = "home";
        populateSettingsForm();
        showModal("settings", true);
      });
      on("btn-home-sound", () => { if (actions.onToggleSound) actions.onToggleSound(); });

      // Back buttons
      on("btn-vehicles-back", () => showScreen("home"));
      on("btn-levels-back", () => showScreen("home"));

      // Select Vehicle button
      on("btn-select-vehicle", () => {
        global.RacingStorage.setSelectedVehicle(previewVehicleId);
        renderVehicleGrid();
        selectPreviewVehicle(previewVehicleId);
        if (actions.onVehicleSelected) actions.onVehicleSelected(previewVehicleId);
      });

      // HUD buttons
      on("btn-hud-pause", () => { if (actions.onPause) actions.onPause(); });
      on("btn-hud-sound", () => { if (actions.onToggleSound) actions.onToggleSound(); });

      // Pause modal buttons
      on("btn-pause-resume", () => { if (actions.onResume) actions.onResume(); });
      on("btn-pause-restart", () => { if (actions.onRestart) actions.onRestart(); });
      on("btn-pause-settings", () => {
        settingsReturnTarget = "pause";
        showModal("pause", false);
        populateSettingsForm();
        showModal("settings", true);
      });
      on("btn-pause-steer-cycle", () => {
        const cur = global.RacingStorage.load().settings.steerMode;
        const next = cur === "wheel" ? "buttons" : "wheel";
        if (global.SensorControls) global.SensorControls.disable();
        hideSensorFallbackBanner();
        global.RacingStorage.updateSettings({ steerMode: next, sensorEnabled: false });
        if (global.RacingControls) global.RacingControls.setSteerMode(next);
        updateControlModeVisibility();
      });
      on("btn-pause-home", () => { if (actions.onExitHome) actions.onExitHome(); });

      // Complete modal buttons
      on("btn-complete-retry", () => {
        closeAllModals();
        if (actions.onStartLevel) actions.onStartLevel(lastCompleteLevelId);
      });
      on("btn-complete-next", () => {
        closeAllModals();
        const nextId = Math.min(global.LevelSystem.TOTAL_LEVELS, lastCompleteLevelId + 1);
        if (actions.onStartLevel) actions.onStartLevel(nextId);
      });
      on("btn-complete-home", () => {
        closeAllModals();
        if (actions.onExitHome) actions.onExitHome();
      });

      // Settings close & controls
      on("btn-settings-close", () => {
        showModal("settings", false);
        if (settingsReturnTarget === "pause") showModal("pause", true);
      });
      on("btn-sensor-enable", async () => {
        await requestTiltMode(false);
      });
      on("btn-sensor-calibrate", () => {
        if (global.SensorControls) {
          const result = global.SensorControls.calibrate();
          if (result.ok) {
            global.RacingStorage.updateSettings({ sensorOffset: result.offset });
          }
          if (els.setSensorStatus) els.setSensorStatus.textContent = result.message;
        }
      });
      on("btn-sensor-retry", async () => {
        await requestTiltMode(true);
      });
      on("btn-hud-calibrate", () => {
        if (global.SensorControls) {
          const result = global.SensorControls.calibrate();
          if (result.ok) {
            global.RacingStorage.updateSettings({ sensorOffset: result.offset });
            if (els.sensorIndicator) els.sensorIndicator.textContent = "Calibrated!";
          } else {
            showSensorFallbackBanner(result.message);
          }
        }
      });
      on("btn-hud-sensor-retry", async () => {
        await requestTiltMode(true);
      });
      on("btn-hud-sensor-dismiss", () => {
        hideSensorFallbackBanner();
      });
      on("btn-reset-progress", () => {
        if (global.confirm("Reset all unlocked levels, best times, and stars?")) {
          global.RacingStorage.resetProgress();
          refreshHome();
          if (activeScreen === "levels") renderLevels();
        }
      });

      // Dismissable non-blocking portrait hint
      on("btn-dismiss-hint", () => {
        if (els.rotateBanner) els.rotateBanner.classList.add("dismissed");
      });

      // Settings input bindings
      if (els.setSound) {
        els.setSound.addEventListener("change", () => {
          const partial = { soundEnabled: els.setSound.checked };
          const s = global.RacingStorage.updateSettings(partial);
          global.RacingAudio.setSettings(s);
          syncSoundButtons(s.soundEnabled);
        });
      }
      if (els.setEngine) {
        els.setEngine.addEventListener("change", () => {
          const s = global.RacingStorage.updateSettings({ engineSound: els.setEngine.checked });
          global.RacingAudio.setSettings(s);
        });
      }
      if (els.setAmbient) {
        els.setAmbient.addEventListener("change", () => {
          const s = global.RacingStorage.updateSettings({ ambientSound: els.setAmbient.checked });
          global.RacingAudio.setSettings(s);
        });
      }
      if (els.setSteerMode) {
        els.setSteerMode.addEventListener("change", async () => {
          const chosen = els.setSteerMode.value;
          if (chosen === "sensor") {
            await requestTiltMode(false);
            return;
          }
          if (global.SensorControls) global.SensorControls.disable();
          if (els.setSensorToggle) els.setSensorToggle.checked = false;
          hideSensorFallbackBanner();
          global.RacingStorage.updateSettings({ steerMode: chosen, sensorEnabled: false });
          if (global.RacingControls) global.RacingControls.setSteerMode(chosen);
          if (global.SensorControls) syncSensorActionButtons(global.SensorControls.getStatus());
          updateSensorLiveReadout();
          updateControlModeVisibility();
        });
      }
      if (els.setSteerSens) {
        els.setSteerSens.addEventListener("input", () => {
          const v = parseFloat(els.setSteerSens.value);
          if (els.setSteerSensVal) els.setSteerSensVal.textContent = `${v.toFixed(1)}×`;
          global.RacingStorage.updateSettings({ steerSensitivity: v });
          if (global.RacingControls) global.RacingControls.setSensitivity(v);
        });
      }
      if (els.setSensorToggle) {
        els.setSensorToggle.addEventListener("change", async () => {
          if (els.setSensorToggle.checked) {
            await requestTiltMode(false);
            return;
          }
          if (global.SensorControls) global.SensorControls.disable();
          hideSensorFallbackBanner();
          global.RacingStorage.updateSettings({ sensorEnabled: false, steerMode: "buttons" });
          if (els.setSteerMode) els.setSteerMode.value = "buttons";
          if (global.RacingControls) global.RacingControls.setSteerMode("buttons");
          if (els.setSensorStatus) els.setSensorStatus.textContent = "Off — touch steering buttons active.";
          if (global.SensorControls) syncSensorActionButtons(global.SensorControls.getStatus());
          updateSensorLiveReadout();
          updateControlModeVisibility();
        });
      }
      if (els.setSensorSens) {
        els.setSensorSens.addEventListener("input", () => {
          const v = parseFloat(els.setSensorSens.value);
          if (els.setSensorSensVal) els.setSensorSensVal.textContent = `${v.toFixed(1)}×`;
          global.RacingStorage.updateSettings({ sensorSensitivity: v });
          if (global.SensorControls) global.SensorControls.setSensitivity(v);
        });
      }
      if (els.setSensorDeadzone) {
        els.setSensorDeadzone.addEventListener("input", () => {
          const v = parseFloat(els.setSensorDeadzone.value);
          if (els.setSensorDeadzoneVal) els.setSensorDeadzoneVal.textContent = `${v.toFixed(1)}°`;
          global.RacingStorage.updateSettings({ sensorDeadzone: v });
          if (global.SensorControls) global.SensorControls.setDeadzone(v);
        });
      }
      if (els.setMinimap) {
        els.setMinimap.addEventListener("change", () => {
          const s = global.RacingStorage.updateSettings({ showMinimap: els.setMinimap.checked });
          if (actions.onSettingsChanged) actions.onSettingsChanged(s);
        });
      }
      if (els.setUnits) {
        els.setUnits.addEventListener("change", () => {
          const s = global.RacingStorage.updateSettings({ units: els.setUnits.value });
          if (actions.onSettingsChanged) actions.onSettingsChanged(s);
        });
      }
      if (els.setQuality) {
        els.setQuality.addEventListener("change", () => {
          const s = global.RacingStorage.updateSettings({ graphicsQuality: els.setQuality.value });
          if (actions.onSettingsChanged) actions.onSettingsChanged(s);
        });
      }
    }

    function checkOrientationHint() {
      if (!els.rotateBanner) return;
      const isNarrowPortrait = global.innerHeight > global.innerWidth * 1.15 && global.innerWidth < 680;
      els.rotateBanner.classList.toggle("active", isNarrowPortrait && activeScreen === "hud");
    }

    return {
      bindButtons,
      showScreen,
      showModal,
      closeAllModals,
      refreshHome,
      syncSoundButtons,
      updateHud,
      updateControlModeVisibility,
      showCompleteModal,
      checkOrientationHint,
      handleSensorStatus,
      activateTouchButtonsFallback,
      requestTiltMode,
      getActiveScreen: () => activeScreen
    };
  }

  global.RacingUI = {
    createUI,
    formatTime
  };
})(window);
