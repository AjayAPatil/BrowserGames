/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Entry Point & Lifecycle Wiring
   ============================================================================ */
(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;

  // Sync actual visible viewport height for Android installed PWA & mobile Chrome
  function syncAppHeight() {
    const vv = window.visualViewport;
    const h = (vv && vv.height) ? vv.height : window.innerHeight;
    if (h && h > 100) {
      document.documentElement.style.setProperty("--app-height", `${Math.round(h)}px`);
    }
  }

  // Load persisted data & apply settings
  syncAppHeight();
  const saved = window.RacingStorage.load();
  window.RacingAudio.setSettings(saved.settings);
  if (window.SensorControls) {
    window.SensorControls.setSensitivity(saved.settings.sensorSensitivity);
    window.SensorControls.setDeadzone(saved.settings.sensorDeadzone || 3.0);
    window.SensorControls.setOffset(saved.settings.sensorOffset);
  }

  let engine = null;
  let ui = null;

  function startLevel(levelId) {
    const data = window.RacingStorage.load();
    ui.closeAllModals();
    ui.showScreen("hud");
    ui.checkOrientationHint();
    engine.resize();
    engine.startRace(levelId, data.selectedVehicle);
  }

  function pauseGame() {
    if (ui.getActiveScreen() !== "hud") return;
    engine.pause();
    ui.showModal("pause", true);
  }

  function resumeGame() {
    ui.closeAllModals();
    engine.resume();
  }

  function restartGame() {
    ui.closeAllModals();
    engine.restart();
  }

  function exitToHome() {
    ui.closeAllModals();
    engine.startDemo();
    ui.showScreen("home");
    ui.checkOrientationHint();
  }

  function toggleSound() {
    const cur = window.RacingStorage.load().settings.soundEnabled;
    const s = window.RacingStorage.updateSettings({ soundEnabled: !cur });
    window.RacingAudio.setSettings(s);
    ui.syncSoundButtons(s.soundEnabled);
  }

  // Create UI manager
  ui = window.RacingUI.createUI({
    onStartLevel: startLevel,
    onPause: pauseGame,
    onResume: resumeGame,
    onRestart: restartGame,
    onExitHome: exitToHome,
    onToggleSound: toggleSound,
    onVehicleSelected: (vehId) => {
      if (ui.getActiveScreen() === "home") {
        engine.startDemo();
      }
      void vehId;
    },
    onSettingsChanged: (settings) => {
      engine.setOptions({
        quality: settings.graphicsQuality,
        showMinimap: settings.showMinimap,
        units: settings.units
      });
    }
  });

  // Create Game Engine
  engine = window.RacingEngine.createEngine(canvas, {
    onHudUpdate: (info) => ui.updateHud(info),
    onLevelComplete: (result) => ui.showCompleteModal(result),
    onCollision: () => {}
  });

  engine.setOptions({
    quality: saved.settings.graphicsQuality,
    showMinimap: saved.settings.showMinimap,
    units: saved.settings.units
  });

  // Bind input controls
  window.RacingControls.init({
    wheel: document.getElementById("steering-wheel"),
    gasBtn: document.getElementById("btn-gas"),
    brakeBtn: document.getElementById("btn-brake"),
    handbrakeBtn: document.getElementById("btn-handbrake"),
    leftBtn: document.getElementById("btn-steer-left"),
    rightBtn: document.getElementById("btn-steer-right")
  }, {
    onTogglePause: () => {
      if (ui.getActiveScreen() !== "hud") return;
      const st = engine.getDebugState();
      if (st.mode === "playing") pauseGame();
      else if (st.mode === "paused") resumeGame();
    },
    onRestart: () => {
      if (ui.getActiveScreen() === "hud") restartGame();
    }
  });
  window.RacingControls.setSteerMode(saved.settings.steerMode === "sensor" ? "buttons" : saved.settings.steerMode);
  window.RacingControls.setSensitivity(saved.settings.steerSensitivity);

  // Wire UI & start scenic background demo
  ui.bindButtons();
  ui.showScreen("home");
  engine.resize();
  engine.startDemo();
  engine.startLoop();

  // Sensor status listener for HUD & Settings fallback feedback
  if (window.SensorControls) {
    window.SensorControls.setStatusListener((st) => {
      ui.handleSensorStatus(st);
    });
  }

  // Restore saved tilt sensor mode carefully:
  // - On iOS (requires user gesture each session), switch to touch buttons until tapped.
  // - On Android / non-permission browsers over HTTPS, resume tilt automatically.
  if (saved.settings.steerMode === "sensor") {
    const sensorStatus = window.SensorControls ? window.SensorControls.getStatus() : null;
    if (sensorStatus && !sensorStatus.secureContext) {
      ui.activateTouchButtonsFallback("Tilt sensor requires HTTPS — touch buttons enabled.");
    } else if (!sensorStatus || !sensorStatus.supported) {
      ui.activateTouchButtonsFallback("Tilt sensor is not supported in this browser/context — touch buttons enabled.");
    } else if (sensorStatus.needsPermission) {
      ui.activateTouchButtonsFallback("Tilt steering needs your permission each session — touch buttons enabled. Tap Retry to re-enable.");
    } else {
      ui.requestTiltMode(false);
    }
  }

  // Responsive resize & orientation handling (covers Android PWA + Chrome bar transitions)
  let resizeTimer = null;
  const handleResize = () => {
    syncAppHeight();
    engine.resize();
    ui.checkOrientationHint();
  };
  const scheduleResize = () => {
    handleResize();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(handleResize, 160);
  };
  window.addEventListener("resize", handleResize);
  window.addEventListener("orientationchange", scheduleResize);
  if (window.screen && window.screen.orientation && window.screen.orientation.addEventListener) {
    window.screen.orientation.addEventListener("change", scheduleResize);
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", handleResize);
    window.visualViewport.addEventListener("scroll", syncAppHeight);
  }

  // Auto-pause on tab hide to prevent runaway timers, stuck controls, or audio
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && ui.getActiveScreen() === "hud" && engine.getDebugState().mode === "playing") {
      pauseGame();
    }
  });

  // Expose read-only inspection API for automated tests (matches repo convention)
  window.__GPRACING__ = {
    getState: () => engine.getDebugState(),
    getVehicles: () => window.VehicleConfig.getAllVehicles().map((v) => v.id),
    getLevelCount: () => window.LevelSystem.TOTAL_LEVELS,
    getUnlockedLevel: () => window.RacingStorage.load().unlockedLevel,
    getSelectedVehicle: () => window.RacingStorage.load().selectedVehicle,
    getSensorStatus: () => (window.SensorControls ? window.SensorControls.getStatus() : null),
    startLevel: (id) => startLevel(id)
  };

  // Register offline Service Worker (GitHub Pages subpath-safe)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    });
  }
})();
