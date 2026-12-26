/* ============================================================================
   Fruit Slice — Main Game Engine & UI Controller
   Relaxing, endless, stress-free fruit slicing arcade game.
   - HTML5 Canvas 2D with DPR scaling & responsive viewport sizing
   - Delta-time physics calibrated to viewport dimensions
   - Segment-to-circle swipe collision detection
   - Combo system (multiple fruits in one continuous swipe)
   - Special Golden Fruit (+50 pts, gentle shimmer & sound)
   - Zero timers, zero lives, zero punishing game-over
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});

  const STATES = {
    START: "start",
    PLAYING: "playing",
    PAUSED: "paused",
    SUMMARY: "summary"
  };

  const MAX_ACTIVE_FRUITS = 6;
  const GOLDEN_CHANCE = 0.075;
  const GOLDEN_GUARANTEE_AFTER = 15;

  // Segment AB to Circle (cx, cy, radius) intersection test
  function segmentIntersectsCircle(ax, ay, bx, by, cx, cy, r) {
    const abx = bx - ax;
    const aby = by - ay;
    const acx = cx - ax;
    const acy = cy - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq <= 0.0001) {
      return acx * acx + acy * acy <= r * r;
    }
    let t = (acx * abx + acy * aby) / abLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const nearestX = ax + t * abx;
    const nearestY = ay + t * aby;
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy <= r * r;
  }

  function init() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // UI Elements
    const hud = document.getElementById("hud");
    const hudScore = document.getElementById("hud-score");
    const hudBest = document.getElementById("hud-best");
    const swipeHint = document.getElementById("swipe-hint");
    const srStatus = document.getElementById("sr-status");

    const screenStart = document.getElementById("screen-start");
    const startBest = document.getElementById("start-best");
    const btnPlay = document.getElementById("btn-play");

    const screenPause = document.getElementById("screen-pause");
    const pauseScore = document.getElementById("pause-score");
    const pauseBest = document.getElementById("pause-best");
    const pauseSliced = document.getElementById("pause-sliced");
    const btnResume = document.getElementById("btn-resume");
    const btnRestart = document.getElementById("btn-restart");
    const btnEndSession = document.getElementById("btn-end-session");

    const screenSummary = document.getElementById("screen-summary");
    const summaryBadge = document.getElementById("summary-badge");
    const summaryScore = document.getElementById("summary-score");
    const summaryBest = document.getElementById("summary-best");
    const summarySliced = document.getElementById("summary-sliced");
    const summaryCombo = document.getElementById("summary-combo");
    const btnPlayAgain = document.getElementById("btn-play-again");

    const btnHudPause = document.getElementById("btn-hud-pause");
    const btnHudSound = document.getElementById("btn-hud-sound");
    const btnHudFullscreen = document.getElementById("btn-hud-fullscreen");
    const btnStartFullscreen = document.getElementById("btn-start-fullscreen");

    const btnStartSound = document.getElementById("btn-start-sound");
    const startSoundLabel = document.getElementById("start-sound-label");
    const btnStartMusic = document.getElementById("btn-start-music");
    const startMusicLabel = document.getElementById("start-music-label");

    const btnPauseSound = document.getElementById("btn-pause-sound");
    const pauseSoundLabel = document.getElementById("pause-sound-label");
    const btnPauseMusic = document.getElementById("btn-pause-music");
    const pauseMusicLabel = document.getElementById("pause-music-label");

    // Persistence & sub-modules
    const saved = NS.storage.load();
    const audio = NS.createAudio({
      soundEnabled: saved.soundEnabled,
      musicEnabled: saved.musicEnabled
    });
    const effects = NS.createEffects();

    // Respect reduced motion preference
    const a11y = root.GPG && root.GPG.a11y;
    let reducedMotion = a11y ? a11y.prefersReducedMotion() : false;
    effects.setReducedMotion(reducedMotion);
    const offMotion = a11y ? a11y.onReducedMotionChange((m) => {
      reducedMotion = m;
      effects.setReducedMotion(m);
    }) : () => {};

    // Viewport & DPR state
    let viewW = 800;
    let viewH = 600;
    let dpr = 1;
    let gravity = 520;
    let baseRadius = 38;

    // Gentle ambient background bokeh orbs
    const orbs = [];
    for (let i = 0; i < 8; i++) {
      orbs.push({
        nx: Math.random(),
        ny: Math.random(),
        r: 48 + Math.random() * 90,
        vx: (Math.random() - 0.5) * 0.014,
        vy: (Math.random() - 0.5) * 0.012,
        hue: i % 3 === 0 ? "rgba(253, 224, 71, 0.055)" : i % 3 === 1 ? "rgba(52, 211, 153, 0.06)" : "rgba(186, 230, 253, 0.045)"
      });
    }

    // Game State
    let state = STATES.START;
    let score = 0;
    let bestScore = saved.bestScore;
    let sessionStartBest = saved.bestScore;
    let totalSliced = saved.totalSliced;
    let sessionSliced = 0;
    let sessionBestCombo = 0;
    let bestComboEver = saved.bestCombo;

    let fruits = [];
    let halves = [];
    let nextFruitId = 1;
    let spawnTimer = 0.35;
    let spawnsSinceGolden = 0;
    let simTime = 0;
    let goldenGlowTimer = 0;
    let hintShownThisSession = false;

    // Combo tracking for current continuous swipe gesture
    let currentSwipeId = 0;
    let currentSwipeHits = 0;
    let currentSwipeLastPos = { x: 0, y: 0 };

    // Animation loop tracking (prevents duplicate loops, stops when paused)
    let rafId = 0;
    let lastFrameMs = 0;
    let scoreBumpTimer = 0;
    let wasPlayingBeforeHide = false;

    // Resize / DPR Calibration
    function resizeCanvas() {
      const vp = root.GPG && root.GPG.viewport;
      const w = vp ? vp.getWidth() : (root.innerWidth || document.documentElement.clientWidth || 800);
      const h = vp ? vp.getHeight() : (root.innerHeight || document.documentElement.clientHeight || 600);
      viewW = Math.max(240, w);
      viewH = Math.max(240, h);
      dpr = Math.min(root.devicePixelRatio || 1, 2);

      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = viewW + "px";
      canvas.style.height = viewH + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const minDim = Math.min(viewW, viewH);
      baseRadius = Math.max(25, Math.min(48, minDim * 0.068));
      // Calibrate calm gravity proportionally to viewport height so arc hang time feels equally relaxing everywhere
      gravity = Math.max(360, Math.min(680, viewH * 0.72));

      renderFrame(performance.now());
    }

    function persist() {
      NS.storage.save({
        bestScore,
        totalSliced,
        bestCombo: bestComboEver,
        soundEnabled: audio.isSoundEnabled(),
        musicEnabled: audio.isMusicEnabled()
      });
    }

    function announce(msg) {
      if (a11y && srStatus) a11y.announce(srStatus, msg);
    }

    function syncAudioUI() {
      const sOn = audio.isSoundEnabled();
      const mOn = audio.isMusicEnabled();

      if (btnHudSound) {
        btnHudSound.setAttribute("aria-pressed", sOn ? "true" : "false");
        btnHudSound.setAttribute("aria-label", sOn ? "Mute sound effects" : "Enable sound effects");
      }
      if (btnStartSound) btnStartSound.setAttribute("aria-pressed", sOn ? "true" : "false");
      if (startSoundLabel) startSoundLabel.textContent = "Sound: " + (sOn ? "ON" : "OFF");
      if (btnPauseSound) btnPauseSound.setAttribute("aria-pressed", sOn ? "true" : "false");
      if (pauseSoundLabel) pauseSoundLabel.textContent = "Sound: " + (sOn ? "ON" : "OFF");

      if (btnStartMusic) btnStartMusic.setAttribute("aria-pressed", mOn ? "true" : "false");
      if (startMusicLabel) startMusicLabel.textContent = "Music: " + (mOn ? "ON" : "OFF");
      if (btnPauseMusic) btnPauseMusic.setAttribute("aria-pressed", mOn ? "true" : "false");
      if (pauseMusicLabel) pauseMusicLabel.textContent = "Music: " + (mOn ? "ON" : "OFF");
    }

    function syncScoreUI(bump) {
      if (hudScore) {
        hudScore.textContent = String(score);
        if (bump) {
          hudScore.classList.add("bump");
          if (scoreBumpTimer) root.clearTimeout(scoreBumpTimer);
          scoreBumpTimer = root.setTimeout(() => {
            hudScore.classList.remove("bump");
          }, 150);
        }
      }
      if (hudBest) hudBest.textContent = String(bestScore);
      if (startBest) startBest.textContent = String(bestScore);
    }

    function pickFruitDef(forceGolden) {
      if (forceGolden || spawnsSinceGolden >= GOLDEN_GUARANTEE_AFTER || Math.random() < GOLDEN_CHANCE) {
        spawnsSinceGolden = 0;
        return NS.fruits.GOLDEN;
      }
      spawnsSinceGolden += 1;
      const list = NS.fruits.LIST;
      return list[Math.floor(Math.random() * list.length)];
    }

    function spawnSingleFruit(xNorm, forceGolden) {
      const def = pickFruitDef(forceGolden);
      const radius = baseRadius * (def.sizeMul || 1);
      const padX = Math.max(radius * 1.4, viewW * 0.12);
      const usableW = Math.max(40, viewW - padX * 2);
      const x = xNorm != null ? padX + xNorm * usableW : padX + Math.random() * usableW;
      const y = viewH + radius + 16;

      // Target apex comfortably below HUD top bar (~18% to 38% from top)
      const topClear = Math.max(82, viewH * 0.16);
      const maxApexY = viewH * 0.4;
      const apexY = topClear + Math.random() * Math.max(24, maxApexY - topClear);
      const climbDist = Math.max(viewH * 0.48, y - apexY);
      const vy = -Math.sqrt(2 * gravity * climbDist);

      // Gentle inward horizontal drift toward center so fruits stay nicely inside view
      const centerBias = (viewW * 0.5 - x) / Math.max(1, viewW * 0.5);
      const maxDrift = Math.min(180, viewW * 0.24);
      const vx = centerBias * maxDrift * (0.45 + Math.random() * 0.45) + (Math.random() - 0.5) * 44;

      const fruit = {
        id: nextFruitId++,
        def,
        x,
        y,
        vx,
        vy,
        radius,
        hitRadius: radius * 1.18, // Slightly forgiving hitbox for relaxed slicing
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.1,
        phase: Math.random() * Math.PI * 2,
        sliced: false
      };
      fruits.push(fruit);
      return fruit;
    }

    function spawnWave() {
      const activeWhole = fruits.length;
      if (activeWhole >= MAX_ACTIVE_FRUITS) return;

      const room = MAX_ACTIVE_FRUITS - activeWhole;
      const roll = Math.random();
      let count = 1;
      if (room >= 3 && roll > 0.72) count = 3;
      else if (room >= 2 && roll > 0.28) count = 2;

      // Spread launch slots evenly with slight jitter so fruits rarely stack
      const slots = [];
      for (let i = 0; i < count; i++) {
        const base = (i + 0.5) / count;
        slots.push(Math.max(0.05, Math.min(0.95, base + (Math.random() - 0.5) * (0.5 / count))));
      }
      slots.sort(() => Math.random() - 0.5);
      for (let i = 0; i < slots.length; i++) {
        spawnSingleFruit(slots[i], false);
      }
    }

    function sliceFruit(fruit, cutAngle, swipePos) {
      if (fruit.sliced) return;
      fruit.sliced = true;

      const isGolden = Boolean(fruit.def.isGolden);
      const pts = fruit.def.points || 10;
      score += pts;
      sessionSliced += 1;
      totalSliced += 1;

      currentSwipeHits += 1;
      currentSwipeLastPos = swipePos || { x: fruit.x, y: fruit.y };

      let comboBonus = 0;
      if (currentSwipeHits >= 2) {
        comboBonus = 5;
        score += comboBonus;
        if (currentSwipeHits > sessionBestCombo) sessionBestCombo = currentSwipeHits;
        if (currentSwipeHits > bestComboEver) bestComboEver = currentSwipeHits;
      }

      if (score > bestScore) bestScore = score;
      syncScoreUI(true);
      persist();

      // Hide gentle swipe hint once the player slices their first fruit
      if (!hintShownThisSession && swipeHint) {
        hintShownThisSession = true;
        swipeHint.hidden = true;
      }

      // Split into two halves flying gently apart perpendicular to swipe angle
      const perpX = -Math.sin(cutAngle);
      const perpY = Math.cos(cutAngle);
      const sepSpeed = 62 + Math.random() * 28;
      const halfRot = fruit.rotation - cutAngle;

      [-1, 1].forEach((side) => {
        halves.push({
          def: fruit.def,
          x: fruit.x + perpX * side * (fruit.radius * 0.14),
          y: fruit.y + perpY * side * (fruit.radius * 0.14),
          vx: fruit.vx * 0.72 + perpX * side * sepSpeed,
          vy: Math.min(fruit.vy * 0.5, -55) + perpY * side * sepSpeed * 0.35,
          radius: fruit.radius,
          cutAngle,
          localRot: halfRot,
          spin: side * (1.2 + Math.random() * 0.9),
          side,
          alpha: 1
        });
      });

      // Juice particles & floating score popup
      effects.spawnJuiceBurst(fruit.x, fruit.y, fruit.def.juice, isGolden, cutAngle);
      effects.spawnPopup(fruit.x, fruit.y - fruit.radius * 0.35, "+" + pts, {
        color: isGolden ? "#fef08a" : "#ffffff",
        size: isGolden ? 30 : 23,
        subtext: isGolden ? "GOLDEN!" : "",
        isGolden,
        maxLife: isGolden ? 1.05 : 0.78
      });

      if (isGolden) {
        goldenGlowTimer = 0.65;
        audio.playGolden();
        announce("Golden fruit sliced! Plus " + pts + " points.");
      } else {
        const pitch = 0.94 + Math.min(0.24, currentSwipeHits * 0.04) + Math.random() * 0.06;
        audio.playSlice(pitch);
      }

      // Show combo celebration gently when 2+ fruits are sliced in one swipe
      if (currentSwipeHits >= 2) {
        effects.spawnPopup(
          currentSwipeLastPos.x,
          Math.max(106, currentSwipeLastPos.y - baseRadius * 2.15),
          `COMBO x${currentSwipeHits}`,
          {
            color: "#fde047",
            size: 26,
            subtext: `+${comboBonus} bonus`,
            isCombo: true,
            maxLife: 1.05,
            vy: -68
          }
        );
        audio.playCombo(currentSwipeHits);
        announce(`Combo ${currentSwipeHits}!`);
      }
    }

    function handleSwipeSegment(a, b, swipeId) {
      if (state !== STATES.PLAYING) return;
      if (swipeId !== currentSwipeId) {
        currentSwipeId = swipeId;
        currentSwipeHits = 0;
      }

      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        if (!f.sliced && segmentIntersectsCircle(a.x, a.y, b.x, b.y, f.x, f.y, f.hitRadius)) {
          sliceFruit(f, angle, { x: f.x, y: f.y });
          fruits.splice(i, 1);
        }
      }
    }

    function startLoop() {
      if (rafId) return;
      lastFrameMs = performance.now();
      rafId = root.requestAnimationFrame(loop);
    }

    function stopLoop() {
      if (rafId) {
        root.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function updateBackgroundOrbs(dt) {
      if (reducedMotion) return;
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        o.nx += o.vx * dt;
        o.ny += o.vy * dt;
        if (o.nx < -0.15) o.nx = 1.15;
        if (o.nx > 1.15) o.nx = -0.15;
        if (o.ny < -0.15) o.ny = 1.15;
        if (o.ny > 1.15) o.ny = -0.15;
      }
    }

    function stepSimulation(dt) {
      simTime += dt;
      if (goldenGlowTimer > 0) goldenGlowTimer = Math.max(0, goldenGlowTimer - dt);
      updateBackgroundOrbs(dt);

      if (state === STATES.PLAYING || state === STATES.START) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnWave();
          // Relaxed, calm, steady rhythm (slightly gentler on start-screen background)
          spawnTimer = state === STATES.START ? 2.1 + Math.random() * 0.7 : 1.25 + Math.random() * 0.65;
        }
      }

      // Update whole fruits
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        f.vy += gravity * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rotation += f.rotSpeed * dt;

        // Soft horizontal boundary nudge to keep fruits in visible screen
        if (f.x < f.radius && f.vx < 0) f.vx = -f.vx * 0.55;
        if (f.x > viewW - f.radius && f.vx > 0) f.vx = -f.vx * 0.55;

        // Quietly remove missed fruits with zero penalty
        if (f.vy > 0 && f.y > viewH + f.radius * 2.2) {
          fruits.splice(i, 1);
        }
      }

      // Update sliced halves
      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.vy += gravity * 1.05 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.cutAngle += h.spin * dt;
        if (h.y > viewH * 0.72 && h.vy > 0) {
          h.alpha -= dt * 1.15;
        }
        if (h.alpha <= 0 || h.y > viewH + h.radius * 2.5) {
          halves.splice(i, 1);
        }
      }

      effects.update(dt);
    }

    function renderBackground() {
      const grad = ctx.createLinearGradient(0, 0, viewW * 0.35, viewH);
      grad.addColorStop(0, "#14333b");
      grad.addColorStop(0.5, "#1d4b52");
      grad.addColorStop(1, "#243f2d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Warm subtle upper orchard glow
      const warm = ctx.createRadialGradient(viewW * 0.5, viewH * 0.22, 10, viewW * 0.5, viewH * 0.22, Math.max(viewW, viewH) * 0.62);
      warm.addColorStop(0, "rgba(253, 230, 138, 0.14)");
      warm.addColorStop(0.55, "rgba(52, 211, 153, 0.05)");
      warm.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, viewW, viewH);

      // Soft drifting orchard bokeh
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        ctx.fillStyle = o.hue;
        ctx.beginPath();
        ctx.arc(o.nx * viewW, o.ny * viewH, o.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Very subtle golden aura on golden fruit slice (never a harsh flash)
      if (goldenGlowTimer > 0) {
        const gAlpha = (goldenGlowTimer / 0.65) * 0.12;
        ctx.fillStyle = `rgba(253, 224, 71, ${gAlpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Gentle vignette so bright fruits pop comfortably
      const vig = ctx.createRadialGradient(
        viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34,
        viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(6, 18, 20, 0.36)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    function renderFrame(nowMs) {
      renderBackground();

      // Sliced halves behind whole fruits
      for (let i = 0; i < halves.length; i++) {
        NS.fruits.renderHalf(ctx, halves[i]);
      }

      // Whole fruits
      for (let i = 0; i < fruits.length; i++) {
        NS.fruits.renderFruit(ctx, fruits[i], simTime);
      }

      // Particles, splash rings & floating score popups
      effects.render(ctx);

      // Swipe blade trail
      if (state === STATES.PLAYING) {
        effects.renderTrail(ctx, controls.getTrail(nowMs), goldenGlowTimer, nowMs);
      }
    }

    function loop(nowMs) {
      if (state === STATES.PAUSED || state === STATES.SUMMARY) {
        rafId = 0;
        return;
      }
      const rawDt = (nowMs - lastFrameMs) / 1000;
      lastFrameMs = nowMs;
      const dt = Math.max(0.001, Math.min(rawDt, 0.05));

      stepSimulation(dt);
      renderFrame(nowMs);
      rafId = root.requestAnimationFrame(loop);
    }

    // Screen Transitions
    function releaseModalFocus() {
      if (a11y && typeof a11y.releaseFocus === "function") {
        a11y.releaseFocus();
      }
    }

    function showStartScreen() {
      releaseModalFocus();
      state = STATES.START;
      fruits = [];
      halves = [];
      effects.clear();
      controls.resetTrail();

      screenStart.hidden = false;
      hud.hidden = true;
      screenPause.hidden = true;
      screenSummary.hidden = true;
      if (swipeHint) swipeHint.hidden = true;

      syncScoreUI(false);
      syncAudioUI();
      spawnTimer = 0.25;
      startLoop();
    }

    function startSession() {
      audio.unlock();
      audio.playClick();
      releaseModalFocus();

      state = STATES.PLAYING;
      score = 0;
      sessionStartBest = bestScore;
      sessionSliced = 0;
      sessionBestCombo = 0;
      spawnsSinceGolden = 0;
      goldenGlowTimer = 0;
      hintShownThisSession = false;
      currentSwipeHits = 0;

      fruits = [];
      halves = [];
      effects.clear();
      controls.resetTrail();

      screenStart.hidden = true;
      screenPause.hidden = true;
      screenSummary.hidden = true;
      hud.hidden = false;
      if (swipeHint) swipeHint.hidden = false;

      syncScoreUI(false);
      syncAudioUI();
      audio.resumeMusic();

      // Immediate welcoming launch of 2 fruits so gameplay feels instant and alive
      spawnSingleFruit(0.32, false);
      spawnSingleFruit(0.68, false);
      spawnTimer = 1.4;
      startLoop();
      announce("Fruit Slice started. Swipe to slice fruits.");
    }

    function pauseGame() {
      if (state !== STATES.PLAYING) return;
      state = STATES.PAUSED;
      stopLoop();
      audio.pauseMusic();
      controls.resetTrail();

      if (pauseScore) pauseScore.textContent = String(score);
      if (pauseBest) pauseBest.textContent = String(bestScore);
      if (pauseSliced) pauseSliced.textContent = String(sessionSliced);
      syncAudioUI();

      screenPause.hidden = false;
      renderFrame(performance.now());
      if (a11y && typeof a11y.trapFocus === "function") {
        a11y.trapFocus(screenPause, {
          initialFocus: btnResume,
          onEscape: resumeGame
        });
      }
      announce("Game paused.");
    }

    function resumeGame() {
      if (state !== STATES.PAUSED) return;
      audio.unlock();
      audio.playClick();
      releaseModalFocus();

      state = STATES.PLAYING;
      screenPause.hidden = true;
      audio.resumeMusic();
      startLoop();
      announce("Game resumed.");
    }

    function endSession() {
      if (state !== STATES.PLAYING && state !== STATES.PAUSED) return;
      releaseModalFocus();
      state = STATES.SUMMARY;
      stopLoop();
      audio.pauseMusic();
      audio.playSessionEnd();
      controls.resetTrail();
      persist();

      screenPause.hidden = true;
      hud.hidden = true;
      if (swipeHint) swipeHint.hidden = true;

      if (summaryScore) summaryScore.textContent = String(score);
      if (summaryBest) summaryBest.textContent = String(bestScore);
      if (summarySliced) summarySliced.textContent = String(sessionSliced);
      if (summaryCombo) summaryCombo.textContent = sessionBestCombo >= 2 ? "x" + sessionBestCombo : "—";
      if (summaryBadge) summaryBadge.hidden = !(score > 0 && score > sessionStartBest);

      screenSummary.hidden = false;
      if (a11y && typeof a11y.trapFocus === "function") {
        a11y.trapFocus(screenSummary, {
          initialFocus: btnPlayAgain,
          onEscape: startSession
        });
      }
      announce("Session complete. Final score " + score + ".");
    }

    function toggleSound() {
      const next = !audio.isSoundEnabled();
      audio.setSoundEnabled(next);
      if (next) {
        audio.unlock().then((ok) => {
          if (ok) audio.playClick();
        });
      }
      syncAudioUI();
      persist();
    }

    function toggleMusic() {
      const next = !audio.isMusicEnabled();
      audio.setMusicEnabled(next);
      if (next) audio.unlock();
      syncAudioUI();
      persist();
    }

    // Wire up Pointer & Keyboard Controls
    const controls = NS.createControls(canvas, {
      canSlice: () => state === STATES.PLAYING,
      onUserGesture: () => {
        audio.unlock();
      },
      onSwipeStart: (id) => {
        currentSwipeId = id;
        currentSwipeHits = 0;
      },
      onSwipeSegment: handleSwipeSegment,
      onSwipeEnd: () => {
        currentSwipeHits = 0;
      },
      onTogglePause: () => {
        if (state === STATES.PLAYING) pauseGame();
        else if (state === STATES.PAUSED) resumeGame();
      },
      onToggleSound: toggleSound,
      onToggleFullscreen: () => {
        if (root.GPG && root.GPG.fullscreen) {
          root.GPG.fullscreen.toggle(document.documentElement);
        }
      },
      onQuickRestart: () => {
        if (state === STATES.PAUSED || state === STATES.SUMMARY) startSession();
      },
      onConfirmKey: (e) => {
        if (state === STATES.START && document.activeElement === document.body) {
          startSession();
          return true;
        }
        return false;
      }
    });

    // Bind UI Buttons
    if (btnPlay) btnPlay.addEventListener("click", startSession);
    if (btnHudPause) btnHudPause.addEventListener("click", () => {
      audio.playClick();
      pauseGame();
    });
    if (btnResume) btnResume.addEventListener("click", resumeGame);
    if (btnRestart) btnRestart.addEventListener("click", startSession);
    if (btnEndSession) btnEndSession.addEventListener("click", endSession);
    if (btnPlayAgain) btnPlayAgain.addEventListener("click", startSession);

    [btnHudSound, btnStartSound, btnPauseSound].forEach((btn) => {
      if (btn) btn.addEventListener("click", toggleSound);
    });
    [btnStartMusic, btnPauseMusic].forEach((btn) => {
      if (btn) btn.addEventListener("click", toggleMusic);
    });

    // Bind Fullscreen Buttons via shared helper
    const offFsHud = root.GPG && root.GPG.fullscreen
      ? root.GPG.fullscreen.bindButton(btnHudFullscreen, { target: document.documentElement })
      : () => {};
    const offFsStart = root.GPG && root.GPG.fullscreen
      ? root.GPG.fullscreen.bindButton(btnStartFullscreen, { target: document.documentElement })
      : () => {};

    // Resize & Viewport tracking
    const offVp = root.GPG && root.GPG.viewport
      ? root.GPG.viewport.onResize(resizeCanvas)
      : (() => {
          root.addEventListener("resize", resizeCanvas, { passive: true });
          return () => root.removeEventListener("resize", resizeCanvas);
        })();

    // Visibility handling: pause automatically when tab is hidden
    function onVisibilityChange() {
      if (document.hidden) {
        if (state === STATES.PLAYING) {
          wasPlayingBeforeHide = true;
          pauseGame();
        } else {
          stopLoop();
          audio.pauseMusic();
        }
      } else {
        if (wasPlayingBeforeHide) {
          wasPlayingBeforeHide = false;
          // Stay gently paused so player never returns to surprise motion
        } else if (state === STATES.START) {
          startLoop();
        }
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Register Offline Service Worker
    if (root.GPG && root.GPG.registerSW) {
      root.addEventListener("load", () => {
        root.GPG.registerSW("./service-worker.js", "./");
      });
    }

    // Record recently played in hub storage
    if (root.GPG && root.GPG.recordRecentGame) {
      root.GPG.recordRecentGame("fruit-slice");
    }

    // Clean teardown on page unload
    root.addEventListener("pagehide", () => {
      stopLoop();
      audio.pauseMusic();
    });

    // Initialize & expose lightweight read-only debug hook for automated tests
    resizeCanvas();
    showStartScreen();

    root.__GPFRUITSLICE__ = {
      getState: () => ({
        state,
        score,
        bestScore,
        sessionSliced,
        sessionBestCombo,
        soundEnabled: audio.isSoundEnabled(),
        musicEnabled: audio.isMusicEnabled(),
        activeFruits: fruits.length,
        halves: halves.length,
        fruits: fruits.map((f) => ({
          id: f.id,
          type: f.def.id,
          points: f.def.points,
          isGolden: Boolean(f.def.isGolden),
          x: f.x,
          y: f.y,
          radius: f.radius
        }))
      }),
      getFruitTypes: () => NS.fruits.LIST.map((f) => ({ id: f.id, points: f.points })),
      clearFruits: () => {
        fruits = [];
        halves = [];
        effects.clear();
        renderFrame(performance.now());
      },
      spawnTestFruit: (typeId, x, y, vx, vy) => {
        const def = typeId === "golden"
          ? NS.fruits.GOLDEN
          : (NS.fruits.LIST.find((f) => f.id === typeId) || NS.fruits.LIST[0]);
        const radius = baseRadius * (def.sizeMul || 1);
        const f = {
          id: nextFruitId++,
          def,
          x: x != null ? x : viewW * 0.5,
          y: y != null ? y : viewH * 0.5,
          vx: vx != null ? vx : 0,
          vy: vy != null ? vy : -120,
          radius,
          hitRadius: radius * 1.18,
          rotation: 0,
          rotSpeed: 0.4,
          phase: 0,
          sliced: false
        };
        fruits.push(f);
        renderFrame(performance.now());
        return { id: f.id, x: f.x, y: f.y, radius: f.radius, points: f.def.points };
      },
      destroy: () => {
        stopLoop();
        controls.destroy();
        audio.destroy();
        offMotion();
        offFsHud();
        offFsStart();
        offVp();
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
