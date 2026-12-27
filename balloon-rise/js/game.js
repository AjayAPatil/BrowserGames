/* ============================================================================
   Balloon Rise — Core Simulation, Controls & UI State Machine
   Zero-dependency pure JS. Works offline and on GitHub Pages.
   ============================================================================ */
(function (root) {
  "use strict";

  const D = root.BalloonData;
  const S = root.BalloonStorage;
  const A = root.BalloonAudio;
  const Spawner = root.BalloonSpawner;
  const R = root.BalloonRenderer;

  const PX_PER_METER = 10;
  const IS_LOW_END = typeof navigator !== "undefined" && (navigator.hardwareConcurrency || 4) <= 4;
  const MAX_PARTICLES = IS_LOW_END ? 95 : 160;
  const MAX_TRAILS = IS_LOW_END ? 48 : 80;

  let canvas, ctx;
  let viewW = 800;
  let viewH = 600;
  let rafId = 0;
  let lastTs = 0;
  let screen = "menu"; // menu | playing | paused | gameover | levelcomplete | challengefail | challengewin
  let activeModal = null;

  // Input state
  const keys = { left: false, right: false };
  const touchBtn = { left: false, right: false };
  let dragActive = false;
  let dragTargetX = null;
  let pointerId = null;

  // Live run state
  let run = null;
  let spawner = null;
  let ambientTime = 0;

  function makeInitialRun(mode, options) {
    const save = S.load();
    const opts = options || {};
    const levelCfg = mode === "level" ? D.getLevel(opts.levelId || 1) : null;
    const challengeCfg = mode === "challenge" ? D.getChallenge(opts.challengeId || 1) : null;

    let envId = "countryside";
    if (mode === "level" && levelCfg) envId = levelCfg.env;
    else if (mode === "challenge" && challengeCfg) envId = challengeCfg.env;
    else if (save.selectedEnv && save.selectedEnv !== "auto" && save.unlockedEnvs.includes(save.selectedEnv)) {
      envId = save.selectedEnv;
    } else if (mode === "relaxed") {
      envId = "rainbow_world";
    }

    const startLives = mode === "challenge" && challengeCfg ? challengeCfg.startLives : D.START_LIVES;
    const weather = mode === "level" && levelCfg ? levelCfg.weather : D.getEnv(envId).weather;
    const evoStageObj = D.getEvolutionStage(save.evolutionStars);
    const compObj = D.getCompanion(save.selectedCompanion);

    return {
      mode,
      levelCfg,
      challengeCfg,
      envId,
      weather,
      pxPerMeter: PX_PER_METER,
      time: 0,
      cameraY: 0,
      worldTopY: 0,
      heightM: 0,
      maxHeightM: 0,
      checkpointM: 0,
      checkpointsHit: new Set(),
      score: 0,
      coins: 0,
      stars: 0,
      balloonsCollected: 0,
      breaks: 0,
      orbs: 0,
      combo: 0,
      comboTimer: 0,
      cleanFlightTimer: 0,
      flyAccumSec: 0,
      lives: startLives,
      timeRemaining: challengeCfg ? challengeCfg.timeLimit : 0,
      storedPowerup: null,
      lastGapX: viewW / 2,
      nextRowY: -220,
      nextIslandY: -780,
      nextPortalY: -1150,
      nextEvoStarY: -520,
      obstacles: [],
      items: [],
      islands: [],
      portals: [],
      windZones: [],
      particles: [],
      trails: [],
      popups: [],
      familyFollowers: [],
      companion: { id: save.selectedCompanion, x: viewW / 2 + 48, y: viewH * 0.72, vx: 0 },
      bonusArea: null,
      savedMainState: null,
      evoStage: evoStageObj.stage,
      evoAuraColor: evoStageObj.auraColor,
      evoStarCounter: 0,
      revealHidden: compObj.ability === "reveal",
      showCompanions: save.settings.showCompanions !== false,
      showVfx: save.settings.showVisualEffects !== false,
      trailSpawnTimer: 0,
      flashAlpha: 0,
      flashColor: null,
      gameOverPopped: false,
      slowMoFactor: 1,
      speedMult: 1,
      envCycleIdx: D.ENVIRONMENTS.findIndex((e) => e.id === envId),
      reducedMotion: !!save.settings.reducedMotion,
      player: {
        x: viewW / 2,
        y: 0,
        vx: 0,
        vy: 0,
        r: mode === "relaxed" ? 24 : 25,
        skinId: save.selectedSkin,
        orbOverride: null,
        prevPrimary: null,
        prevSecondary: null,
        colorBlend: 1,
        invulnTimer: 0,
        speedTimer: 0,
        superSpeedTimer: 0,
        shieldTimer: 0,
        goldenShieldTimer: 0,
        rainbowTimer: 0,
        magnetTimer: 0,
        slowTimer: 0,
        doubleCoinsTimer: 0,
        ghostTimer: 0,
        wingsTimer: 0,
        goldenEventTimer: 0
      }
    };
  }

  function $(id) {
    return document.getElementById(id);
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vv = window.visualViewport;
    viewW = Math.max(300, Math.round((vv && vv.width) || window.innerWidth));
    viewH = Math.max(320, Math.round((vv && vv.height) || window.innerHeight));
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = viewW + "px";
    canvas.style.height = viewH + "px";
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (run) {
      run.player.x = Math.max(run.player.r + 12, Math.min(viewW - run.player.r - 12, run.player.x));
      spawner = Spawner.createRowSpawner({ worldW: viewW });
    }
  }

  function addPopup(x, y, text, color, size) {
    if (!run) return;
    run.popups.push({ x, y, text, color: color || "#fef08a", size: size || 18, life: 0.95, maxLife: 0.95 });
    if (run.popups.length > 24) run.popups.shift();
  }

  function addParticles(x, y, color, count, shape, speed) {
    if (!run) return;
    const maxC = run.reducedMotion ? Math.min(4, count) : count;
    for (let i = 0; i < maxC; i++) {
      if (run.particles.length >= MAX_PARTICLES) run.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (speed || 150) * (0.4 + Math.random() * 0.9);
      run.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: shape === "rect" ? 4 + Math.random() * 5 : 3 + Math.random() * 5,
        color,
        shape: shape || "circle",
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 8,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85
      });
    }
  }

  function addRing(x, y, color, r) {
    if (!run) return;
    run.particles.push({
      x, y, vx: 0, vy: 0, r: r || 18, color, shape: "ring", rot: 0, rotV: 0, life: 0.42, maxLife: 0.42
    });
  }

  function worldToScreenY(wy) {
    return viewH * 0.72 + (wy - run.worldTopY);
  }

  function addEvolutionStars(count, sx, sy) {
    const save = S.load();
    const comp = D.getCompanion(save.selectedCompanion);
    let gain = Math.max(1, count || 1);
    if (run && comp.ability === "evolution") {
      run.evoStarCounter++;
      if (run.evoStarCounter % 2 === 0) gain += 1;
    }
    const prevStage = D.getEvolutionStage(save.evolutionStars).stage;
    save.evolutionStars += gain;
    const nextStageObj = D.getEvolutionStage(save.evolutionStars);
    save.evolutionStage = nextStageObj.stage;
    S.addMissionProgress("evoStars", gain);
    S.save();

    if (run) {
      run.evoStage = nextStageObj.stage;
      run.evoAuraColor = nextStageObj.auraColor;
      addPopup(sx || run.player.x, (sy || worldToScreenY(run.player.y)) - 22, `🌠 +${gain} EVO STAR`, "#e879f9", 18);
      addParticles(sx || run.player.x, sy || worldToScreenY(run.player.y), "#e879f9", 12, "circle", 170);
      if (nextStageObj.stage > prevStage) {
        A.sfx.evolve();
        run.flashAlpha = 0.55;
        run.flashColor = "rgba(232,121,249,ALPHA)";
        addRing(run.player.x, worldToScreenY(run.player.y), "#facc15", 38);
        addParticles(run.player.x, worldToScreenY(run.player.y), "#fde047", 26, "circle", 250);
        addPopup(viewW / 2, viewH * 0.36, `✨ EVOLVED: ${nextStageObj.name}!`, "#fde047", 23);
        showToast(`🌟 Evolved into ${nextStageObj.icon} ${nextStageObj.name}!`);
      } else {
        A.sfx.star();
      }
    }
  }

  function syncFamilyFollowers(dt) {
    if (!run) return;
    const save = S.load();
    const targetCount = Math.max(0, Math.min(run.lives - 1, save.maxFamilySize - 1, 9));
    while (run.familyFollowers.length < targetCount) {
      const idx = run.familyFollowers.length;
      const bId = save.unlockedFamily[idx % save.unlockedFamily.length] || "blue";
      const meta = D.FAMILY_BALLOONS.find((b) => b.id === bId) || D.FAMILY_BALLOONS[idx % D.FAMILY_BALLOONS.length];
      run.familyFollowers.push({
        x: run.player.x,
        y: worldToScreenY(run.player.y) + 28,
        phase: idx * 1.15,
        meta
      });
    }
    while (run.familyFollowers.length > targetCount) {
      run.familyFollowers.pop();
    }

    const px = run.player.x;
    const py = worldToScreenY(run.player.y);
    const form = save.selectedFormation || "v";
    const t = run.time;
    run.familyFollowers.forEach((fb, i) => {
      let tx = px;
      let ty = py + 34;
      if (form === "line") {
        tx = px + Math.sin(t * 2.5 + i) * 6;
        ty = py + 36 + i * 27;
      } else if (form === "circle") {
        const ang = t * 1.6 + (i / Math.max(1, targetCount)) * Math.PI * 2;
        tx = px + Math.cos(ang) * 48;
        ty = py + Math.sin(ang) * 34 + 6;
      } else if (form === "v") {
        const side = i % 2 === 0 ? -1 : 1;
        const row = Math.floor(i / 2) + 1;
        tx = px + side * row * 28;
        ty = py + row * 24 + 8;
      } else {
        tx = px + Math.sin(t * 1.4 + fb.phase) * 52;
        ty = py + 32 + Math.cos(t * 1.2 + fb.phase * 1.3) * 26;
      }
      fb.x += (tx - fb.x) * Math.min(1, dt * 8.5);
      fb.y += (ty - fb.y) * Math.min(1, dt * 8.5);
    });
  }

  function updateCompanion(dt) {
    if (!run || !run.companion || !run.showCompanions) return;
    const comp = run.companion;
    const meta = D.getCompanion(comp.id);
    if (!meta || meta.id === "none") return;
    const px = run.player.x;
    const py = worldToScreenY(run.player.y);
    const t = run.time;
    let tx = px + 44;
    let ty = py - 24;
    if (meta.orbit === "figure8") {
      tx = px + Math.sin(t * 2.2) * 58;
      ty = py - 18 + Math.sin(t * 4.4) * 20;
    } else if (meta.orbit === "circle") {
      tx = px + Math.cos(t * 2.1) * 54;
      ty = py - 12 + Math.sin(t * 2.1) * 30;
    } else if (meta.orbit === "zig") {
      tx = px - 46 + Math.sin(t * 4.2) * 16;
      ty = py - 28 + Math.cos(t * 3.1) * 14;
    } else if (meta.orbit === "trail") {
      tx = px - 44;
      ty = py + 24 + Math.sin(t * 2.5) * 10;
    } else if (meta.orbit === "float") {
      tx = px + 48;
      ty = py - 34 + Math.sin(t * 1.6) * 9;
    } else {
      tx = px + 46 + Math.sin(t * 1.8) * 8;
      ty = py - 18 + Math.cos(t * 2.4) * 8;
    }
    const oldX = comp.x;
    comp.x += (tx - comp.x) * Math.min(1, dt * 6.5);
    comp.y += (ty - comp.y) * Math.min(1, dt * 6.5);
    comp.vx = (comp.x - oldX) / Math.max(0.001, dt);
  }

  function enterSkyIsland(islandId) {
    if (!run || run.bonusArea) return;
    const meta = D.getIsland(islandId);
    const save = S.load();
    A.sfx.island();
    run.savedMainState = {
      envId: run.envId,
      weather: run.weather,
      playerY: run.player.y,
      obstacles: run.obstacles,
      items: run.items,
      nextRowY: run.nextRowY
    };
    run.obstacles = [];
    run.items = [];
    run.windZones = [];
    run.envId = meta.env;
    run.weather = D.getEnv(meta.env).weather;
    run.flashAlpha = 0.5;
    run.flashColor = "rgba(255,255,255,ALPHA)";
    run.bonusArea = {
      kind: "island",
      id: meta.id,
      name: meta.name,
      emoji: meta.emoji,
      timeLeft: meta.duration,
      safe: true,
      rewardCoins: meta.rewardCoins,
      evoStars: meta.evoStars,
      rareItem: meta.rareItem
    };

    const isFirst = !save.discoveredIslands.includes(meta.id);
    if (isFirst) {
      save.discoveredIslands.push(meta.id);
      if (meta.rareItem && !save.rareCollectibles.includes(meta.rareItem)) {
        save.rareCollectibles.push(meta.rareItem);
      }
      // Reward a bonus family balloon on first discovery of certain islands
      const bonusFam = D.FAMILY_BALLOONS.find((b) => !save.unlockedFamily.includes(b.id));
      if (bonusFam) save.unlockedFamily.push(bonusFam.id);
    }
    S.addMissionProgress("islands", 1);
    S.save();

    // Populate generous bonus island items right ahead!
    for (let i = 0; i < 16; i++) {
      const ix = 64 + Math.random() * Math.max(80, viewW - 128);
      const iy = run.player.y - 110 - i * 68;
      if (i % 5 === 0) run.items.push(Spawner.createItem("evo_star", ix, iy, { r: 20 }));
      else if (i % 4 === 0 && (meta.event === "treasure" || meta.event === "coins")) {
        run.items.push(Spawner.createItem("treasure_balloon", ix, iy, { r: 24 }));
      } else if (meta.event === "stars" && i % 2 === 0) {
        run.items.push(Spawner.createItem("star", ix, iy));
      } else {
        run.items.push(Spawner.createItem("coin", ix, iy));
      }
    }
    addPopup(viewW / 2, viewH * 0.34, `${meta.emoji} ${meta.name}!`, "#fde047", 22);
    if (isFirst) showToast(`🏝️ Discovered ${meta.name}! Rare: ${meta.rareItem}`);
  }

  function enterPortal(portalId) {
    if (!run || run.bonusArea) return;
    const meta = D.getPortal(portalId);
    const save = S.load();
    A.sfx.portal();
    run.savedMainState = {
      envId: run.envId,
      weather: run.weather,
      playerY: run.player.y,
      obstacles: run.obstacles,
      items: run.items,
      nextRowY: run.nextRowY
    };
    run.obstacles = [];
    run.items = [];
    run.windZones = [];
    run.envId = meta.env;
    run.weather = meta.id === "rainbow_portal" ? "sparkles" : D.getEnv(meta.env).weather;
    run.flashAlpha = 0.65;
    run.flashColor = "rgba(167,139,250,ALPHA)";
    run.bonusArea = {
      kind: "portal",
      id: meta.id,
      name: meta.name,
      emoji: meta.emoji,
      timeLeft: meta.duration,
      safe: true,
      rewardCoins: meta.rewardCoins,
      evoStars: meta.bonusType === "evo" ? 3 : 1
    };

    if (meta.bonusType === "speed") {
      run.player.speedTimer = Math.max(run.player.speedTimer, meta.duration);
    } else if (meta.bonusType === "relax") {
      run.player.shieldTimer = Math.max(run.player.shieldTimer, meta.duration);
    }

    if (!save.discoveredPortals.includes(meta.id)) {
      save.discoveredPortals.push(meta.id);
    }
    S.addMissionProgress("portals", 1);
    S.save();

    // Populate portal bonus corridor
    for (let i = 0; i < 18; i++) {
      const ix = 64 + Math.random() * Math.max(80, viewW - 128);
      const iy = run.player.y - 105 - i * 68;
      if (meta.bonusType === "evo" && i % 3 === 0) {
        run.items.push(Spawner.createItem("evo_star", ix, iy, { r: 20 }));
      } else if (meta.bonusType === "stars" && i % 2 === 0) {
        run.items.push(Spawner.createItem("star", ix, iy));
      } else if (meta.bonusType === "treasure" && i % 4 === 0) {
        run.items.push(Spawner.createItem("mystery_box", ix, iy, { r: 24 }));
      } else {
        run.items.push(Spawner.createItem("coin", ix, iy));
      }
    }
    addPopup(viewW / 2, viewH * 0.34, `${meta.emoji} ${meta.name}!`, "#fde047", 22);
  }

  function exitBonusArea() {
    if (!run || !run.bonusArea) return;
    const area = run.bonusArea;
    const save = S.load();
    save.coins += area.rewardCoins || 40;
    save.totalCoinsCollected += area.rewardCoins || 40;
    run.coins += area.rewardCoins || 40;
    if (area.evoStars) addEvolutionStars(area.evoStars, run.player.x, worldToScreenY(run.player.y));

    if (run.savedMainState) {
      run.envId = run.savedMainState.envId;
      run.weather = run.savedMainState.weather;
      run.obstacles = [];
      run.items = [];
      run.nextRowY = run.player.y - 240;
      run.savedMainState = null;
    }
    run.bonusArea = null;
    run.player.invulnTimer = Math.max(run.player.invulnTimer, 2.0);
    run.flashAlpha = 0.5;
    run.flashColor = "rgba(255,255,255,ALPHA)";
    A.sfx.checkpoint();
    addPopup(viewW / 2, viewH * 0.36, `Bonus Complete! +${area.rewardCoins}🪙`, "#4ade80", 22);
    S.save();
  }

  function checkAchievements() {
    const save = S.load();
    const earned = new Set(save.achievements);
    const newlyEarned = [];

    function unlock(id) {
      if (earned.has(id)) return;
      const meta = D.ACHIEVEMENTS.find((a) => a.id === id);
      if (!meta) return;
      earned.add(id);
      save.achievements.push(id);
      save.coins += meta.reward;
      newlyEarned.push(meta);
    }

    if (save.bestEndlessHeight >= 100 || (run && run.maxHeightM >= 100)) unlock("first_flight");
    if (save.bestEndlessHeight >= 500 || (run && run.maxHeightM >= 500)) unlock("sky_explorer");
    if (save.bestEndlessHeight >= 1200) unlock("stratosphere");
    if (save.totalCoinsCollected >= 100) unlock("coin_starter");
    if (save.totalCoinsCollected >= 500) unlock("coin_hoarder");
    if (save.totalStarsCollected >= 25) unlock("star_chaser");
    if (save.maxLivesHeld >= 10) unlock("balloon_friend");
    if (save.totalBreaks >= 30) unlock("box_breaker");
    if (save.totalOrbsCollected >= 10) unlock("rainbow_fan");
    if (save.totalPowerupsUsed >= 20) unlock("power_user");
    if (save.levelStars[5]) unlock("level_5");
    if (save.levelStars[15]) unlock("level_15");
    if (save.levelStars[30]) unlock("level_30");
    if (save.levelStars[50]) unlock("level_50");
    if (save.bestRelaxedHeight >= 300) unlock("relaxed_lover");
    if (Object.keys(save.completedChallenges).length >= 3) unlock("challenge_winner");
    if (save.unlockedSkins.length >= 4) unlock("fashionista");
    if (save.maxCombo >= 5) unlock("combo_king");

    if (newlyEarned.length > 0) {
      S.save();
      showToast(`🏆 Achievement: ${newlyEarned[0].name} (+${newlyEarned[0].reward}🪙)`);
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => { el.hidden = true; }, 250);
    }, 2800);
  }

  function applyPowerup(kind) {
    if (!run) return;
    const p = run.player;
    const meta = D.POWERUPS[kind];
    if (!meta) return;
    const save = S.load();
    save.totalPowerupsUsed++;
    const sy = worldToScreenY(p.y);

    switch (kind) {
      case "speed_boost":
        p.speedTimer = Math.max(p.speedTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 38, "SPEED BOOST!", "#facc15", 20);
        break;
      case "super_speed":
        p.superSpeedTimer = Math.max(p.superSpeedTimer, meta.duration);
        A.sfx.powerup();
        addRing(p.x, sy, "#f97316", 24);
        addPopup(p.x, sy - 42, "SUPER SPEED! 🚀", "#fde047", 22);
        break;
      case "shield": {
        const evoBonus = D.getEvolutionStage(save.evolutionStars).shieldBonus;
        const compBonus = D.getCompanion(save.selectedCompanion).ability === "shield" ? 2.0 : 0;
        p.shieldTimer = Math.max(p.shieldTimer, meta.duration + evoBonus + compBonus);
        A.sfx.shield();
        addRing(p.x, sy, "#38bdf8", 28);
        addPopup(p.x, sy - 40, "SHIELD!", "#7dd3fc", 20);
        break;
      }
      case "golden_shield": {
        const evoBonus = D.getEvolutionStage(save.evolutionStars).shieldBonus;
        const compBonus = D.getCompanion(save.selectedCompanion).ability === "shield" ? 2.0 : 0;
        p.goldenShieldTimer = Math.max(p.goldenShieldTimer, meta.duration + evoBonus + compBonus);
        A.sfx.shield();
        addRing(p.x, sy, "#facc15", 30);
        addPopup(p.x, sy - 40, "GOLDEN SHIELD!", "#fef08a", 21);
        break;
      }
      case "rainbow_star":
        p.rainbowTimer = Math.max(p.rainbowTimer, meta.duration);
        A.sfx.star();
        addRing(p.x, sy, "#ec4899", 30);
        addPopup(p.x, sy - 42, "RAINBOW INVINCIBLE!", "#f9a8d4", 21);
        break;
      case "magnet":
        p.magnetTimer = Math.max(p.magnetTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 40, "COIN MAGNET!", "#fca5a5", 20);
        break;
      case "slow_motion":
        p.slowTimer = Math.max(p.slowTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 40, "SLOW MOTION!", "#67e8f9", 20);
        break;
      case "double_coins":
        p.doubleCoinsTimer = Math.max(p.doubleCoinsTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 40, "2x COINS!", "#fde047", 20);
        break;
      case "ghost":
        p.ghostTimer = Math.max(p.ghostTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 40, "GHOST MODE!", "#ddd6fe", 20);
        break;
      case "wings":
        p.wingsTimer = Math.max(p.wingsTimer, meta.duration);
        A.sfx.powerup();
        addPopup(p.x, sy - 40, "WINGS ACTIVE!", "#e0f2fe", 20);
        break;
    }
    addParticles(p.x, sy, meta.color, 12, "circle", 160);
    S.save();
  }

  function activateStoredPowerup() {
    if (!run || screen !== "playing" || !run.storedPowerup) return;
    const kind = run.storedPowerup;
    run.storedPowerup = null;
    applyPowerup(kind);
    updateHUD();
  }

  function collectItem(it) {
    if (!run || it.collected) return;
    it.collected = true;
    const p = run.player;
    const sy = worldToScreenY(it.y);
    const save = S.load();

    // Combo bump
    run.combo++;
    run.comboTimer = 2.6;
    if (run.combo > save.maxCombo) save.maxCombo = run.combo;
    const evoMeta = D.getEvolutionStage(save.evolutionStars);
    const compMeta = D.getCompanion(save.selectedCompanion);
    const coinMult = (p.doubleCoinsTimer > 0 ? 2 : 1) * evoMeta.coinMult * (compMeta.ability === "coin_bonus" ? 1.15 : 1);

    switch (it.kind) {
      case "evo_star": {
        addEvolutionStars(1, it.x, sy);
        break;
      }
      case "coin": {
        const gain = Math.max(1, Math.round(coinMult));
        run.coins += gain;
        run.score += Math.round((10 * gain + Math.min(25, run.combo * 2)) * (compMeta.ability === "score" ? 1.15 : 1));
        save.coins += gain;
        save.totalCoinsCollected += gain;
        S.addMissionProgress("coins", gain);
        A.sfx.coin(run.combo);
        addParticles(it.x, sy, "#facc15", 6, "circle", 120);
        if (run.combo >= 3) {
          addPopup(it.x, sy - 10, `+${gain} x${run.combo}`, "#fde047", 15);
        } else {
          addPopup(it.x, sy - 10, `+${gain}`, "#fef08a", 15);
        }
        break;
      }
      case "star": {
        const gain = 5 * coinMult;
        run.stars++;
        run.coins += gain;
        run.score += 60 + run.combo * 4;
        save.coins += gain;
        save.totalCoinsCollected += gain;
        save.totalStarsCollected++;
        A.sfx.star();
        addParticles(it.x, sy, "#fde047", 14, "circle", 170);
        addPopup(it.x, sy - 14, `⭐ +${gain}`, "#fde047", 20);
        break;
      }
      case "extra_balloon":
      case "heart": {
        if (run.lives < D.MAX_LIVES) {
          run.lives++;
          run.balloonsCollected++;
          save.totalBalloonsCollected++;
          S.addMissionProgress("balloons", 1);
          if (run.lives > save.maxLivesHeld) save.maxLivesHeld = run.lives;
          addPopup(it.x, sy - 18, it.kind === "heart" ? "💖 +1 LIFE" : "🎈 +1 BALLOON", "#fda4af", 19);
        } else {
          run.coins += 15;
          save.coins += 15;
          save.totalCoinsCollected += 15;
          addPopup(it.x, sy - 18, "MAX! +15🪙", "#fef08a", 18);
        }
        A.sfx.balloon();
        addParticles(it.x, sy, "#fb7185", 10, "circle", 140);
        break;
      }
      case "colour_orb": {
        const col = it.colourData || D.COLOUR_ORBS[0];
        const skin = D.getSkin(p.skinId);
        p.prevPrimary = p.orbOverride ? p.orbOverride.primary : skin.primary;
        p.prevSecondary = p.orbOverride ? p.orbOverride.secondary : skin.secondary;
        p.orbOverride = col;
        p.colorBlend = 0;
        run.orbs++;
        run.score += 35;
        save.totalOrbsCollected++;
        A.sfx.colourOrb();
        addRing(it.x, sy, col.primary, 18);
        addParticles(it.x, sy, col.primary, 14, "circle", 175);
        addPopup(it.x, sy - 18, `${col.name}!`, "#ffffff", 19);
        break;
      }
      case "treasure_balloon":
      case "mystery_box": {
        A.sfx.mystery();
        const roll = Math.random();
        if (roll < 0.45) {
          const bonus = 30 * coinMult;
          run.coins += bonus;
          save.coins += bonus;
          save.totalCoinsCollected += bonus;
          addPopup(it.x, sy - 20, `🎁 +${bonus} COINS!`, "#fde047", 21);
        } else if (roll < 0.72) {
          if (run.lives < D.MAX_LIVES) run.lives++;
          applyPowerup("shield");
          addPopup(it.x, sy - 20, "🎁 +1 LIFE & SHIELD!", "#7dd3fc", 20);
        } else {
          applyPowerup("rainbow_star");
        }
        addParticles(it.x, sy, "#facc15", 18, "rect", 210);
        break;
      }
      case "golden_event": {
        A.sfx.star();
        p.goldenEventTimer = 8;
        p.doubleCoinsTimer = Math.max(p.doubleCoinsTimer, 8);
        const bonus = 40;
        run.coins += bonus;
        save.coins += bonus;
        save.totalCoinsCollected += bonus;
        addRing(it.x, sy, "#facc15", 34);
        addParticles(it.x, sy, "#fde047", 24, "circle", 230);
        addPopup(it.x, sy - 24, "GOLDEN EVENT! +40🪙", "#fef08a", 22);
        // Shower nearby bonus coins!
        for (let i = 0; i < 6; i++) {
          run.items.push(Spawner.createItem("coin", 60 + Math.random() * (viewW - 120), run.player.y - 160 - i * 48));
        }
        break;
      }
      default: {
        // Store OR auto-activate power-up (if already holding one, activate immediately!)
        const meta = D.POWERUPS[it.kind];
        if (meta) {
          if (meta.storable && !run.storedPowerup && it.kind !== "speed_boost") {
            run.storedPowerup = it.kind;
            A.sfx.powerup();
            addPopup(it.x, sy - 18, `${meta.icon} READY (SPACE)`, meta.color, 17);
          } else {
            applyPowerup(it.kind);
          }
        }
      }
    }
    S.save();
  }

  function breakObstacle(ob) {
    ob.broken = true;
    run.breaks++;
    run.score += 25;
    S.load().totalBreaks++;
    const sy = worldToScreenY(ob.y);
    A.sfx.breakBox(ob.type);
    const colMap = {
      wooden_box: "#d97706",
      glass_block: "#bae6fd",
      ice_block: "#7dd3fc",
      paper_wall: "#fef08a",
      bubble_wall: "#c4b5fd",
      thin_branch: "#92400e",
      moving_cloud: "#ffffff",
      spikes: "#cbd5e1",
      thorny_branch: "#a855f7",
      cactus: "#22c55e",
      bird: "#ef4444",
      rotating_blade: "#94a3b8",
      fire_ball: "#f97316",
      lightning_cloud: "#475569",
      windmill: "#fbbf24",
      moving_platform: "#818cf8",
      floating_rock: "#64748b"
    };
    addParticles(ob.x, sy, colMap[ob.type] || "#ffffff", 14, ob.type === "bubble_wall" ? "circle" : "rect", 190);
    addPopup(ob.x, sy - 14, "+25", "#ffffff", 16);
  }

  function damagePlayer(ob) {
    if (!run) return;
    const p = run.player;
    const sy = worldToScreenY(p.y);

    // ABSOLUTE RULE: Relaxed Mode & safe bonus areas NEVER pop or end the game!
    if (run.mode === "relaxed" || (run.bonusArea && run.bonusArea.safe)) {
      breakObstacle(ob);
      return;
    }

    // Invulnerability / Ghost / Rainbow / Super Speed / Golden Event
    if (p.ghostTimer > 0 || p.rainbowTimer > 0 || p.superSpeedTimer > 0 || p.goldenEventTimer > 0) {
      if (p.rainbowTimer > 0 || p.superSpeedTimer > 0 || p.goldenEventTimer > 0) {
        breakObstacle(ob);
      }
      return;
    }

    // Golden shield smashes obstacle and saves balloon
    if (p.goldenShieldTimer > 0) {
      p.goldenShieldTimer = 0;
      p.invulnTimer = 1.4;
      breakObstacle(ob);
      addRing(p.x, sy, "#facc15", 34);
      addPopup(p.x, sy - 30, "SHIELD SMASH!", "#fef08a", 19);
      A.sfx.shield();
      return;
    }

    // Bubble shield absorbs hit
    if (p.shieldTimer > 0) {
      p.shieldTimer = 0;
      p.invulnTimer = 1.5;
      ob.broken = true;
      addRing(p.x, sy, "#38bdf8", 32);
      addParticles(p.x, sy, "#bae6fd", 14, "circle", 180);
      addPopup(p.x, sy - 30, "BLOCKED!", "#7dd3fc", 19);
      A.sfx.shield();
      return;
    }

    if (p.invulnTimer > 0) return;

    // Lose one balloon life!
    run.lives = Math.max(0, run.lives - 1);
    run.cleanFlightTimer = 0;
    run.combo = 0;
    p.invulnTimer = 2.0;
    ob.hitCooldown = 0.8;
    A.sfx.pop();
    addRing(p.x, sy, "#f43f5e", 26);
    addParticles(p.x, sy, D.getSkin(p.skinId).primary, 20, "circle", 240);
    addPopup(p.x, sy - 36, "POP! -1", "#fda4af", 22);

    if (run.lives <= 0) {
      run.gameOverPopped = true;
      finishGameOver();
    }
  }

  function finishGameOver() {
    const save = S.load();
    if (run.mode === "endless") {
      if (run.maxHeightM > save.bestEndlessHeight) save.bestEndlessHeight = run.maxHeightM;
      if (run.score > save.bestEndlessScore) save.bestEndlessScore = run.score;
    }
    S.save();
    checkAchievements();
    A.sfx.gameOver();
    screen = run.mode === "challenge" ? "challengefail" : "gameover";
    showEndOverlay();
  }

  function finishLevelComplete() {
    const save = S.load();
    const lv = run.levelCfg;
    const stars = run.lives >= 3 ? 3 : run.lives === 2 ? 2 : 1;
    const prev = save.levelStars[lv.id] || 0;
    if (stars > prev) save.levelStars[lv.id] = stars;
    if (run.maxHeightM > (save.levelBestHeight[lv.id] || 0)) {
      save.levelBestHeight[lv.id] = run.maxHeightM;
    }
    if (lv.id >= save.unlockedLevel && lv.id < D.TOTAL_LEVELS) {
      save.unlockedLevel = lv.id + 1;
    }
    // Unlock environment tied to level progression
    const nextEnv = D.ENVIRONMENTS.find((e) => e.unlockLevel <= save.unlockedLevel && !save.unlockedEnvs.includes(e.id));
    if (nextEnv) save.unlockedEnvs.push(nextEnv.id);

    const bonusCoins = lv.rewardCoins + stars * 12;
    save.coins += bonusCoins;
    save.totalCoinsCollected += bonusCoins;
    run.coins += bonusCoins;
    S.save();
    checkAchievements();
    A.sfx.levelComplete();
    screen = "levelcomplete";
    showLevelCompleteOverlay(stars, bonusCoins, nextEnv);
  }

  function finishChallengeWin() {
    const save = S.load();
    const ch = run.challengeCfg;
    save.completedChallenges[ch.id] = true;
    save.coins += ch.reward;
    save.totalCoinsCollected += ch.reward;
    run.coins += ch.reward;
    S.save();
    checkAchievements();
    A.sfx.levelComplete();
    screen = "challengewin";
    showEndOverlay(true);
  }

  function updateSimulation(dt) {
    if (!run) return;
    run.time += dt;
    const p = run.player;

    // Tick timers
    const timerKeys = [
      "invulnTimer", "speedTimer", "superSpeedTimer", "shieldTimer",
      "goldenShieldTimer", "rainbowTimer", "magnetTimer", "slowTimer",
      "doubleCoinsTimer", "ghostTimer", "wingsTimer", "goldenEventTimer"
    ];
    timerKeys.forEach((k) => {
      if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    });
    if (p.colorBlend < 1) p.colorBlend = Math.min(1, p.colorBlend + dt * 2.4);
    if (run.comboTimer > 0) {
      run.comboTimer -= dt;
      if (run.comboTimer <= 0) run.combo = 0;
    }
    if (run.flashAlpha > 0) run.flashAlpha = Math.max(0, run.flashAlpha - dt * 2.8);

    // Challenge countdown
    if (run.mode === "challenge" && run.challengeCfg) {
      run.timeRemaining = Math.max(0, run.timeRemaining - dt);
      const ch = run.challengeCfg;
      let done = false;
      if (ch.goalType === "coins" && run.coins >= ch.goalTarget) done = true;
      else if (ch.goalType === "stars" && run.stars >= ch.goalTarget) done = true;
      else if (ch.goalType === "breaks" && run.breaks >= ch.goalTarget) done = true;
      else if (ch.goalType === "orbs" && run.orbs >= ch.goalTarget) done = true;
      else if (ch.goalType === "height" && run.heightM >= ch.goalTarget) done = true;
      else if (ch.goalType === "combo_ms" && run.coins >= ch.goalTarget && run.heightM >= 500) done = true;
      if (done) {
        finishChallengeWin();
        return;
      }
      if (run.timeRemaining <= 0) {
        finishGameOver();
        return;
      }
    }

    // Horizontal steering
    const save = S.load();
    const moveSpeed = run.mode === "relaxed" ? 340 : 410;
    let dir = 0;
    if (keys.left || touchBtn.left) dir -= 1;
    if (keys.right || touchBtn.right) dir += 1;

    if (dir !== 0) {
      const targetVx = dir * moveSpeed;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 11);
      dragTargetX = null;
    } else if (dragTargetX !== null) {
      const diff = dragTargetX - p.x;
      const targetVx = Math.max(-moveSpeed * 1.35, Math.min(moveSpeed * 1.35, diff * 8.5));
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 14);
    } else {
      p.vx *= Math.pow(0.06, dt);
    }

    // Environmental wind & wind tunnels
    if (run.mode !== "relaxed" && p.wingsTimer <= 0 && !run.bonusArea) {
      const compWindMult = D.getCompanion(save.selectedCompanion).ability === "wind" ? 0.4 : 1.0;
      let windPush = 0;
      if (run.mode === "level" && run.levelCfg && run.levelCfg.windStrength > 0) {
        windPush = Math.sin(run.time * 0.7) * run.levelCfg.windStrength * 0.45 * compWindMult;
      }
      run.windZones.forEach((z) => {
        if (p.y >= z.y && p.y <= z.y + z.h) {
          windPush += z.dir * z.strength * 0.8 * compWindMult;
        }
      });
      p.x += windPush * dt;
    }

    p.x += p.vx * dt;
    const minX = p.r + 12;
    const maxX = Math.max(minX + 10, viewW - p.r - 12);
    if (p.x < minX) { p.x = minX; p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; p.vx = 0; }

    // Vertical speed calculation
    let baseSpeed = 128;
    if (run.mode === "relaxed") baseSpeed = 92;
    else if (run.mode === "level" && run.levelCfg) baseSpeed = run.levelCfg.baseSpeed;
    else if (run.mode === "endless") baseSpeed = Math.min(235, 128 + run.heightM * 0.045);
    else if (run.mode === "challenge") baseSpeed = 148;

    let speedMult = 1;
    if (p.superSpeedTimer > 0) speedMult = 2.05;
    else if (p.speedTimer > 0) speedMult = 1.5;
    if (run.slowMoFactor < 1) speedMult *= run.slowMoFactor;
    run.slowMoFactor = Math.min(1, run.slowMoFactor + dt * 1.4);

    p.vy = -baseSpeed * speedMult;
    p.y += p.vy * dt;

    run.worldTopY = p.y;
    run.cameraY = -p.y;
    run.heightM = Math.max(0, Math.round(-p.y / run.pxPerMeter));
    if (run.heightM > run.maxHeightM) {
      run.score += (run.heightM - run.maxHeightM) * 2;
      run.maxHeightM = run.heightM;
    }

    // Track relaxed best
    if (run.mode === "relaxed" && run.maxHeightM > save.bestRelaxedHeight) {
      save.bestRelaxedHeight = run.maxHeightM;
    }

    // Endless smooth environment shifts every 350m if on Auto
    if (run.mode === "endless" && save.selectedEnv === "auto") {
      const idx = Math.floor(run.heightM / 350) % D.ENVIRONMENTS.length;
      if (idx !== run.envCycleIdx) {
        run.envCycleIdx = idx;
        const ne = D.ENVIRONMENTS[idx];
        run.envId = ne.id;
        run.weather = ne.weather;
        addPopup(viewW / 2, viewH * 0.32, `${ne.emoji} ${ne.name}!`, "#ffffff", 22);
      }
    }

    // Checkpoints in Level Mode
    if (run.mode === "level" && run.levelCfg) {
      run.levelCfg.checkpoints.forEach((cpM) => {
        if (run.heightM >= cpM && !run.checkpointsHit.has(cpM)) {
          run.checkpointsHit.add(cpM);
          run.checkpointM = cpM;
          A.sfx.checkpoint();
          addPopup(viewW / 2, viewH * 0.36, `🏁 CHECKPOINT ${cpM}m!`, "#7dd3fc", 23);
          run.coins += 10;
          save.coins += 10;
          save.totalCoinsCollected += 10;
        }
      });

      if (run.heightM >= run.levelCfg.targetHeight) {
        finishLevelComplete();
        return;
      }
    }

    // Perfect flight bonus (every 10s clean)
    if (run.mode !== "relaxed") {
      run.cleanFlightTimer += dt;
      if (run.cleanFlightTimer >= 10) {
        run.cleanFlightTimer = 0;
        run.score += 100;
        run.coins += 10;
        save.coins += 10;
        save.totalCoinsCollected += 10;
        addPopup(p.x, worldToScreenY(p.y) - 52, "✨ PERFECT FLIGHT +100!", "#fde047", 18);
      }
    }

    // Periodic lightning ambient flash in storm/lightning levels
    if (run.weather === "rain" && Math.random() < dt * 0.08) {
      run.flashAlpha = 0.28;
      A.sfx.thunder();
    }

    // Track daily flight time mission (every 5s)
    run.flyAccumSec += dt;
    if (run.flyAccumSec >= 5) {
      const chunk = Math.floor(run.flyAccumSec);
      run.flyAccumSec -= chunk;
      S.addMissionProgress("flySec", chunk);
    }

    // Active bonus area (Sky Island or Magical Portal) countdown
    if (run.bonusArea) {
      run.bonusArea.timeLeft -= dt;
      if (run.bonusArea.timeLeft <= 0) {
        exitBonusArea();
      }
    }

    // Spawn rows ahead of the balloon (only gentle items during safe bonus areas)
    const rowSpacing = run.mode === "relaxed" ? 210 : Math.max(150, 200 - (run.heightM * 0.015));
    while (!run.bonusArea && run.nextRowY > p.y - viewH * 1.15) {
      const batch = spawner.spawnRow(run.nextRowY, run);
      run.obstacles.push(...batch.obstacles);
      run.items.push(...batch.items);
      if (batch.windZone) run.windZones.push(batch.windZone);
      run.nextRowY -= rowSpacing;
    }

    // Spawn Evolution Stars, Hidden Sky Islands & Magical Portals periodically
    if (!run.bonusArea) {
      if (p.y - viewH < run.nextEvoStarY) {
        run.items.push(Spawner.createItem("evo_star", 56 + Math.random() * Math.max(60, viewW - 112), run.nextEvoStarY, { r: 20 }));
        run.nextEvoStarY -= 580 + Math.random() * 340;
      }
      if (p.y - viewH < run.nextIslandY) {
        const isl = D.SKY_ISLANDS[Math.floor(Math.random() * D.SKY_ISLANDS.length)];
        run.islands.push({
          islandId: isl.id,
          hidden: isl.hidden,
          x: 78 + Math.random() * Math.max(80, viewW - 156),
          y: run.nextIslandY,
          r: 48,
          phase: Math.random() * Math.PI * 2,
          entered: false
        });
        run.nextIslandY -= 1150 + Math.random() * 650;
      }
      if (p.y - viewH < run.nextPortalY) {
        const pt = D.PORTALS[Math.floor(Math.random() * D.PORTALS.length)];
        run.portals.push({
          portalId: pt.id,
          x: 72 + Math.random() * Math.max(80, viewW - 144),
          y: run.nextPortalY,
          r: 36,
          entered: false
        });
        run.nextPortalY -= 1450 + Math.random() * 750;
      }
    }

    // Check Island & Portal entrances
    for (let i = run.islands.length - 1; i >= 0; i--) {
      const isl = run.islands[i];
      if (isl.entered || isl.y > p.y + viewH * 0.7) { run.islands.splice(i, 1); continue; }
      const d2 = (p.x - isl.x) ** 2 + (p.y - isl.y) ** 2;
      if (d2 < (p.r + isl.r) ** 2) {
        isl.entered = true;
        enterSkyIsland(isl.islandId);
        break;
      }
    }
    for (let i = run.portals.length - 1; i >= 0; i--) {
      const pt = run.portals[i];
      if (pt.entered || pt.y > p.y + viewH * 0.7) { run.portals.splice(i, 1); continue; }
      const d2 = (p.x - pt.x) ** 2 + (p.y - pt.y) ** 2;
      if (d2 < (p.r + pt.r) ** 2) {
        pt.entered = true;
        enterPortal(pt.portalId);
        break;
      }
    }

    // Update obstacles
    const obTimeScale = p.slowTimer > 0 ? 0.45 : 1;
    for (let i = run.obstacles.length - 1; i >= 0; i--) {
      const ob = run.obstacles[i];
      if (ob.broken) {
        run.obstacles.splice(i, 1);
        continue;
      }
      if (ob.hitCooldown > 0) ob.hitCooldown -= dt;
      if (ob.rotSpeed) ob.angle += ob.rotSpeed * dt * obTimeScale;
      if (ob.ampX > 0) {
        ob.x = ob.baseX + Math.sin(run.time * ob.freq * obTimeScale + ob.phase) * ob.ampX;
        ob.vx = Math.cos(run.time * ob.freq * obTimeScale + ob.phase) * ob.ampX * ob.freq;
        ob.x = Math.max(ob.w * 0.5 + 14, Math.min(viewW - ob.w * 0.5 - 14, ob.x));
      }

      // Remove well below camera
      if (ob.y > p.y + viewH * 0.65) {
        run.obstacles.splice(i, 1);
        continue;
      }

      // Fair circle-vs-rect collision with forgiving margin
      const margin = run.mode === "relaxed" ? 4 : 7;
      const pr = Math.max(10, p.r - margin);
      const nearestX = Math.max(ob.x - ob.w / 2, Math.min(p.x, ob.x + ob.w / 2));
      const nearestY = Math.max(ob.y - ob.h / 2, Math.min(p.y, ob.y + ob.h / 2));
      const dx = p.x - nearestX;
      const dy = p.y - nearestY;
      if (dx * dx + dy * dy < pr * pr) {
        if (ob.category === "breakable" || run.mode === "relaxed") {
          breakObstacle(ob);
        } else if (ob.category === "danger") {
          damagePlayer(ob);
          if (screen !== "playing") return;
        } else if (ob.category === "moving") {
          if (ob.slowFactor > 0) {
            run.slowMoFactor = Math.min(run.slowMoFactor, 0.62);
            A.sfx.bounce();
            ob.broken = true;
            addParticles(ob.x, worldToScreenY(ob.y), "#ffffff", 8, "circle", 90);
            addPopup(ob.x, worldToScreenY(ob.y) - 10, "POOF!", "#e0f2fe", 15);
          } else if (ob.bounceAway && ob.hitCooldown <= 0) {
            ob.hitCooldown = 0.6;
            const push = p.x < ob.x ? -240 : 240;
            p.vx = push;
            ob.baseX += p.x < ob.x ? 26 : -26;
            A.sfx.bounce();
            addRing(p.x, worldToScreenY(p.y), "#a5b4fc", 18);
          } else if (ob.type === "windmill") {
            damagePlayer(ob);
            if (screen !== "playing") return;
          }
        }
      }
    }

    // Update items & magnet
    const evoMeta = D.getEvolutionStage(save.evolutionStars);
    const compMeta = D.getCompanion(save.selectedCompanion);
    const magnetRange = (p.magnetTimer > 0 ? 250 : evoMeta.magnetBonus) + (compMeta.ability === "magnet" ? 55 : 0);

    for (let i = run.items.length - 1; i >= 0; i--) {
      const it = run.items[i];
      if (it.collected || it.y > p.y + viewH * 0.65) {
        run.items.splice(i, 1);
        continue;
      }

      if (magnetRange > 0 && (it.kind === "coin" || it.kind === "star" || it.kind === "evo_star")) {
        const dx = p.x - it.x;
        const dy = p.y - it.y;
        const dist = Math.hypot(dx, dy);
        if (dist < magnetRange && dist > 1) {
          it.x += (dx / dist) * 480 * dt;
          it.y += (dy / dist) * 480 * dt;
        }
      }

      const d2 = (p.x - it.x) ** 2 + (p.y - it.y) ** 2;
      const hitR = p.r + it.r + evoMeta.rangeBonus + (run.mode === "relaxed" ? 12 : 6);
      if (d2 < hitR * hitR) {
        collectItem(it);
      }
    }

    // Update Balloon Family formation & Friendly Companion smoothly
    syncFamilyFollowers(dt);
    updateCompanion(dt);

    // Prune wind zones
    run.windZones = run.windZones.filter((z) => z.y < p.y + viewH * 0.8);

    // Spawn trails
    run.trailSpawnTimer += dt;
    const trailId = save.selectedTrail;
    const trailInterval = p.speedTimer > 0 || p.superSpeedTimer > 0 ? 0.03 : 0.075;
    if (!run.reducedMotion && run.trailSpawnTimer >= trailInterval && (trailId !== "none" || p.speedTimer > 0 || p.superSpeedTimer > 0 || p.rainbowTimer > 0)) {
      run.trailSpawnTimer = 0;
      const tMeta = D.getTrail(trailId);
      const rainbowCols = ["#f43f5e", "#facc15", "#4ade80", "#38bdf8", "#a78bfa"];
      let col = tMeta.color;
      if (trailId === "rainbow" || p.rainbowTimer > 0) {
        col = rainbowCols[Math.floor(run.time * 12) % rainbowCols.length];
      } else if (p.superSpeedTimer > 0) {
        col = "#fde047";
      } else if (p.speedTimer > 0) {
        col = "#bae6fd";
      }
      run.trails.push({
        x: p.x + (Math.random() - 0.5) * 14,
        y: worldToScreenY(p.y) + p.r * 1.15,
        r: trailId === "bubbles" ? 5 + Math.random() * 4 : 4 + Math.random() * 3,
        color: col,
        kind: trailId === "stars" ? "stars" : "circle",
        life: 0.45,
        maxLife: 0.45
      });
      if (run.trails.length > MAX_TRAILS) run.trails.shift();
    }

    // Update trails, particles & popups
    for (let i = run.trails.length - 1; i >= 0; i--) {
      const tr = run.trails[i];
      tr.life -= dt;
      tr.y += 55 * dt;
      if (tr.life <= 0) run.trails.splice(i, 1);
    }
    for (let i = run.particles.length - 1; i >= 0; i--) {
      const pt = run.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 210 * dt;
      pt.rot += (pt.rotV || 0) * dt;
      if (pt.life <= 0) run.particles.splice(i, 1);
    }
    for (let i = run.popups.length - 1; i >= 0; i--) {
      const pop = run.popups[i];
      pop.life -= dt;
      pop.y -= 44 * dt;
      if (pop.life <= 0) run.popups.splice(i, 1);
    }

    updateHUD();
  }

  function updateHUD() {
    if (!run) return;
    const save = S.load();
    const evoEl = $("hud-evo");
    if (evoEl) {
      const cur = D.getEvolutionStage(save.evolutionStars);
      const nxt = D.getNextEvolutionStage(save.evolutionStars);
      evoEl.textContent = nxt ? `${cur.icon} ${save.evolutionStars}/${nxt.starsRequired}` : `${cur.icon} MAX`;
    }
    const livesEl = $("hud-lives");
    if (livesEl) {
      if (run.mode === "relaxed") {
        livesEl.innerHTML = `<span class="relaxed-pill">∞ SAFE</span>`;
      } else {
        let html = "";
        for (let i = 0; i < Math.min(run.lives, 10); i++) {
          html += `<span class="life-bal" aria-hidden="true">🎈</span>`;
        }
        livesEl.innerHTML = html || `<span class="life-zero">0</span>`;
        livesEl.setAttribute("aria-label", `${run.lives} balloons remaining`);
      }
    }

    const hEl = $("hud-height");
    if (hEl) hEl.textContent = `${run.heightM}m`;
    const sEl = $("hud-score");
    if (sEl) sEl.textContent = String(run.score);
    const cEl = $("hud-coins");
    if (cEl) cEl.textContent = String(run.coins);

    // Level progress bar
    const progWrap = $("hud-progress-wrap");
    if (progWrap) {
      if (run.mode === "level" && run.levelCfg) {
        progWrap.hidden = false;
        const pct = Math.min(100, Math.round((run.heightM / run.levelCfg.targetHeight) * 100));
        $("hud-progress-fill").style.width = pct + "%";
        $("hud-progress-label").textContent = `LV ${run.levelCfg.id} • ${run.heightM}/${run.levelCfg.targetHeight}m`;
      } else if (run.mode === "challenge" && run.challengeCfg) {
        progWrap.hidden = false;
        const ch = run.challengeCfg;
        let cur = run.heightM;
        if (ch.goalType === "coins" || ch.goalType === "combo_ms") cur = run.coins;
        else if (ch.goalType === "stars") cur = run.stars;
        else if (ch.goalType === "breaks") cur = run.breaks;
        else if (ch.goalType === "orbs") cur = run.orbs;
        const pct = Math.min(100, Math.round((cur / ch.goalTarget) * 100));
        $("hud-progress-fill").style.width = pct + "%";
        $("hud-progress-label").textContent = `⏱ ${Math.ceil(run.timeRemaining)}s • ${cur}/${ch.goalTarget}`;
      } else {
        progWrap.hidden = true;
      }
    }

    // Stored power-up slot
    const slotBtn = $("hud-stored-powerup");
    if (slotBtn) {
      if (run.storedPowerup && D.POWERUPS[run.storedPowerup]) {
        const meta = D.POWERUPS[run.storedPowerup];
        slotBtn.hidden = false;
        slotBtn.textContent = `${meta.icon} Use`;
        slotBtn.setAttribute("aria-label", `Activate ${meta.name}`);
      } else {
        slotBtn.hidden = true;
      }
    }

    // Active timers bar
    const activeWrap = $("hud-active-timers");
    if (activeWrap) {
      const p = run.player;
      const list = [
        ["speedTimer", "⚡", "Speed"],
        ["superSpeedTimer", "🚀", "Super"],
        ["shieldTimer", "🛡️", "Shield"],
        ["goldenShieldTimer", "🔰", "Gold"],
        ["rainbowTimer", "🌟", "Rainbow"],
        ["magnetTimer", "🧲", "Magnet"],
        ["slowTimer", "⏳", "Slow"],
        ["doubleCoinsTimer", "💰", "2x"],
        ["ghostTimer", "👻", "Ghost"],
        ["wingsTimer", "🪽", "Wings"]
      ].filter(([k]) => p[k] > 0.05);

      activeWrap.innerHTML = list
        .map(([k, icon]) => `<span class="timer-chip">${icon} ${Math.ceil(p[k])}s</span>`)
        .join("");
    }
  }

  function renderFrame() {
    if (!ctx) return;
    if (run) {
      R.render(ctx, viewW, viewH, run);
    } else {
      // Lively floating menu preview
      const previewSave = S.load();
      const envId = previewSave.selectedEnv !== "auto" ? previewSave.selectedEnv : "countryside";
      R.render(ctx, viewW, viewH, {
        envId,
        weather: D.getEnv(envId).weather,
        cameraY: ambientTime * 28,
        worldTopY: -ambientTime * 28,
        time: ambientTime,
        reducedMotion: previewSave.settings.reducedMotion,
        mode: "relaxed",
        levelCfg: null,
        pxPerMeter: PX_PER_METER,
        windZones: [],
        items: [],
        obstacles: [],
        trails: [],
        particles: [],
        popups: [],
        flashAlpha: 0,
        gameOverPopped: false,
        player: {
          x: viewW * 0.5 + Math.sin(ambientTime * 0.9) * Math.min(90, viewW * 0.16),
          y: -ambientTime * 28 - Math.sin(ambientTime * 1.4) * 14,
          vx: Math.cos(ambientTime * 0.9) * 80,
          r: 29,
          skinId: previewSave.selectedSkin,
          orbOverride: null,
          colorBlend: 1,
          invulnTimer: 0,
          speedTimer: 0,
          superSpeedTimer: 0,
          shieldTimer: 0,
          goldenShieldTimer: 0,
          rainbowTimer: 0,
          ghostTimer: 0,
          wingsTimer: 0,
          goldenEventTimer: 0
        }
      });
    }
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    ambientTime += dt;

    if (screen === "playing") {
      updateSimulation(dt);
    }
    renderFrame();
  }

  function setOverlays(visibleId) {
    const ids = [
      "menu-overlay", "pause-overlay", "gameover-overlay", "levelcomplete-overlay",
      "levels-modal", "challenges-modal", "collection-modal", "achievements-modal", "settings-modal"
    ];
    ids.forEach((id) => {
      const el = $(id);
      if (el) el.hidden = id !== visibleId;
    });
    const hud = $("hud");
    if (hud) hud.hidden = screen !== "playing" && screen !== "paused";
    const touch = $("touch-controls");
    const showTouch = S.load().settings.showTouchButtons;
    if (touch) touch.hidden = !(screen === "playing" && showTouch);
    activeModal = visibleId;
  }

  function startGame(mode, options) {
    A.unlock();
    A.sfx.click();
    A.switchMusicMode(mode === "relaxed");
    spawner = Spawner.createRowSpawner({ worldW: viewW });
    run = makeInitialRun(mode, options);
    screen = "playing";
    dragTargetX = null;
    keys.left = keys.right = false;
    touchBtn.left = touchBtn.right = false;
    setOverlays(null);
    updateHUD();
  }

  function pauseGame() {
    if (screen !== "playing") return;
    screen = "paused";
    setOverlays("pause-overlay");
  }

  function resumeGame() {
    if (screen !== "paused") return;
    screen = "playing";
    lastTs = 0;
    setOverlays(null);
  }

  function returnToMenu() {
    screen = "menu";
    run = null;
    A.switchMusicMode(true);
    updateMenuStats();
    setOverlays("menu-overlay");
  }

  function showEndOverlay(isChallengeWin) {
    const o = $("gameover-overlay");
    if (!o || !run) return;
    $("go-title").textContent = isChallengeWin
      ? "🎉 Challenge Complete!"
      : run.mode === "challenge"
      ? "⏰ Challenge Failed"
      : "🎈 Game Over";
    $("go-score").textContent = String(run.score);
    $("go-height").textContent = `${run.maxHeightM}m`;
    $("go-balloons").textContent = String(run.balloonsCollected);
    $("go-coins").textContent = String(run.coins);
    const bestEl = $("go-best-wrap");
    if (bestEl) {
      bestEl.hidden = run.mode !== "endless";
      $("go-best").textContent = `${S.load().bestEndlessHeight}m`;
    }
    setOverlays("gameover-overlay");
  }

  function showLevelCompleteOverlay(stars, bonusCoins, unlockedEnv) {
    const starsEl = $("lc-stars");
    if (starsEl) {
      starsEl.textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    }
    $("lc-title").textContent = run.levelCfg.isBonus ? `Bonus Level ${run.levelCfg.id} Complete!` : `Level ${run.levelCfg.id} Complete!`;
    $("lc-reward").textContent = `+${bonusCoins} Coins`;
    $("lc-env-note").hidden = !unlockedEnv;
    if (unlockedEnv) $("lc-env-note").textContent = `Unlocked: ${unlockedEnv.emoji} ${unlockedEnv.name}!`;
    const nextBtn = $("lc-next-btn");
    if (nextBtn) nextBtn.hidden = run.levelCfg.id >= D.TOTAL_LEVELS;
    setOverlays("levelcomplete-overlay");
  }

  function updateMenuStats() {
    const save = S.load();
    const coinEl = $("menu-coins");
    if (coinEl) coinEl.textContent = String(save.coins);
    const starEl = $("menu-stars");
    if (starEl) starEl.textContent = String(S.getTotalStars());
    const dailyBtn = $("open-daily-btn");
    if (dailyBtn) dailyBtn.classList.toggle("pulse", S.canClaimDaily());
  }

  function renderLevelsModal() {
    const save = S.load();
    const grid = $("levels-grid");
    if (!grid) return;
    grid.innerHTML = "";
    D.LEVELS.forEach((lv) => {
      const unlocked = lv.id <= save.unlockedLevel;
      const stars = save.levelStars[lv.id] || 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-tile" + (unlocked ? " unlocked" : " locked") + (lv.isBonus ? " bonus" : "");
      btn.disabled = !unlocked;
      const env = D.getEnv(lv.env);
      btn.innerHTML = `
        <span class="lt-env">${env.emoji}</span>
        <span class="lt-num">${lv.isBonus ? "★" + lv.id : lv.id}</span>
        <span class="lt-stars">${unlocked ? "⭐".repeat(stars) + "·".repeat(3 - stars) : "🔒"}</span>
      `;
      if (unlocked) {
        btn.addEventListener("click", () => startGame("level", { levelId: lv.id }));
      }
      grid.appendChild(btn);
    });
    setOverlays("levels-modal");
  }

  function renderChallengesModal() {
    const save = S.load();
    const grid = $("challenges-grid");
    if (!grid) return;
    grid.innerHTML = "";
    D.CHALLENGES.forEach((ch) => {
      const done = !!save.completedChallenges[ch.id];
      const env = D.getEnv(ch.env);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "challenge-card" + (done ? " done" : "");
      card.innerHTML = `
        <div class="ch-top">
          <span>${env.emoji} ${ch.name}</span>
          <span class="ch-badge">${done ? "✅ Done" : `🪙 ${ch.reward}`}</span>
        </div>
        <div class="ch-desc">${ch.desc}</div>
        <div class="ch-meta">⏱ ${ch.timeLimit}s &bull; 🎈 ${ch.startLives} lives</div>
      `;
      card.addEventListener("click", () => startGame("challenge", { challengeId: ch.id }));
      grid.appendChild(card);
    });
    setOverlays("challenges-modal");
  }

  function renderCollectionModal(tab) {
    const save = S.load();
    $("col-coins").textContent = String(save.coins);
    const activeTab = tab || "evolution";
    document.querySelectorAll("[data-col-tab]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-col-tab") === activeTab);
    });

    // Collection dashboard progress percentages
    const summary = $("col-summary");
    if (summary) {
      const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
      summary.innerHTML = [
        ["Balloons", `${save.unlockedSkins.length}/${D.SKINS.length}`, pct(save.unlockedSkins.length, D.SKINS.length)],
        ["Family", `${save.unlockedFamily.length}/${D.FAMILY_BALLOONS.length}`, pct(save.unlockedFamily.length, D.FAMILY_BALLOONS.length)],
        ["Companions", `${save.unlockedCompanions.length - 1}/${D.COMPANIONS.length - 1}`, pct(save.unlockedCompanions.length - 1, D.COMPANIONS.length - 1)],
        ["Islands", `${save.discoveredIslands.length}/${D.SKY_ISLANDS.length}`, pct(save.discoveredIslands.length, D.SKY_ISLANDS.length)],
        ["Portals", `${save.discoveredPortals.length}/${D.PORTALS.length}`, pct(save.discoveredPortals.length, D.PORTALS.length)],
        ["Trails", `${save.unlockedTrails.length}/${D.TRAILS.length}`, pct(save.unlockedTrails.length, D.TRAILS.length)]
      ].map(([lbl, cnt, p]) => `<div class="sum-chip"><strong>${lbl}</strong><span>${cnt} (${p}%)</span></div>`).join("");
    }

    const grid = $("collection-grid");
    grid.innerHTML = "";
    grid.className = "collection-grid";

    if (activeTab === "evolution") {
      grid.className = "evo-panel";
      const cur = D.getEvolutionStage(save.evolutionStars);
      const nxt = D.getNextEvolutionStage(save.evolutionStars);
      const pct = nxt
        ? Math.min(100, Math.round(((save.evolutionStars - cur.starsRequired) / Math.max(1, nxt.starsRequired - cur.starsRequired)) * 100))
        : 100;
      const head = document.createElement("div");
      head.className = "evo-hero";
      head.innerHTML = `
        <div class="evo-icon">${cur.icon}</div>
        <div>
          <h3>Stage ${cur.stage}: ${cur.name}</h3>
          <p>${cur.desc}</p>
          <div class="evo-bar"><div class="evo-fill" style="width:${pct}%"></div></div>
          <small>🌠 ${save.evolutionStars} Evolution Stars ${nxt ? `• Next: ${nxt.name} (${nxt.starsRequired})` : "• MAX STAGE!"}</small>
        </div>
      `;
      grid.appendChild(head);

      const list = document.createElement("div");
      list.className = "evo-stages-list";
      D.EVOLUTION_STAGES.forEach((st) => {
        const done = save.evolutionStars >= st.starsRequired;
        const row = document.createElement("div");
        row.className = "ach-row" + (done ? " unlocked" : "");
        row.innerHTML = `
          <span class="ach-icon">${st.icon}</span>
          <div class="ach-body"><strong>${st.stage}. ${st.name}</strong><small>${st.desc}</small></div>
          <span class="ach-reward">${done ? "✅" : `🌠 ${st.starsRequired}`}</span>
        `;
        list.appendChild(row);
      });
      grid.appendChild(list);
    } else if (activeTab === "family") {
      grid.className = "family-panel";
      const ctrl = document.createElement("div");
      ctrl.className = "family-controls";
      ctrl.innerHTML = `
        <div class="fam-row">
          <strong>Formation:</strong>
          <div class="fam-btns">${D.FAMILY_FORMATIONS.map((f) => `<button type="button" data-form="${f.id}" class="mini-btn ${save.selectedFormation === f.id ? "is-eq" : "is-use"}">${f.icon} ${f.name}</button>`).join("")}</div>
        </div>
        <div class="fam-row">
          <strong>Max Active Family Balloons: <span id="fam-max-val">${save.maxFamilySize}</span></strong>
          <input type="range" id="fam-max-slider" min="1" max="10" value="${save.maxFamilySize}">
        </div>
      `;
      ctrl.querySelectorAll("[data-form]").forEach((btn) => {
        btn.addEventListener("click", () => {
          save.selectedFormation = btn.getAttribute("data-form");
          S.save();
          A.sfx.click();
          renderCollectionModal("family");
        });
      });
      ctrl.querySelector("#fam-max-slider").addEventListener("input", (e) => {
        save.maxFamilySize = Number(e.target.value);
        ctrl.querySelector("#fam-max-val").textContent = String(save.maxFamilySize);
        S.save();
      });
      grid.appendChild(ctrl);

      const fgrid = document.createElement("div");
      fgrid.className = "collection-grid";
      D.FAMILY_BALLOONS.forEach((b) => {
        const owned = save.unlockedFamily.includes(b.id);
        const card = document.createElement("div");
        card.className = "skin-card" + (owned ? " equipped" : "");
        const bg = b.isRainbow
          ? "linear-gradient(135deg,#f43f5e,#facc15,#4ade80,#38bdf8,#a78bfa)"
          : `radial-gradient(circle at 35% 30%, ${b.highlight}, ${b.primary} 55%, ${b.secondary})`;
        card.innerHTML = `
          <div class="skin-swatch" style="background:${bg}">${b.emoji || ""}</div>
          <div class="skin-name">${b.name}</div>
          <span class="mini-btn ${owned ? "is-eq" : "is-buy"}">${owned ? "Unlocked" : "Find on Island"}</span>
        `;
        fgrid.appendChild(card);
      });
      grid.appendChild(fgrid);
    } else if (activeTab === "companions") {
      D.COMPANIONS.forEach((cp) => {
        const owned = save.unlockedCompanions.includes(cp.id);
        const equipped = save.selectedCompanion === cp.id;
        const card = document.createElement("div");
        card.className = "skin-card" + (equipped ? " equipped" : "");
        card.innerHTML = `
          <div class="skin-swatch trail-swatch">${cp.emoji}</div>
          <div class="skin-name">${cp.name}</div>
          <small class="comp-ability">${cp.abilityText}</small>
          <button type="button" class="mini-btn ${equipped ? "is-eq" : owned ? "is-use" : "is-buy"}">
            ${equipped ? "Active" : owned ? "Select" : `🪙 ${cp.cost}`}
          </button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            save.selectedCompanion = cp.id;
            A.sfx.click();
          } else if (save.coins >= cp.cost) {
            save.coins -= cp.cost;
            save.unlockedCompanions.push(cp.id);
            save.selectedCompanion = cp.id;
            A.sfx.star();
          } else {
            showToast(`Need ${cp.cost - save.coins} more coins!`);
            return;
          }
          if (run) {
            run.companion.id = save.selectedCompanion;
            run.revealHidden = D.getCompanion(save.selectedCompanion).ability === "reveal";
          }
          S.save();
          updateMenuStats();
          renderCollectionModal("companions");
        });
        grid.appendChild(card);
      });
    } else if (activeTab === "islands") {
      D.SKY_ISLANDS.forEach((isl) => {
        const found = save.discoveredIslands.includes(isl.id);
        const card = document.createElement("div");
        card.className = "skin-card" + (found ? " equipped" : "");
        card.innerHTML = `
          <div class="skin-swatch" style="background:${found ? isl.color : "#cbd5e1"}">${found ? isl.emoji : "☁️"}</div>
          <div class="skin-name">${found ? isl.name : (isl.hidden ? "Hidden Island" : isl.name)}</div>
          <small class="comp-ability">${found ? `Rare: ${isl.rareItem}` : `🪙 ${isl.rewardCoins} • 🌠 ${isl.evoStars}`}</small>
          <span class="mini-btn ${found ? "is-eq" : "is-buy"}">${found ? "Discovered" : "Explore"}</span>
        `;
        grid.appendChild(card);
      });
    } else if (activeTab === "portals") {
      D.PORTALS.forEach((pt) => {
        const found = save.discoveredPortals.includes(pt.id);
        const card = document.createElement("div");
        card.className = "skin-card" + (found ? " equipped" : "");
        card.innerHTML = `
          <div class="skin-swatch" style="background:linear-gradient(135deg,${pt.color},${pt.color2})">${pt.emoji}</div>
          <div class="skin-name">${pt.name}</div>
          <small class="comp-ability">${pt.desc}</small>
          <span class="mini-btn ${found ? "is-eq" : "is-buy"}">${found ? "Discovered" : "Enter in Flight"}</span>
        `;
        grid.appendChild(card);
      });
    } else if (activeTab === "missions") {
      grid.className = "evo-panel";
      const dm = S.ensureDailyMissions();
      const note = document.createElement("p");
      note.className = "dm-note";
      note.textContent = `Daily Missions reset locally each day (${dm.date}).`;
      grid.appendChild(note);
      D.DAILY_MISSION_POOL.forEach((m) => {
        const prog = Math.min(m.target, dm.progress[m.type] || 0);
        const claimed = !!dm.claimed[m.id];
        const ready = prog >= m.target && !claimed;
        const row = document.createElement("div");
        row.className = "ach-row" + (claimed || ready ? " unlocked" : "");
        row.innerHTML = `
          <span class="ach-icon">${m.icon}</span>
          <div class="ach-body">
            <strong>${m.label}</strong>
            <small>${prog}/${m.target} • Reward: 🪙${m.rewardCoins} + 🌠${m.rewardEvo}</small>
          </div>
          <button type="button" class="mini-btn ${claimed ? "is-eq" : ready ? "is-buy" : ""}" ${ready ? "" : "disabled"}>
            ${claimed ? "Claimed" : ready ? "Claim!" : `${Math.round((prog / m.target) * 100)}%`}
          </button>
        `;
        const b = row.querySelector("button");
        if (ready) {
          b.addEventListener("click", () => {
            if (S.claimMission(m)) {
              A.sfx.missionComplete();
              updateMenuStats();
              showToast(`🎉 Mission Claimed! +${m.rewardCoins}🪙 +${m.rewardEvo}🌠`);
              renderCollectionModal("missions");
            }
          });
        }
        grid.appendChild(row);
      });
    } else if (activeTab === "skins") {
      D.SKINS.forEach((sk) => {
        const owned = save.unlockedSkins.includes(sk.id);
        const equipped = save.selectedSkin === sk.id;
        const card = document.createElement("div");
        card.className = "skin-card" + (equipped ? " equipped" : "");
        const bg = sk.pattern === "rainbow"
          ? "linear-gradient(135deg,#f43f5e,#facc15,#4ade80,#38bdf8,#a78bfa)"
          : `radial-gradient(circle at 35% 30%, ${sk.highlight}, ${sk.primary} 55%, ${sk.secondary})`;
        card.innerHTML = `
          <div class="skin-swatch" style="background:${bg}">${sk.pattern === "smiley" ? "😊" : sk.pattern === "golden" ? "👑" : sk.pattern === "star" ? "⭐" : sk.pattern === "animal_bear" ? "🐻" : sk.pattern === "animal_cat" ? "🐱" : sk.pattern === "animal_panda" ? "🐼" : sk.pattern === "animal_bunny" ? "🐰" : ""}</div>
          <div class="skin-name">${sk.name}</div>
          <button type="button" class="mini-btn ${equipped ? "is-eq" : owned ? "is-use" : "is-buy"}">
            ${equipped ? "Equipped" : owned ? "Select" : `🪙 ${sk.cost}`}
          </button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            save.selectedSkin = sk.id;
            A.sfx.click();
          } else if (save.coins >= sk.cost) {
            save.coins -= sk.cost;
            save.unlockedSkins.push(sk.id);
            save.selectedSkin = sk.id;
            A.sfx.star();
            checkAchievements();
          } else {
            showToast(`Need ${sk.cost - save.coins} more coins!`);
            return;
          }
          S.save();
          updateMenuStats();
          renderCollectionModal("skins");
        });
        grid.appendChild(card);
      });
    } else if (activeTab === "trails") {
      D.TRAILS.forEach((tr) => {
        const owned = save.unlockedTrails.includes(tr.id);
        const equipped = save.selectedTrail === tr.id;
        const card = document.createElement("div");
        card.className = "skin-card" + (equipped ? " equipped" : "");
        card.innerHTML = `
          <div class="skin-swatch trail-swatch">${tr.icon}</div>
          <div class="skin-name">${tr.name}</div>
          <button type="button" class="mini-btn ${equipped ? "is-eq" : owned ? "is-use" : "is-buy"}">
            ${equipped ? "Equipped" : owned ? "Select" : `🪙 ${tr.cost}`}
          </button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            save.selectedTrail = tr.id;
            A.sfx.click();
          } else if (save.coins >= tr.cost) {
            save.coins -= tr.cost;
            save.unlockedTrails.push(tr.id);
            save.selectedTrail = tr.id;
            A.sfx.star();
          } else {
            showToast(`Need ${tr.cost - save.coins} more coins!`);
            return;
          }
          S.save();
          updateMenuStats();
          renderCollectionModal("trails");
        });
        grid.appendChild(card);
      });
    } else {
      // Environments
      const autoCard = document.createElement("div");
      autoCard.className = "skin-card" + (save.selectedEnv === "auto" ? " equipped" : "");
      autoCard.innerHTML = `
        <div class="skin-swatch trail-swatch">🔄</div>
        <div class="skin-name">Auto Cycle</div>
        <button type="button" class="mini-btn ${save.selectedEnv === "auto" ? "is-eq" : "is-use"}">${save.selectedEnv === "auto" ? "Equipped" : "Select"}</button>
      `;
      autoCard.querySelector("button").addEventListener("click", () => {
        save.selectedEnv = "auto";
        S.save();
        renderCollectionModal("envs");
      });
      grid.appendChild(autoCard);

      D.ENVIRONMENTS.forEach((env) => {
        const owned = save.unlockedEnvs.includes(env.id);
        const equipped = save.selectedEnv === env.id;
        const card = document.createElement("div");
        card.className = "skin-card" + (equipped ? " equipped" : "");
        card.innerHTML = `
          <div class="skin-swatch" style="background:linear-gradient(${env.skyTop},${env.skyMid},${env.skyBottom})">${env.emoji}</div>
          <div class="skin-name">${env.name}</div>
          <button type="button" class="mini-btn ${equipped ? "is-eq" : owned ? "is-use" : "is-buy"}">
            ${equipped ? "Equipped" : owned ? "Select" : `🪙 ${env.unlockCost}`}
          </button>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            save.selectedEnv = env.id;
            A.sfx.click();
          } else if (save.coins >= env.unlockCost) {
            save.coins -= env.unlockCost;
            save.unlockedEnvs.push(env.id);
            save.selectedEnv = env.id;
            A.sfx.star();
          } else {
            showToast(`Need ${env.unlockCost - save.coins} more coins!`);
            return;
          }
          S.save();
          updateMenuStats();
          renderCollectionModal("envs");
        });
        grid.appendChild(card);
      });
    }

    setOverlays("collection-modal");
  }

  function renderAchievementsModal() {
    const save = S.load();
    const list = $("achievements-list");
    if (!list) return;
    list.innerHTML = "";
    D.ACHIEVEMENTS.forEach((ac) => {
      const got = save.achievements.includes(ac.id);
      const row = document.createElement("div");
      row.className = "ach-row" + (got ? " unlocked" : "");
      row.innerHTML = `
        <span class="ach-icon">${got ? ac.icon : "🔒"}</span>
        <div class="ach-body">
          <strong>${ac.name}</strong>
          <small>${ac.desc}</small>
        </div>
        <span class="ach-reward">${got ? "✅" : `🪙 ${ac.reward}`}</span>
      `;
      list.appendChild(row);
    });
    setOverlays("achievements-modal");
  }

  function openSettingsModal() {
    const st = S.load().settings;
    $("set-music").checked = st.musicEnabled;
    $("set-sfx").checked = st.sfxEnabled;
    $("set-music-vol").value = Math.round(st.musicVolume * 100);
    $("set-sfx-vol").value = Math.round(st.sfxVolume * 100);
    $("set-touch-btns").checked = st.showTouchButtons;
    $("set-mouse-follow").checked = st.mouseFollow;
    $("set-reduced-motion").checked = st.reducedMotion;
    if ($("set-companions")) $("set-companions").checked = st.showCompanions !== false;
    if ($("set-vfx")) $("set-vfx").checked = st.showVisualEffects !== false;
    setOverlays("settings-modal");
  }

  function claimDailyReward() {
    A.unlock();
    const reward = S.claimDaily(D.DAILY_REWARDS);
    if (!reward) {
      showToast("Daily reward already claimed today! Come back tomorrow 🌞");
      return;
    }
    A.sfx.levelComplete();
    updateMenuStats();
    showToast(`${reward.icon} Day ${reward.day} Reward: +${reward.coins} Coins!`);
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 120));

    // Pause automatically when backgrounded
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && screen === "playing") pauseGame();
    });
    window.addEventListener("blur", () => {
      if (screen === "playing") pauseGame();
    });

    // Keyboard controls
    window.addEventListener("keydown", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        keys.left = true;
        if (screen === "playing") e.preventDefault();
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        keys.right = true;
        if (screen === "playing") e.preventDefault();
      } else if (e.code === "Space") {
        if (screen === "playing") {
          e.preventDefault();
          activateStoredPowerup();
        }
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (screen === "playing") pauseGame();
        else if (screen === "paused") resumeGame();
        else if (activeModal && activeModal !== "menu-overlay") setOverlays("menu-overlay");
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    });

    // Pointer drag & optional mouse follow on canvas
    canvas.addEventListener("pointerdown", (e) => {
      if (screen !== "playing") return;
      A.unlock();
      dragActive = true;
      pointerId = e.pointerId;
      dragTargetX = e.clientX;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (screen !== "playing") return;
      if (dragActive && (pointerId === null || e.pointerId === pointerId)) {
        dragTargetX = e.clientX;
      } else if (e.pointerType === "mouse" && S.load().settings.mouseFollow) {
        dragTargetX = e.clientX;
      }
    });
    const endDrag = () => {
      dragActive = false;
      pointerId = null;
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    // Touch buttons
    const leftBtn = $("btn-left");
    const rightBtn = $("btn-right");
    const bindTouchHold = (btn, prop) => {
      if (!btn) return;
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); touchBtn[prop] = true; });
      btn.addEventListener("pointerup", () => { touchBtn[prop] = false; });
      btn.addEventListener("pointercancel", () => { touchBtn[prop] = false; });
      btn.addEventListener("pointerleave", () => { touchBtn[prop] = false; });
    };
    bindTouchHold(leftBtn, "left");
    bindTouchHold(rightBtn, "right");

    // HUD buttons
    $("hud-pause-btn").addEventListener("click", pauseGame);
    $("hud-stored-powerup").addEventListener("click", activateStoredPowerup);

    // Menu buttons
    $("btn-mode-level").addEventListener("click", () => { A.unlock(); A.sfx.click(); renderLevelsModal(); });
    $("btn-mode-endless").addEventListener("click", () => startGame("endless"));
    $("btn-mode-relaxed").addEventListener("click", () => startGame("relaxed"));
    $("btn-mode-challenge").addEventListener("click", () => { A.unlock(); A.sfx.click(); renderChallengesModal(); });
    $("btn-open-collection").addEventListener("click", () => { A.unlock(); A.sfx.click(); renderCollectionModal("evolution"); });
    $("btn-open-achievements").addEventListener("click", () => { A.unlock(); A.sfx.click(); renderAchievementsModal(); });
    $("btn-open-settings").addEventListener("click", () => { A.unlock(); A.sfx.click(); openSettingsModal(); });
    $("open-daily-btn").addEventListener("click", claimDailyReward);

    // Pause / Game Over / Level Complete buttons
    $("pause-resume-btn").addEventListener("click", resumeGame);
    $("pause-restart-btn").addEventListener("click", () => {
      if (!run) return returnToMenu();
      startGame(run.mode, { levelId: run.levelCfg && run.levelCfg.id, challengeId: run.challengeCfg && run.challengeCfg.id });
    });
    $("pause-menu-btn").addEventListener("click", returnToMenu);

    $("go-retry-btn").addEventListener("click", () => {
      if (!run) return returnToMenu();
      startGame(run.mode, { levelId: run.levelCfg && run.levelCfg.id, challengeId: run.challengeCfg && run.challengeCfg.id });
    });
    $("go-menu-btn").addEventListener("click", returnToMenu);

    $("lc-next-btn").addEventListener("click", () => {
      if (run && run.levelCfg && run.levelCfg.id < D.TOTAL_LEVELS) {
        startGame("level", { levelId: run.levelCfg.id + 1 });
      }
    });
    $("lc-replay-btn").addEventListener("click", () => {
      if (run && run.levelCfg) startGame("level", { levelId: run.levelCfg.id });
    });
    $("lc-menu-btn").addEventListener("click", returnToMenu);

    // Modal close buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        A.sfx.click();
        returnToMenu();
      });
    });

    // Collection tabs
    document.querySelectorAll("[data-col-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        A.sfx.click();
        renderCollectionModal(btn.getAttribute("data-col-tab"));
      });
    });

    // Settings controls
    const syncSettings = () => {
      const save = S.load();
      save.settings.musicEnabled = $("set-music").checked;
      save.settings.sfxEnabled = $("set-sfx").checked;
      save.settings.musicVolume = Number($("set-music-vol").value) / 100;
      save.settings.sfxVolume = Number($("set-sfx-vol").value) / 100;
      save.settings.showTouchButtons = $("set-touch-btns").checked;
      save.settings.mouseFollow = $("set-mouse-follow").checked;
      save.settings.reducedMotion = $("set-reduced-motion").checked;
      if ($("set-companions")) save.settings.showCompanions = $("set-companions").checked;
      if ($("set-vfx")) save.settings.showVisualEffects = $("set-vfx").checked;
      S.save();
      A.applySettings(save.settings);
      if (run) {
        run.reducedMotion = save.settings.reducedMotion;
        run.showCompanions = save.settings.showCompanions;
        run.showVfx = save.settings.showVisualEffects;
      }
    };
    ["set-music", "set-sfx", "set-music-vol", "set-sfx-vol", "set-touch-btns", "set-mouse-follow", "set-reduced-motion", "set-companions", "set-vfx"].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener("input", syncSettings);
    });
    $("btn-reset-progress").addEventListener("click", () => {
      if (confirm("Reset all Balloon Rise progress, coins, and unlocked skins?")) {
        S.resetAll();
        updateMenuStats();
        showToast("Progress reset.");
      }
    });
  }

  function init() {
    canvas = $("game-canvas");
    ctx = canvas.getContext("2d");
    A.applySettings(S.load().settings);
    A.startMusic(true);
    resizeCanvas();
    bindEvents();
    updateMenuStats();
    setOverlays("menu-overlay");

    // Register service worker for offline PWA support
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    }

    lastTs = 0;
    rafId = requestAnimationFrame(loop);
  }

  // Expose read-only/test hook for verification
  root.BalloonRise = {
    getState: () => ({ screen, run }),
    startGame,
    pauseGame,
    resumeGame,
    returnToMenu,
    activateStoredPowerup,
    damagePlayer,
    applyPowerup,
    addEvolutionStars,
    enterSkyIsland,
    enterPortal,
    exitBonusArea,
    renderCollectionModal,
    completeCurrentLevel: () => { if (run && run.mode === "level") finishLevelComplete(); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
