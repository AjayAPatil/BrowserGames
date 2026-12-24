/* ============================================================================
   Tractor Trolley Parking — Game Controller, Input, HUD & Persistence
   Connects physics, levels, audio, and renderer cleanly with zero leaks.
   ============================================================================ */
(function () {
  "use strict";

  const { RIG, RAD, createRig, stepRig, evaluateParking } = window.TTPPhysics;
  const { LEVELS } = window.TTPLevels;
  const AudioClass = window.TTPAudio;
  const RendererClass = window.TTPRenderer;

  const STORAGE_KEY = "gpg_tractor_trolley_v1";
  const HOLD_REQUIRED_SEC = 0.90;
  const HIT_COOLDOWN_SEC = 0.65;
  const MAX_DT = 0.05;

  // ==================== SAFE PERSISTENCE ====================
  function defaultSave() {
    return {
      unlockedLevel: 1,
      records: {}, // { [levelId]: { stars, bestScore, bestTime, completed } }
      muted: false,
      showGuide: true
    };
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
    return out;
  }

  function loadSave() {
    try {
      if (window.GPG && window.GPG.Storage && window.GPG.Storage.readJSON) {
        return sanitizeSave(window.GPG.Storage.readJSON(STORAGE_KEY, defaultSave()));
      }
      const txt = window.localStorage.getItem(STORAGE_KEY);
      if (!txt) return defaultSave();
      return sanitizeSave(JSON.parse(txt));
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
    } catch (err) {
      // Ignore quota / privacy errors
    }
  }

  // ==================== DOM REFERENCES ====================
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
    hudSpeed: document.getElementById("hud-speed"),
    hudTimer: document.getElementById("hud-timer"),
    hudHitsPill: document.getElementById("hud-hits-pill"),
    hudHits: document.getElementById("hud-hits"),
    hudHitchPill: document.getElementById("hud-hitch-pill"),
    hudHitch: document.getElementById("hud-hitch"),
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
    btnResMenu: document.getElementById("btn-res-menu")
  };

  // ==================== STATE ====================
  const save = loadSave();
  const audio = new AudioClass();
  audio.setMuted(save.muted);
  const renderer = new RendererClass(el.canvas);

  let screenState = "menu"; // "menu" | "playing" | "paused" | "complete"
  let currentLevel = LEVELS[0];
  let rig = createRig(currentLevel.spawn);
  let lastParkState = evaluateParking(rig, currentLevel.bay);
  let holdTimer = 0;
  let levelTime = 0;
  let totalClock = 0;
  let collisions = 0;
  let hitCooldown = 0;
  let hitFlashTimer = 0;
  let hitFlashBody = null;
  let gearShifts = 0;
  let lastDir = 0;
  let alertTimer = 0;
  let rotateDismissed = false;
  let pausedByPortrait = false;
  let rafId = null;
  let lastFrameTs = 0;
  let holdTickPlayed = false;

  // Input state (keyboard + multi-touch pointer map)
  const kb = { forward: false, reverse: false, left: false, right: false, brake: false };
  const pointers = new Map();
  const controls = { forward: false, reverse: false, left: false, right: false, brake: false };
  const ctrlButtons = Array.from(document.querySelectorAll("[data-ctrl]"));

  // Cached HUD text to avoid redundant DOM writes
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
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  // ==================== SOUND & GUIDE TOGGLES ====================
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
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (e) {}
  }

  // ==================== ORIENTATION / PORTRAIT CHECK ====================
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

  // ==================== MODALS & MENU ====================
  function updateMenuSummary() {
    let stars = 0;
    Object.keys(save.records).forEach((k) => {
      stars += save.records[k].stars || 0;
    });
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
      const starsHtml = [1, 2, 3]
        .map((i) => `<span class="${i <= starCount ? "on" : ""}">★</span>`)
        .join("");

      btn.innerHTML = `
        <span class="level-num">Level ${lv.id}${unlocked ? "" : " 🔒"}</span>
        <span class="level-name">${lv.name}</span>
        <span class="level-mode-tag ${lv.mode === "reverse" ? "rev" : ""}">${lv.mode === "reverse" ? "Reverse" : "Forward"}</span>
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

  // ==================== INPUT HANDLING ====================
  function clearInputs() {
    kb.forward = kb.reverse = kb.left = kb.right = kb.brake = false;
    pointers.clear();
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
      const k = btn.dataset.ctrl;
      btn.classList.toggle("pressed", Boolean(controls[k]));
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

    if (code === "KeyR" && down && !e.repeat && (screenState === "playing" || screenState === "paused")) {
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

  function bindTouchButtons() {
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

    el.btnTouchRestart.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      audio.playClick();
      if (screenState === "playing" || screenState === "paused") {
        startLevel(currentLevel.id);
      }
    });
  }

  // ==================== ALERTS ====================
  function showAlert(msg, kind = "danger", dur = 1.4) {
    el.hudAlert.textContent = msg;
    el.hudAlert.classList.remove("hidden", "warn");
    if (kind === "warn") el.hudAlert.classList.add("warn");
    alertTimer = dur;
  }

  // ==================== GAME LIFECYCLE ====================
  function startLevel(levelId) {
    const lv = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    currentLevel = lv;
    rig = createRig(lv.spawn);
    lastParkState = evaluateParking(rig, lv.bay);
    holdTimer = 0;
    holdTickPlayed = false;
    levelTime = 0;
    collisions = 0;
    hitCooldown = 0;
    hitFlashTimer = 0;
    hitFlashBody = null;
    gearShifts = 0;
    lastDir = 0;
    alertTimer = 0;
    pausedByPortrait = false;
    el.hudAlert.classList.add("hidden");
    clearInputs();

    // Reset HUD cache
    Object.keys(hudCache).forEach((k) => delete hudCache[k]);
    setText("lvLabel", el.hudLevelLabel, `Lv ${lv.id} / ${LEVELS.length}`);
    setText("lvName", el.hudLevelName, lv.name);
    el.pauseSubtitle.textContent = `Level ${lv.id} · ${lv.name}`;

    // Show gameplay UI
    closeModal("pause-modal");
    closeModal("result-modal");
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
    if (!auto) {
      openModal("pause-modal");
    }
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
    el.hud.classList.add("hidden");
    el.shell.classList.remove("is-driving");
    el.rotateOverlay.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    updateMenuSummary();
    renderer.resetEffects(currentLevel);
  }

  function completeLevel(parkState) {
    screenState = "complete";
    clearInputs();
    audio.stopEngine();
    audio.playComplete();
    renderer.spawnConfetti(currentLevel.bay.x, currentLevel.bay.y);

    // Scoring: accuracy + time + collisions + smooth shifts + trolley alignment
    const par = currentLevel.parTime || 40;
    const acc = parkState.accuracy;
    const timeBonus = levelTime <= par ? 220 : Math.max(0, Math.round(220 - (levelTime - par) * 4));
    const hitPenalty = collisions * 110;
    const shiftPenalty = Math.max(0, gearShifts - 4) * 18;
    const cleanBonus = collisions === 0 ? 150 : 0;
    const rawScore = 480 + Math.round(acc * 3.2) + timeBonus + cleanBonus - hitPenalty - shiftPenalty;
    const score = Math.max(120, Math.round(rawScore));

    // Stars (up to 3)
    let stars = 1;
    if (score >= 920 && collisions === 0 && acc >= 76) stars = 3;
    else if (score >= 720 && collisions <= 2 && acc >= 62) stars = 2;

    // Persist record & unlock next level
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

    // Populate result modal
    const isFinal = currentLevel.id === LEVELS.length;
    el.resultTitle.textContent = isFinal ? "All Levels Mastered!" : "Level Completed!";
    el.resultSubtitle.textContent = `Level ${currentLevel.id} · ${currentLevel.name}`;
    el.resTime.textContent = formatTime(levelTime);
    el.resHits.textContent = String(collisions);
    el.resAcc.textContent = `${acc}%`;
    el.resScore.textContent = String(score);
    el.resNote.textContent = collisions === 0
      ? `Clean park! Tractor ${parkState.tAlignPct}% · Trolley ${parkState.trAlignPct}% aligned.`
      : `${collisions} collision${collisions > 1 ? "s" : ""} (-${hitPenalty} pts) · Shifts: ${gearShifts}`;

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

  // ==================== HUD UPDATE ====================
  function updateHUD(ps) {
    const kmh = Math.round((Math.abs(rig.speed) / RIG.pxPerMeter) * 3.6);
    setText("speed", el.hudSpeed, `${kmh} km/h`);
    setText("timer", el.hudTimer, formatTime(levelTime));
    setText("hits", el.hudHits, String(collisions));

    const hitchDeg = Math.round(rig.phi * RAD);
    const hitchSign = hitchDeg > 0 ? "+" : "";
    setText("hitch", el.hudHitch, `${hitchSign}${hitchDeg}°`);

    el.hudHitchPill.classList.toggle("danger", rig.jackknifeLocked);
    el.hudHitchPill.classList.toggle("warn", rig.jackknifeWarn && !rig.jackknifeLocked);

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

  // ==================== MAIN LOOP ====================
  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (!lastFrameTs) lastFrameTs = ts;
    const rawDt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;
    const dt = Math.min(MAX_DT, Math.max(0.001, rawDt));
    totalClock += dt;

    if (screenState === "playing") {
      levelTime += dt;
      if (hitCooldown > 0) hitCooldown -= dt;
      if (hitFlashTimer > 0) {
        hitFlashTimer -= dt;
        if (hitFlashTimer <= 0) hitFlashBody = null;
      }
      if (alertTimer > 0) {
        alertTimer -= dt;
        if (alertTimer <= 0) el.hudAlert.classList.add("hidden");
      }

      // Advance articulated physics
      const res = stepRig(rig, controls, currentLevel, dt);

      // Track direction shifts (D <-> R)
      const dir = rig.speed > 6 ? 1 : (rig.speed < -6 ? -1 : 0);
      if (dir !== 0 && lastDir !== 0 && dir !== lastDir) {
        gearShifts++;
      }
      if (dir !== 0) lastDir = dir;

      // Handle independent tractor / trolley collision feedback
      if (res.collided) {
        hitFlashTimer = 0.42;
        hitFlashBody = res.body;
        if (hitCooldown <= 0 && res.impactSpeed > 6) {
          hitCooldown = HIT_COOLDOWN_SEC;
          collisions += 1;
          renderer.triggerShake(Math.min(9, 3 + res.impactSpeed / 30), 0.24);
          if (res.impactPoint) {
            renderer.spawnDust(res.impactPoint.x, res.impactPoint.y, 9);
          }
          audio.playCollision(Math.min(1, res.impactSpeed / 120), res.hitTrolley && !res.hitTractor);
          const label = res.body === "both"
            ? "Tractor & Trolley Hit!"
            : (res.body === "trolley" ? "Trolley Hit!" : "Tractor Hit!");
          showAlert(label, "danger", 1.3);
          el.hudHitsPill.classList.add("danger-flash");
          setTimeout(() => el.hudHitsPill.classList.remove("danger-flash"), 380);
        }
      } else if (res.jackknifeLocked && alertTimer <= 0) {
        showAlert("Jackknife Limit! Pull forward to straighten", "warn", 1.0);
      }

      // Evaluate full tractor + trolley parking
      lastParkState = evaluateParking(rig, currentLevel.bay);
      if (lastParkState.readyToComplete) {
        if (!holdTickPlayed && holdTimer === 0) {
          audio.playHoldTick();
          holdTickPlayed = true;
        }
        holdTimer += dt;
        if (holdTimer >= HOLD_REQUIRED_SEC) {
          holdTimer = HOLD_REQUIRED_SEC;
          updateHUD(lastParkState);
          completeLevel(lastParkState);
        }
      } else {
        holdTimer = Math.max(0, holdTimer - dt * 1.6);
        if (holdTimer < 0.05) holdTickPlayed = false;
      }

      audio.updateEngine(rig, true, dt);
      updateHUD(lastParkState);
    } else {
      audio.updateEngine(rig, false, dt);
    }

    renderer.render(
      rig,
      currentLevel,
      lastParkState,
      holdTimer / HOLD_REQUIRED_SEC,
      {
        showGuide: save.showGuide,
        time: totalClock,
        hitFlashBody: hitFlashTimer > 0 ? hitFlashBody : null
      },
      dt
    );
  }

  // ==================== WIRE UI EVENTS ====================
  el.btnPlay.addEventListener("click", () => {
    audio.unlock();
    audio.playClick();
    startLevel(Math.min(save.unlockedLevel, LEVELS.length));
  });
  el.btnOpenLevels.addEventListener("click", () => {
    audio.unlock();
    audio.playClick();
    renderLevelGrid();
    openModal("levels-modal");
  });
  el.btnOpenHowto.addEventListener("click", () => {
    audio.unlock();
    audio.playClick();
    openModal("howto-modal");
  });
  el.btnResetProgress.addEventListener("click", () => {
    if (!confirm("Reset all unlocked levels and star ratings?")) return;
    save.unlockedLevel = 1;
    save.records = {};
    persistSave();
    renderLevelGrid();
    updateMenuSummary();
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      closeModal(btn.dataset.closeModal);
    });
  });

  el.hudHomeBtn.addEventListener("click", returnToMenu);
  el.hudPauseBtn.addEventListener("click", () => (screenState === "playing" ? pauseGame(false) : resumeGame()));
  el.hudRestartBtn.addEventListener("click", () => { audio.playClick(); startLevel(currentLevel.id); });
  el.hudSoundBtn.addEventListener("click", toggleSound);
  el.menuSoundBtn.addEventListener("click", toggleSound);
  el.btnMenuSoundToggle.addEventListener("click", toggleSound);
  el.hudGuideBtn.addEventListener("click", toggleGuide);
  el.btnMenuGuideToggle.addEventListener("click", toggleGuide);
  el.hudFsBtn.addEventListener("click", toggleFullscreen);
  el.menuFsBtn.addEventListener("click", toggleFullscreen);

  el.btnResume.addEventListener("click", resumeGame);
  el.btnPauseRestart.addEventListener("click", () => startLevel(currentLevel.id));
  el.btnPauseSound.addEventListener("click", toggleSound);
  el.btnPauseGuide.addEventListener("click", toggleGuide);
  el.btnPauseLevels.addEventListener("click", () => {
    closeModal("pause-modal");
    renderLevelGrid();
    openModal("levels-modal");
  });
  el.btnPauseMenu.addEventListener("click", returnToMenu);

  el.btnResNext.addEventListener("click", () => {
    const nextId = currentLevel.id < LEVELS.length ? currentLevel.id + 1 : 1;
    startLevel(nextId);
  });
  el.btnResReplay.addEventListener("click", () => startLevel(currentLevel.id));
  el.btnResMenu.addEventListener("click", returnToMenu);

  el.btnTryLandscape.addEventListener("click", async () => {
    toggleFullscreen();
    if (screen.orientation && screen.orientation.lock) {
      try { await screen.orientation.lock("landscape"); } catch (e) {}
    }
    setTimeout(() => {
      renderer.resize();
      updateOrientationOverlay();
    }, 100);
  });
  el.btnDismissRotate.addEventListener("click", () => {
    rotateDismissed = true;
    updateOrientationOverlay();
  });

  window.addEventListener("keydown", (e) => handleKey(e, true), { passive: false });
  window.addEventListener("keyup", (e) => handleKey(e, false));
  window.addEventListener("blur", () => {
    clearInputs();
    if (screenState === "playing") pauseGame(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInputs();
      audio.stopEngine();
      if (screenState === "playing") pauseGame(false);
    }
  });
  window.addEventListener("resize", () => {
    renderer.resize();
    updateOrientationOverlay();
  });
  window.addEventListener("orientationchange", () => {
    setTimeout(() => {
      renderer.resize();
      updateOrientationOverlay();
    }, 120);
  });

  // Expose lightweight read-only diagnostic hook for automated testing
  window.__GPTTP__ = {
    getState: () => ({
      screenState,
      levelId: currentLevel.id,
      levelCount: LEVELS.length,
      rig: {
        tx: rig.tx,
        ty: rig.ty,
        tAngle: rig.tAngle,
        trAngle: rig.trAngle,
        phi: rig.phi,
        phiDeg: rig.phi * RAD,
        speed: rig.speed,
        steerAngle: rig.steerAngle,
        hitchX: rig.hitchX,
        hitchY: rig.hitchY,
        tractorCX: rig.tractorCX,
        tractorCY: rig.tractorCY,
        trolleyCX: rig.trolleyCX,
        trolleyCY: rig.trolleyCY,
        trolleyAxleX: rig.trolleyAxleX,
        trolleyAxleY: rig.trolleyAxleY,
        jackknifeWarn: rig.jackknifeWarn,
        jackknifeLocked: rig.jackknifeLocked,
        lastCollisionBody: rig.lastCollisionBody
      },
      controls: Object.assign({}, controls),
      collisions,
      holdTimer,
      levelTime,
      parking: lastParkState
    }),
    startLevel
  };

  // ==================== INIT ====================
  bindTouchButtons();
  syncToggleUI();
  updateMenuSummary();
  renderer.resize();
  renderer.resetEffects(currentLevel);
  rafId = requestAnimationFrame(tick);
})();
