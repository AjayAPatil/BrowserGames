/* ============================================================================
   Tractor Trolley Parking — Game Controller, Fixed-Timestep Loop, HUD & Storage
   Connects physics, levels, audio, and renderer cleanly with zero leaks.
   ============================================================================ */
(function () {
  "use strict";

  const { RAD, createRig, stepRig, evaluateParking } = window.TTPPhysics;
  const { LEVELS } = window.TTPLevels;
  const AudioClass = window.TTPAudio;
  const RendererClass = window.TTPRenderer;

  const STORAGE_KEY = "gpg_tractor_trolley_v1";
  const HOLD_REQUIRED_SEC = 0.90;
  const HIT_COOLDOWN_SEC = 0.65;
  const FIXED_DT = 1 / 120; // Deterministic 120 Hz physics accumulator
  const MAX_FRAME_DT = 0.05;

  function defaultSave() {
    return { unlockedLevel: 1, records: {}, muted: false, showGuide: true, steerMode: "wheel" };
  }

  function sanitizeSave(raw) {
    const out = defaultSave();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    const ul = Number(raw.unlockedLevel);
    if (Number.isFinite(ul)) {
      out.unlockedLevel = Math.max(1, Math.min(LEVELS.length, Math.floor(ul)));
    }
    if (raw.records && typeof raw.records === "object" && !Array.isArray(raw.records)) {
      for (const k of Object.keys(raw.records)) {
        const id = Number(k);
        const rec = raw.records[k];
        if (!Number.isFinite(id) || id < 1 || id > LEVELS.length || !rec || typeof rec !== "object") continue;
        const stars = Number.isFinite(Number(rec.stars)) ? Math.max(0, Math.min(3, Math.floor(Number(rec.stars)))) : 0;
        const bestScore = Number.isFinite(Number(rec.bestScore)) ? Math.max(0, Math.floor(Number(rec.bestScore))) : 0;
        const bestTime = Number.isFinite(Number(rec.bestTime)) && Number(rec.bestTime) > 0 ? Number(rec.bestTime) : 0;
        out.records[String(id)] = { stars, bestScore, bestTime, completed: Boolean(rec.completed) };
      }
    }
    out.muted = Boolean(raw.muted);
    out.showGuide = raw.showGuide !== false;
    out.steerMode = raw.steerMode === "buttons" ? "buttons" : "wheel";
    return out;
  }

  function loadSave() {
    try {
      if (window.GPG && window.GPG.Storage && window.GPG.Storage.readJSON) {
        return sanitizeSave(window.GPG.Storage.readJSON(STORAGE_KEY, defaultSave()));
      }
      const txt = window.localStorage.getItem(STORAGE_KEY);
      return txt ? sanitizeSave(JSON.parse(txt)) : defaultSave();
    } catch (err) {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      const txt = JSON.stringify(save);
      if (window.GPG && window.GPG.Storage && window.GPG.Storage.setItem) {
        window.GPG.Storage.setItem(STORAGE_KEY, txt);
      } else {
        window.localStorage.setItem(STORAGE_KEY, txt);
      }
    } catch (err) {}
  }

  const el = {
    shell: document.getElementById("game-shell"),
    canvas: document.getElementById("game-canvas"),
    rotateOverlay: document.getElementById("rotate-overlay"),
    btnTryLandscape: document.getElementById("btn-try-landscape"),
    btnDismissRotate: document.getElementById("btn-dismiss-rotate"),
    announcer: document.getElementById("sr-announcer"),

    hud: document.getElementById("hud"),
    hudHomeBtn: document.getElementById("hud-home-btn"),
    hudPauseBtn: document.getElementById("hud-pause-btn"),
    hudRestartBtn: document.getElementById("hud-restart-btn"),
    hudLevelLabel: document.getElementById("hud-level-label"),
    hudLevelName: document.getElementById("hud-level-name"),
    hudGearPill: document.querySelector(".hud-gear-pill"),
    hudGear: document.getElementById("hud-gear"),
    hudSpeed: document.getElementById("hud-speed"),
    hudTimer: document.getElementById("hud-timer"),
    hudHitsPill: document.getElementById("hud-hits-pill"),
    hudHits: document.getElementById("hud-hits"),
    hudSteer: document.getElementById("hud-steer"),
    hudHitchPill: document.getElementById("hud-hitch-pill"),
    hudHitch: document.getElementById("hud-hitch"),
    hudJkPill: document.getElementById("hud-jk-pill"),
    hudJkText: document.getElementById("hud-jk-text"),
    hudGuideBtn: document.getElementById("hud-guide-btn"),
    hudSoundBtn: document.getElementById("hud-sound-btn"),
    hudFsBtn: document.getElementById("hud-fs-btn"),

    hudDist: document.getElementById("hud-dist"),
    hudTAlignChip: document.getElementById("hud-t-align-chip"),
    hudTAlign: document.getElementById("hud-t-align"),
    hudTrAlignChip: document.getElementById("hud-tr-align-chip"),
    hudTrAlign: document.getElementById("hud-tr-align"),
    hudStatus: document.getElementById("hud-status"),
    hudProgressFill: document.getElementById("hud-progress-fill"),
    hudAlert: document.getElementById("hud-alert"),

    controlsBar: document.getElementById("controls-bar"),
    wheelWrap: document.getElementById("steering-wheel-wrap"),
    steeringWheel: document.getElementById("steering-wheel"),
    wheelAngleBadge: document.getElementById("wheel-angle-badge"),
    steerButtonsWrap: document.getElementById("steer-buttons-wrap"),
    btnTouchPause: document.getElementById("btn-touch-pause"),
    btnTouchRestart: document.getElementById("btn-touch-restart"),

    menuScreen: document.getElementById("menu-screen"),
    menuTotalStars: document.getElementById("menu-total-stars"),
    menuMaxStars: document.getElementById("menu-max-stars"),
    menuSoundBtn: document.getElementById("menu-sound-btn"),
    menuFsBtn: document.getElementById("menu-fs-btn"),
    btnPlay: document.getElementById("btn-play"),
    btnPlayLabel: document.getElementById("btn-play-label"),
    btnOpenLevels: document.getElementById("btn-open-levels"),
    btnOpenHowto: document.getElementById("btn-open-howto"),
    btnMenuSteerToggle: document.getElementById("btn-menu-steer-toggle"),
    menuSteerVal: document.getElementById("menu-steer-val"),
    btnMenuSoundToggle: document.getElementById("btn-menu-sound-toggle"),
    menuSoundVal: document.getElementById("menu-sound-val"),
    btnMenuGuideToggle: document.getElementById("btn-menu-guide-toggle"),
    menuGuideVal: document.getElementById("menu-guide-val"),

    levelsModal: document.getElementById("levels-modal"),
    levelsGrid: document.getElementById("levels-grid"),
    btnResetProgress: document.getElementById("btn-reset-progress"),
    howtoModal: document.getElementById("howto-modal"),

    pauseModal: document.getElementById("pause-modal"),
    pauseSubtitle: document.getElementById("pause-subtitle"),
    btnResume: document.getElementById("btn-resume"),
    btnPauseRestart: document.getElementById("btn-pause-restart"),
    btnPauseSound: document.getElementById("btn-pause-sound"),
    pauseSoundVal: document.getElementById("pause-sound-val"),
    btnPauseGuide: document.getElementById("btn-pause-guide"),
    pauseGuideVal: document.getElementById("pause-guide-val"),
    btnPauseSteer: document.getElementById("btn-pause-steer"),
    pauseSteerVal: document.getElementById("pause-steer-val"),
    btnPauseLevels: document.getElementById("btn-pause-levels"),
    btnPauseMenu: document.getElementById("btn-pause-menu"),

    resultModal: document.getElementById("result-modal"),
    resultTitle: document.getElementById("result-title"),
    resultSubtitle: document.getElementById("result-subtitle"),
    resultStars: document.getElementById("result-stars"),
    resTime: document.getElementById("res-time"),
    resHits: document.getElementById("res-hits"),
    resAcc: document.getElementById("res-acc"),
    resScore: document.getElementById("res-score"),
    resNote: document.getElementById("res-note"),
    btnResNext: document.getElementById("btn-res-next"),
    btnResReplay: document.getElementById("btn-res-replay"),
    btnResMenu: document.getElementById("btn-res-menu"),

    failModal: document.getElementById("fail-modal"),
    btnFailRetry: document.getElementById("btn-fail-retry"),
    btnFailMenu: document.getElementById("btn-fail-menu")
  };

  const save = loadSave();
  const audio = new AudioClass();
  audio.setMuted(save.muted);
  const renderer = new RendererClass(el.canvas);

  let screenState = "menu"; // "menu" | "playing" | "paused" | "complete" | "failed"
  let currentLevel = LEVELS[0];
  let rig = createRig(currentLevel.spawn, currentLevel.rig);
  let lastParkState = evaluateParking(rig, currentLevel.bay, { level: currentLevel });
  let holdTimer = 0;
  let holdTickPlayed = false;
  let levelTime = 0;
  let totalClock = 0;
  let physicsAccum = 0;
  let collisions = 0;
  let jackknifeCount = 0;
  let hitCooldown = 0;
  let hitFlashTimer = 0;
  let hitFlashBody = null;
  let gearShifts = 0;
  let lastDir = 0;
  let lastReverseTime = -10;
  let enteredBayReversing = false;
  let inBayPrev = false;
  let alertTimer = 0;
  let rotateDismissed = false;
  let pausedByPortrait = false;
  let lastFrameTs = 0;

  const MAX_WHEEL_DEG = 270;
  const wheelState = { pointerId: null, active: false, lastAngle: 0, visualDeg: 0, value: 0 };
  let lastWheelRenderDeg = 999;

  const kb = { forward: false, reverse: false, left: false, right: false, brake: false };
  const pointers = new Map();
  const controls = { forward: false, reverse: false, left: false, right: false, brake: false, steer: 0 };
  const ctrlButtons = Array.from(document.querySelectorAll("[data-ctrl]"));
  const hudCache = {};

  function setText(key, node, val) {
    if (!node || hudCache[key] === val) return;
    hudCache[key] = val;
    node.textContent = val;
  }

  function announce(msg) {
    if (el.announcer) el.announcer.textContent = msg;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function syncToggleUI() {
    const soundOn = !save.muted;
    const guideOn = Boolean(save.showGuide);
    [el.hudSoundBtn, el.menuSoundBtn].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute("aria-pressed", String(soundOn));
      const onIcon = btn.querySelector(".icon-sound-on");
      const offIcon = btn.querySelector(".icon-sound-off");
      if (onIcon) onIcon.classList.toggle("hidden", !soundOn);
      if (offIcon) offIcon.classList.toggle("hidden", soundOn);
    });
    if (el.menuSoundVal) el.menuSoundVal.textContent = soundOn ? "ON" : "OFF";
    if (el.pauseSoundVal) el.pauseSoundVal.textContent = soundOn ? "ON" : "OFF";
    if (el.menuGuideVal) el.menuGuideVal.textContent = guideOn ? "ON" : "OFF";
    if (el.pauseGuideVal) el.pauseGuideVal.textContent = guideOn ? "ON" : "OFF";
    if (el.hudGuideBtn) {
      el.hudGuideBtn.setAttribute("aria-pressed", String(guideOn));
      el.hudGuideBtn.classList.toggle("active", guideOn);
    }
    const useWheel = save.steerMode !== "buttons";
    if (el.wheelWrap) el.wheelWrap.classList.toggle("hidden", !useWheel);
    if (el.steerButtonsWrap) el.steerButtonsWrap.classList.toggle("hidden", useWheel);
    if (el.menuSteerVal) el.menuSteerVal.textContent = useWheel ? "Wheel" : "Buttons";
    if (el.pauseSteerVal) el.pauseSteerVal.textContent = useWheel ? "Wheel" : "Buttons";
  }

  function toggleSteerMode() {
    audio.unlock();
    releaseWheelPointer();
    wheelState.value = 0;
    wheelState.visualDeg = 0;
    updateWheelVisual(0);
    save.steerMode = save.steerMode === "buttons" ? "wheel" : "buttons";
    persistSave();
    syncToggleUI();
    audio.playClick();
  }

  function updateWheelVisual(degAngle) {
    const clamped = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, degAngle));
    const rounded = Math.round(clamped * 2) / 2;
    if (el.steeringWheel && Math.abs(rounded - lastWheelRenderDeg) >= 0.25) {
      lastWheelRenderDeg = rounded;
      el.steeringWheel.style.transform = `rotate(${rounded}deg)`;
      el.steeringWheel.setAttribute("aria-valuenow", String(Math.round((clamped / MAX_WHEEL_DEG) * 100)));
    }
    if (el.wheelAngleBadge) {
      const d = Math.round(clamped);
      const txt = d === 0 ? "0°" : (d > 0 ? `+${d}°` : `${d}°`);
      setText("wheelBadge", el.wheelAngleBadge, txt);
    }
  }

  function releaseWheelPointer() {
    wheelState.pointerId = null;
    wheelState.active = false;
    if (el.steeringWheel) el.steeringWheel.classList.remove("active");
  }

  function toggleSound() {
    audio.unlock();
    save.muted = !save.muted;
    audio.setMuted(save.muted);
    persistSave();
    syncToggleUI();
    if (!save.muted) audio.playClick();
  }

  function toggleGuide() {
    audio.unlock();
    save.showGuide = !save.showGuide;
    persistSave();
    syncToggleUI();
    audio.playClick();
  }

  function toggleFullscreen() {
    if (window.GPG && window.GPG.Fullscreen && window.GPG.Fullscreen.toggle) {
      window.GPG.Fullscreen.toggle(document.documentElement);
      return;
    }
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {}
  }

  function isMobilePortrait() {
    const isPortrait = window.innerHeight > window.innerWidth * 1.08;
    const isNarrow = window.innerWidth < 760;
    const isTouch = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0;
    return isPortrait && (isTouch || isNarrow);
  }

  function updateOrientationOverlay() {
    const needOverlay = isMobilePortrait() && !rotateDismissed && screenState !== "menu";
    el.rotateOverlay.classList.toggle("hidden", !needOverlay);
    el.rotateOverlay.setAttribute("aria-hidden", String(!needOverlay));

    if (needOverlay && screenState === "playing") {
      pausedByPortrait = true;
      pauseGame(true);
    } else if (!needOverlay && pausedByPortrait && screenState === "paused") {
      pausedByPortrait = false;
      resumeGame();
    }
  }

  function updateMenuSummary() {
    let stars = 0;
    Object.keys(save.records).forEach((k) => { stars += save.records[k].stars || 0; });
    el.menuTotalStars.textContent = String(stars);
    el.menuMaxStars.textContent = String(LEVELS.length * 3);
    const nextLv = Math.min(save.unlockedLevel, LEVELS.length);
    el.btnPlayLabel.textContent = nextLv > 1 ? `Continue Level ${nextLv}` : "Play Level 1";
  }

  function renderLevelGrid() {
    el.levelsGrid.innerHTML = "";
    LEVELS.forEach((lv) => {
      const unlocked = lv.id <= save.unlockedLevel;
      const rec = save.records[String(lv.id)];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-card" + (rec && rec.completed ? " completed" : "");
      btn.disabled = !unlocked;
      const starCount = rec ? rec.stars : 0;
      const starsHtml = [1, 2, 3].map((i) => `<span class="${i <= starCount ? "on" : ""}">★</span>`).join("");
      btn.innerHTML = `
        <span class="level-num">Level ${lv.id}${unlocked ? "" : " 🔒"}</span>
        <span class="level-name">${lv.name}</span>
        <span class="level-mode-tag ${lv.mode === "reverse" ? "rev" : ""}">${lv.mode === "reverse" ? "Reverse" : "Forward"}</span>
        <span class="level-rig-tag">${lv.trolleyLabel || "Standard"}</span>
        <span class="level-stars" aria-label="${starCount} of 3 stars">${starsHtml}</span>
      `;
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.playClick();
        closeModal("levels-modal");
        startLevel(lv.id);
      });
      el.levelsGrid.appendChild(btn);
    });
  }

  function openModal(id) {
    const node = document.getElementById(id);
    if (node) node.classList.remove("hidden");
  }

  function closeModal(id) {
    const node = document.getElementById(id);
    if (node) node.classList.add("hidden");
  }

  function clearInputs() {
    kb.forward = kb.reverse = kb.left = kb.right = kb.brake = false;
    pointers.clear();
    releaseWheelPointer();
    wheelState.value = 0;
    wheelState.visualDeg = 0;
    controls.steer = 0;
    updateWheelVisual(0);
    recomputeControls();
  }

  function recomputeControls() {
    const activeSet = new Set(pointers.values());
    controls.forward = kb.forward || activeSet.has("forward");
    controls.reverse = kb.reverse || activeSet.has("reverse");
    controls.left = kb.left || activeSet.has("left");
    controls.right = kb.right || activeSet.has("right");
    controls.brake = kb.brake || activeSet.has("brake");

    ctrlButtons.forEach((btn) => {
      btn.classList.toggle("pressed", Boolean(controls[btn.dataset.ctrl]));
    });
  }

  function handleKey(e, down) {
    const code = e.code;
    if (code === "Escape") {
      if (down && !e.repeat) {
        if (!el.levelsModal.classList.contains("hidden")) { closeModal("levels-modal"); return; }
        if (!el.howtoModal.classList.contains("hidden")) { closeModal("howto-modal"); return; }
        if (screenState === "playing") pauseGame(false);
        else if (screenState === "paused") resumeGame();
      }
      return;
    }
    if (code === "KeyP" && down && !e.repeat && (screenState === "playing" || screenState === "paused")) {
      e.preventDefault();
      if (screenState === "playing") pauseGame(false);
      else resumeGame();
      return;
    }
    if (code === "KeyR" && down && !e.repeat && (screenState === "playing" || screenState === "paused" || screenState === "failed")) {
      e.preventDefault();
      startLevel(currentLevel.id);
      return;
    }

    let mapped = null;
    if (code === "KeyW" || code === "ArrowUp") mapped = "forward";
    else if (code === "KeyS" || code === "ArrowDown") mapped = "reverse";
    else if (code === "KeyA" || code === "ArrowLeft") mapped = "left";
    else if (code === "KeyD" || code === "ArrowRight") mapped = "right";
    else if (code === "Space") mapped = "brake";
    if (!mapped) return;

    if (screenState === "playing") {
      e.preventDefault();
      if (down) audio.unlock();
      kb[mapped] = down;
      recomputeControls();
    } else if (!down) {
      kb[mapped] = false;
      recomputeControls();
    }
  }

  function bindSteeringWheel() {
    const wheel = el.steeringWheel;
    if (!wheel) return;
    const getInfo = (e) => {
      const rect = wheel.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      return { dist: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
    };
    const normAng = (a) => {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };
    wheel.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      if (screenState !== "playing") return;
      if (wheelState.pointerId !== null && wheelState.pointerId !== e.pointerId) return;
      try { wheel.setPointerCapture(e.pointerId); } catch (err) {}
      const info = getInfo(e);
      wheelState.pointerId = e.pointerId;
      wheelState.active = true;
      wheelState.lastAngle = info.angle;
      wheel.classList.add("active");
    });
    wheel.addEventListener("pointermove", (e) => {
      if (wheelState.pointerId !== e.pointerId || !wheelState.active) return;
      if (screenState !== "playing") { releaseWheelPointer(); return; }
      e.preventDefault();
      const info = getInfo(e);
      if (info.dist < 8) return;
      const da = normAng(info.angle - wheelState.lastAngle);
      wheelState.lastAngle = info.angle;
      wheelState.visualDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, wheelState.visualDeg + (da * 180) / Math.PI));
      wheelState.value = wheelState.visualDeg / MAX_WHEEL_DEG;
      updateWheelVisual(wheelState.visualDeg);
    });
    const release = (e) => {
      if (wheelState.pointerId === e.pointerId) releaseWheelPointer();
    };
    wheel.addEventListener("pointerup", release);
    wheel.addEventListener("pointercancel", release);
    wheel.addEventListener("lostpointercapture", release);
    wheel.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function bindTouchButtons() {
    bindSteeringWheel();
    ctrlButtons.forEach((btn) => {
      const name = btn.dataset.ctrl;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        if (screenState !== "playing") return;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        pointers.set(e.pointerId, name);
        recomputeControls();
      });
      const release = (e) => {
        if (pointers.has(e.pointerId)) {
          pointers.delete(e.pointerId);
          recomputeControls();
        }
      };
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", release);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    });

    if (el.btnTouchPause) {
      el.btnTouchPause.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        if (screenState === "playing") pauseGame(false);
        else if (screenState === "paused") resumeGame();
      });
    }
    if (el.btnTouchRestart) {
      el.btnTouchRestart.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        audio.playClick();
        if (screenState === "playing" || screenState === "paused" || screenState === "failed") {
          startLevel(currentLevel.id);
        }
      });
    }
  }

  function showAlert(msg, kind = "danger", dur = 1.4) {
    el.hudAlert.textContent = msg;
    el.hudAlert.classList.remove("hidden", "warn");
    if (kind === "warn") el.hudAlert.classList.add("warn");
    alertTimer = dur;
  }

  function startLevel(levelId) {
    const lv = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    currentLevel = lv;
    rig = createRig(lv.spawn, lv.rig);
    holdTimer = 0;
    holdTickPlayed = false;
    levelTime = 0;
    physicsAccum = 0;
    collisions = 0;
    jackknifeCount = 0;
    hitCooldown = 0;
    hitFlashTimer = 0;
    hitFlashBody = null;
    gearShifts = 0;
    lastDir = 0;
    lastReverseTime = -10;
    enteredBayReversing = false;
    inBayPrev = false;
    alertTimer = 0;
    pausedByPortrait = false;
    el.hudAlert.classList.add("hidden");
    clearInputs();

    lastParkState = evaluateParking(rig, lv.bay, {
      level: lv,
      requireReverse: lv.mode === "reverse",
      enteredReversing: false
    });

    Object.keys(hudCache).forEach((k) => delete hudCache[k]);
    setText("lvLabel", el.hudLevelLabel, `Lv ${lv.id} / ${LEVELS.length}`);
    setText("lvName", el.hudLevelName, lv.name);
    el.pauseSubtitle.textContent = `Level ${lv.id} · ${lv.name} (${lv.trolleyLabel || "Standard"})`;

    closeModal("pause-modal");
    closeModal("result-modal");
    closeModal("fail-modal");
    closeModal("levels-modal");
    closeModal("howto-modal");
    el.menuScreen.classList.add("hidden");
    el.hud.classList.remove("hidden");
    el.shell.classList.add("is-driving");

    screenState = "playing";
    renderer.resize();
    renderer.resetEffects(lv);
    updateOrientationOverlay();
    updateHUD(lastParkState);
    if (el.canvas.focus) el.canvas.focus({ preventScroll: true });
    announce(`Level ${lv.id}: ${lv.name}. ${lv.subtitle}`);
  }

  function pauseGame(auto = false) {
    if (screenState !== "playing") return;
    screenState = "paused";
    clearInputs();
    audio.stopEngine();
    if (!auto) openModal("pause-modal");
  }

  function resumeGame() {
    if (screenState !== "paused") return;
    closeModal("pause-modal");
    screenState = "playing";
    lastFrameTs = performance.now();
    if (el.canvas.focus) el.canvas.focus({ preventScroll: true });
  }

  function returnToMenu() {
    screenState = "menu";
    clearInputs();
    audio.stopEngine();
    closeModal("pause-modal");
    closeModal("result-modal");
    closeModal("fail-modal");
    el.hud.classList.add("hidden");
    el.shell.classList.remove("is-driving");
    el.rotateOverlay.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    updateMenuSummary();
    renderer.resetEffects(currentLevel);
  }

  function triggerJackknifeFail() {
    screenState = "failed";
    clearInputs();
    audio.stopEngine();
    audio.playCollision(1.0, true);
    renderer.triggerShake(10, 0.35);
    openModal("fail-modal");
    announce("Jackknifed! Retry the level and pull forward when the hitch angle turns amber or red.");
  }

  function completeLevel(parkState) {
    screenState = "complete";
    clearInputs();
    audio.stopEngine();
    audio.playComplete();
    renderer.spawnConfetti(currentLevel.bay.x, currentLevel.bay.y);

    const par = currentLevel.parTime || 40;
    const acc = parkState.accuracy;
    const timeBonus = levelTime <= par ? 220 : Math.max(0, Math.round(220 - (levelTime - par) * 4));
    const hitPenalty = collisions * 110;
    const jkPenalty = jackknifeCount * 60;
    const shiftPenalty = Math.max(0, gearShifts - 4) * 18;
    const cleanBonus = collisions === 0 && jackknifeCount === 0 ? 150 : 0;
    const rawScore = 480 + Math.round(acc * 3.2) + timeBonus + cleanBonus - hitPenalty - jkPenalty - shiftPenalty;
    const score = Math.max(120, Math.round(rawScore));

    let stars = 1;
    if (score >= 920 && collisions === 0 && jackknifeCount === 0 && acc >= 76) stars = 3;
    else if (score >= 720 && collisions <= 2 && acc >= 62) stars = 2;

    const key = String(currentLevel.id);
    const prev = save.records[key];
    save.records[key] = {
      stars: Math.max(prev ? prev.stars : 0, stars),
      bestScore: Math.max(prev ? prev.bestScore : 0, score),
      bestTime: prev && prev.bestTime > 0 ? Math.min(prev.bestTime, levelTime) : levelTime,
      completed: true
    };
    if (currentLevel.id >= save.unlockedLevel && currentLevel.id < LEVELS.length) {
      save.unlockedLevel = currentLevel.id + 1;
    }
    persistSave();

    const isFinal = currentLevel.id === LEVELS.length;
    el.resultTitle.textContent = isFinal ? "All Levels Mastered!" : "Level Completed!";
    el.resultSubtitle.textContent = `Level ${currentLevel.id} · ${currentLevel.name}`;
    el.resTime.textContent = formatTime(levelTime);
    el.resHits.textContent = String(collisions);
    el.resAcc.textContent = `${acc}%`;
    el.resScore.textContent = String(score);
    const parts = [`Tractor ${parkState.tAlignPct}%`, `Trolley ${parkState.trAlignPct}%`];
    if (collisions > 0) parts.push(`-${hitPenalty} hits`);
    if (jackknifeCount > 0) parts.push(`-${jkPenalty} jackknife`);
    el.resNote.textContent = parts.join(" · ");

    el.resultStars.innerHTML = "";
    for (let i = 1; i <= 3; i++) {
      const s = document.createElement("span");
      s.className = "star-icon" + (i <= stars ? " earned" : "");
      s.textContent = "★";
      el.resultStars.appendChild(s);
    }
    el.btnResNext.textContent = isFinal ? "Play Again (Lv 1)" : "Next Level";
    openModal("result-modal");
    announce(`Level ${currentLevel.id} completed with ${stars} stars! Score ${score}.`);
  }

  function updateHUD(ps) {
    const kmh = Math.round((Math.abs(rig.speed) / rig.cfg.pxPerMeter) * 3.6);
    setText("speed", el.hudSpeed, `${kmh} km/h`);
    setText("timer", el.hudTimer, formatTime(levelTime));
    setText("hits", el.hudHits, String(collisions));

    // Gear P/R/N/D indicator
    let gear = "N";
    if (holdTimer > 0.05 || (controls.brake && Math.abs(rig.speed) <= 4)) gear = "P";
    else if (rig.speed < -2 || (controls.reverse && rig.speed <= 0)) gear = "R";
    else if (rig.speed > 2 || controls.forward) gear = "D";
    if (hudCache.gear !== gear) {
      hudCache.gear = gear;
      el.hudGear.textContent = gear;
      if (el.hudGearPill) {
        el.hudGearPill.classList.remove("gear-p", "gear-r", "gear-d");
        if (gear !== "N") el.hudGearPill.classList.add(`gear-${gear.toLowerCase()}`);
      }
    }

    // Live tractor steering wheel angle
    const steerDeg = Math.round(rig.steerAngle * RAD);
    setText("steer", el.hudSteer, `${steerDeg > 0 ? "+" : ""}${steerDeg}°`);

    // Live hitch articulation angle
    const hitchDeg = Math.round(rig.phi * RAD);
    setText("hitch", el.hudHitch, `${hitchDeg > 0 ? "+" : ""}${hitchDeg}°`);

    el.hudHitchPill.classList.toggle("danger", rig.jackknifeLocked || rig.jackknifeCritical);
    el.hudHitchPill.classList.toggle("warn", rig.jackknifeWarn && !rig.jackknifeLocked && !rig.jackknifeCritical);

    // Dedicated jackknife warning indicator
    const showJk = rig.jackknifeWarn || rig.jackknifeLocked;
    el.hudJkPill.classList.toggle("hidden", !showJk);
    if (showJk) {
      setText("jkText", el.hudJkText, rig.jackknifeLocked ? "LOCK!" : (rig.jackknifeCritical ? "HIGH" : "ANGLE"));
    }

    setText("dist", el.hudDist, `${ps.distMeters.toFixed(1)} m`);
    setText("tAlign", el.hudTAlign, `${ps.tAlignPct}%`);
    setText("trAlign", el.hudTrAlign, `${ps.trAlignPct}%`);
    el.hudTAlignChip.classList.toggle("ok", ps.tractorInside && ps.tractorAligned);
    el.hudTAlignChip.classList.toggle("bad", ps.tractorInside && !ps.tractorAligned);
    el.hudTrAlignChip.classList.toggle("ok", ps.trolleyInside && ps.trolleyAligned);
    el.hudTrAlignChip.classList.toggle("bad", ps.trolleyInside && !ps.trolleyAligned);

    setText("status", el.hudStatus, ps.status);
    el.hudStatus.className = "fb-status " + (ps.statusKind || "");

    const pct = Math.round(Math.max(0, Math.min(1, holdTimer / HOLD_REQUIRED_SEC)) * 100);
    if (hudCache.prog !== pct) {
      hudCache.prog = pct;
      el.hudProgressFill.style.width = `${pct}%`;
    }
  }

  function tick(ts) {
    requestAnimationFrame(tick);
    if (!lastFrameTs) lastFrameTs = ts;
    const frameDt = Math.min(MAX_FRAME_DT, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    totalClock += frameDt;

    if (screenState === "playing") {
      levelTime += frameDt;
      if (hitCooldown > 0) hitCooldown -= frameDt;
      if (hitFlashTimer > 0) {
        hitFlashTimer -= frameDt;
        if (hitFlashTimer <= 0) hitFlashBody = null;
      }
      if (alertTimer > 0) {
        alertTimer -= frameDt;
        if (alertTimer <= 0) el.hudAlert.classList.add("hidden");
      }

      // Smooth steering wheel self-centering when not being dragged
      const speedNorm = Math.min(1, Math.abs(rig.speed) / rig.cfg.maxSpeedFwd);
      if (!wheelState.active) {
        if (Math.abs(wheelState.visualDeg) > 0.25) {
          const returnStep = (260 + speedNorm * 220) * frameDt;
          if (Math.abs(wheelState.visualDeg) <= returnStep) wheelState.visualDeg = 0;
          else wheelState.visualDeg -= Math.sign(wheelState.visualDeg) * returnStep;
          wheelState.value = wheelState.visualDeg / MAX_WHEEL_DEG;
        } else {
          wheelState.visualDeg = 0;
          wheelState.value = 0;
        }
      }
      // Feed analog wheel angle when dragging, else fall back to digital buttons/keys
      controls.steer = wheelState.active ? wheelState.value : (controls.left || controls.right ? 0 : wheelState.value);

      // Fixed-timestep physics accumulator (identical physics at 30/60/120/144 Hz!)
      physicsAccum += frameDt;
      let frameCollided = false;
      let frameHitRes = null;
      let frameJkJustLocked = false;
      let frameJkFailed = false;

      while (physicsAccum >= FIXED_DT) {
        physicsAccum -= FIXED_DT;
        const r = stepRig(rig, controls, currentLevel, FIXED_DT);
        if (rig.speed < -5) lastReverseTime = levelTime;
        if (r.collided) {
          frameCollided = true;
          frameHitRes = r;
        }
        if (r.jackknifeJustLocked) frameJkJustLocked = true;
        if (r.jackknifeFailed) frameJkFailed = true;
      }

      const dir = rig.speed > 6 ? 1 : (rig.speed < -6 ? -1 : 0);
      if (dir !== 0 && lastDir !== 0 && dir !== lastDir) gearShifts++;
      if (dir !== 0) lastDir = dir;

      if (frameCollided && frameHitRes) {
        holdTimer = 0; // Hard reset hold timer immediately on collision!
        holdTickPlayed = false;
        hitFlashTimer = 0.42;
        hitFlashBody = frameHitRes.body;
        if (hitCooldown <= 0 && frameHitRes.impactSpeed > 6) {
          hitCooldown = HIT_COOLDOWN_SEC;
          collisions += 1;
          renderer.triggerShake(Math.min(9, 3 + frameHitRes.impactSpeed / 30), 0.24);
          if (frameHitRes.impactPoint) renderer.spawnDust(frameHitRes.impactPoint.x, frameHitRes.impactPoint.y, 9);
          audio.playCollision(Math.min(1, frameHitRes.impactSpeed / 120), frameHitRes.hitTrolley && !frameHitRes.hitTractor);
          const label = frameHitRes.body === "both"
            ? "Tractor & Trolley Hit!"
            : (frameHitRes.body === "trolley" ? "Trolley Hit!" : "Tractor Hit!");
          showAlert(label, "danger", 1.3);
          el.hudHitsPill.classList.add("danger-flash");
          setTimeout(() => el.hudHitsPill.classList.remove("danger-flash"), 380);
        }
      }

      if (frameJkJustLocked) {
        jackknifeCount += 1;
        showAlert("Jackknife Limit! Pull forward to straighten (-60 pts)", "warn", 1.8);
      }
      if (frameJkFailed) {
        triggerJackknifeFail();
        return;
      }

      // Track whether player entered a reverse-required bay while reversing
      const inBayNow = lastParkState.tractorInside || lastParkState.trolleyInside;
      if (inBayNow && !inBayPrev) {
        enteredBayReversing = rig.speed < -3 || (levelTime - lastReverseTime) < 1.5;
      } else if (!inBayNow && inBayPrev) {
        enteredBayReversing = false;
      }
      inBayPrev = inBayNow;

      lastParkState = evaluateParking(rig, currentLevel.bay, {
        colliding: frameCollided,
        level: currentLevel,
        requireReverse: currentLevel.bay.mode === "reverse",
        enteredReversing: enteredBayReversing
      });

      if (lastParkState.readyToComplete) {
        if (!holdTickPlayed && holdTimer === 0) {
          audio.playHoldTick();
          holdTickPlayed = true;
        }
        holdTimer += frameDt;
        if (holdTimer >= HOLD_REQUIRED_SEC) {
          holdTimer = HOLD_REQUIRED_SEC;
          updateHUD(lastParkState);
          completeLevel(lastParkState);
        }
      } else {
        holdTimer = Math.max(0, holdTimer - frameDt * 1.8);
        if (holdTimer < 0.05) holdTickPlayed = false;
      }

      audio.updateEngine(rig, true, frameDt);
      if (!wheelState.active && save.steerMode !== "buttons") {
        const effMax = rig.cfg.maxSteer * (1 - speedNorm * 0.30);
        updateWheelVisual(effMax > 0.01 ? (rig.steerAngle / effMax) * MAX_WHEEL_DEG : 0);
      }
      updateHUD(lastParkState);
    } else {
      audio.updateEngine(rig, false, frameDt);
    }

    renderer.render(
      rig,
      currentLevel,
      lastParkState,
      holdTimer / HOLD_REQUIRED_SEC,
      { showGuide: save.showGuide, time: totalClock, hitFlashBody: hitFlashTimer > 0 ? hitFlashBody : null },
      frameDt
    );
  }

  // ==================== WIRE EVENTS ====================
  el.btnPlay.addEventListener("click", () => { audio.unlock(); audio.playClick(); startLevel(Math.min(save.unlockedLevel, LEVELS.length)); });
  el.btnOpenLevels.addEventListener("click", () => { audio.unlock(); audio.playClick(); renderLevelGrid(); openModal("levels-modal"); });
  el.btnOpenHowto.addEventListener("click", () => { audio.unlock(); audio.playClick(); openModal("howto-modal"); });
  el.btnResetProgress.addEventListener("click", () => {
    if (!confirm("Reset all unlocked levels and star ratings?")) return;
    save.unlockedLevel = 1;
    save.records = {};
    persistSave();
    renderLevelGrid();
    updateMenuSummary();
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => { audio.playClick(); closeModal(btn.dataset.closeModal); });
  });

  el.hudHomeBtn.addEventListener("click", returnToMenu);
  el.hudPauseBtn.addEventListener("click", () => (screenState === "playing" ? pauseGame(false) : resumeGame()));
  el.hudRestartBtn.addEventListener("click", () => { audio.playClick(); startLevel(currentLevel.id); });
  el.hudSoundBtn.addEventListener("click", toggleSound);
  el.menuSoundBtn.addEventListener("click", toggleSound);
  el.btnMenuSoundToggle.addEventListener("click", toggleSound);
  el.hudGuideBtn.addEventListener("click", toggleGuide);
  el.btnMenuGuideToggle.addEventListener("click", toggleGuide);
  if (el.btnMenuSteerToggle) el.btnMenuSteerToggle.addEventListener("click", toggleSteerMode);
  if (el.btnPauseSteer) el.btnPauseSteer.addEventListener("click", toggleSteerMode);
  el.hudFsBtn.addEventListener("click", toggleFullscreen);
  el.menuFsBtn.addEventListener("click", toggleFullscreen);

  el.btnResume.addEventListener("click", resumeGame);
  el.btnPauseRestart.addEventListener("click", () => startLevel(currentLevel.id));
  el.btnPauseSound.addEventListener("click", toggleSound);
  el.btnPauseGuide.addEventListener("click", toggleGuide);
  el.btnPauseLevels.addEventListener("click", () => { closeModal("pause-modal"); renderLevelGrid(); openModal("levels-modal"); });
  el.btnPauseMenu.addEventListener("click", returnToMenu);

  el.btnResNext.addEventListener("click", () => startLevel(currentLevel.id < LEVELS.length ? currentLevel.id + 1 : 1));
  el.btnResReplay.addEventListener("click", () => startLevel(currentLevel.id));
  el.btnResMenu.addEventListener("click", returnToMenu);
  el.btnFailRetry.addEventListener("click", () => startLevel(currentLevel.id));
  el.btnFailMenu.addEventListener("click", returnToMenu);

  el.btnTryLandscape.addEventListener("click", async () => {
    toggleFullscreen();
    if (screen.orientation && screen.orientation.lock) {
      try { await screen.orientation.lock("landscape"); } catch (e) {}
    }
    setTimeout(() => { renderer.resize(); updateOrientationOverlay(); }, 100);
  });
  el.btnDismissRotate.addEventListener("click", () => { rotateDismissed = true; updateOrientationOverlay(); });

  window.addEventListener("keydown", (e) => handleKey(e, true), { passive: false });
  window.addEventListener("keyup", (e) => handleKey(e, false));
  window.addEventListener("blur", () => { clearInputs(); if (screenState === "playing") pauseGame(false); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearInputs(); audio.stopEngine(); if (screenState === "playing") pauseGame(false); }
  });
  window.addEventListener("resize", () => { renderer.resize(); updateOrientationOverlay(); });
  window.addEventListener("orientationchange", () => { setTimeout(() => { renderer.resize(); updateOrientationOverlay(); }, 120); });

  window.__GPTTP__ = {
    getState: () => ({
      screenState,
      levelId: currentLevel.id,
      levelCount: LEVELS.length,
      rig: {
        tx: rig.tx, ty: rig.ty, tAngle: rig.tAngle, trAngle: rig.trAngle,
        phi: rig.phi, phiDeg: rig.phi * RAD, speed: rig.speed, steerAngle: rig.steerAngle,
        hitchX: rig.hitchX, hitchY: rig.hitchY,
        tractorCX: rig.tractorCX, tractorCY: rig.tractorCY,
        trolleyCX: rig.trolleyCX, trolleyCY: rig.trolleyCY,
        trolleyAxleX: rig.trolleyAxleX, trolleyAxleY: rig.trolleyAxleY,
        trolleyLen: rig.cfg.trolleyLen, drawbarLen: rig.cfg.drawbarLen,
        jackknifeWarn: rig.jackknifeWarn, jackknifeCritical: rig.jackknifeCritical,
        jackknifeLocked: rig.jackknifeLocked, jackknifePressure: rig.jackknifePressure,
        jackknifeFailed: rig.jackknifeFailed, lastCollisionBody: rig.lastCollisionBody
      },
      controls: Object.assign({}, controls),
      wheelValue: wheelState.value,
      steerMode: save.steerMode,
      collisions, jackknifeCount, holdTimer, levelTime, enteredBayReversing,
      parking: lastParkState
    }),
    startLevel
  };

  bindTouchButtons();
  syncToggleUI();
  updateMenuSummary();
  renderer.resize();
  renderer.resetEffects(currentLevel);
  requestAnimationFrame(tick);
})();
