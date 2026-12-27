/* ============================================================================
   JCB Tractor Transport — Main Game Controller
   Coordinates fixed-timestep physics, JCB digging, articulated tractor driving,
   traffic rules, NPC convoy, unloading, scoring, audio, HUD, and persistence.
   ============================================================================ */
(function (root) {
  "use strict";

  const L = root.JCBLevels;
  const P = root.JCBPhysics;
  const T = root.JCBTraffic;
  const C = root.JCBConvoy;
  const S = root.JCBStorage;
  const AudioEngine = root.JCBAudio;
  const Renderer = root.JCBRenderer;

  const FIXED_DT = 1 / 60;
  const MAX_FRAME_DT = 0.05;

  const $ = (id) => document.getElementById(id);

  const state = {
    screen: "menu", // menu | levels | help | settings | playing | paused | complete
    stage: "excavate", // excavate | drive_to_site | unload | return_to_dig | complete
    levelNum: 1,
    level: null,
    rig: null,
    jcb: null,
    signals: [],
    traffic: { vehicles: [], pedestrians: [] },
    convoy: [],
    progress: null,

    completedDeliveries: 0,
    requiredDeliveries: 1,
    score: 0,
    violations: 0,
    collisions: 0,
    elapsedSec: 0,
    timeSec: 0,
    unloadTimer: 0,
    unloading: false,
    unloadReverseBonus: false,
    safeDriveTimer: 0,
    exhaustTimer: 0,
    dustTimer: 0,
    alertTimer: 0,
    jcbHint: "",
    zoneAlign: null,
    nearestSignal: null,
    targetDistM: 0,
    returnHintReady: false,

    // Inputs
    keys: Object.create(null),
    touch: { left: false, right: false, forward: false, reverse: false, brake: false },
    jcbTouch: { swingLeft: false, swingRight: false, extendOut: false, extendIn: false, stickOut: false, stickIn: false, dig: false, dump: false, cyclePos: false },
    spaceActionMode: "dig",
    wheelSteer: 0,
    wheelActive: false
  };

  // Pre-allocated dynamic obstacle buffer to avoid per-frame GC allocations
  const dynObsBuf = [];

  let canvas, renderer, audio;
  let rafId = 0;
  let lastTs = 0;
  let accumulator = 0;
  let lastHudSync = 0;

  function showToast(msg, kind) {
    const el = $("hud-alert");
    if (!el) return;
    el.textContent = msg;
    el.className = "hud-alert " + (kind || "info");
    el.classList.remove("hidden");
    state.alertTimer = 2.4;
  }

  function announce(msg) {
    if (root.GPG && root.GPG.announce) {
      root.GPG.announce(msg);
    }
  }

  function loadLevel(num, startImmediately) {
    const id = Math.max(1, Math.min(L.TOTAL_LEVELS, Math.floor(Number(num) || 1)));
    state.levelNum = id;
    state.level = L.cloneLevelRuntime(L.getLevel(id));
    state.rig = P.createRig(state.level.spawn);
    state.jcb = P.createJcb(state.level.digSite, state.rig);
    P.updateJcbGeometry(state.jcb);

    state.completedDeliveries = 0;
    state.requiredDeliveries = state.level.requiredDeliveries; // Strictly Level N = N trolleys
    state.score = 0;
    state.violations = 0;
    state.collisions = 0;
    state.elapsedSec = 0;
    state.unloading = false;
    state.unloadTimer = 0;
    state.unloadReverseBonus = false;
    state.stage = "excavate";
    state.safeDriveTimer = 0;
    state.returnHintReady = false;
    state.targetDistM = 0;
    state.jcbHint = "";
    state.nearestSignal = null;
    state.zoneAlign = P.getZoneAlignment(state.rig, {
      x: state.level.targetSite.bayX,
      y: state.level.targetSite.bayY,
      w: state.level.targetSite.bayW,
      h: state.level.targetSite.bayH
    });

    spawnJourneyTraffic(false);
    state.convoy = C.createConvoy(state.level);
    S.setLastLevel(id);
    if (renderer) renderer.resetCamera(state.jcb.x, state.jcb.y + 18);

    if (startImmediately) {
      setScreen("playing");
      showToast(`Level ${id}: Load trolley 1 of ${state.requiredDeliveries} using the JCB!`, "info");
      syncHud(true);
    }
  }

  function spawnJourneyTraffic(randomizeSignals) {
    state.signals = P.createSignalStates(state.level.intersections, randomizeSignals);
    state.traffic = T.createTraffic(state.level, state.signals, state.rig);
  }

  function refreshMenuProgress() {
    const summaryEl = $("menu-progress");
    if (summaryEl && state.progress) {
      summaryEl.textContent = `Unlocked: Level ${state.progress.unlockedLevel} / ${L.TOTAL_LEVELS} • Deliveries: ${state.progress.totalDeliveries} • Score: ${state.progress.totalScore}`;
    }
  }

  function setScreen(next) {
    state.screen = next;
    const overlays = {
      menu: "menu-overlay",
      levels: "levels-overlay",
      help: "help-overlay",
      settings: "settings-overlay",
      paused: "pause-overlay",
      complete: "complete-overlay"
    };
    Object.keys(overlays).forEach((k) => {
      const el = $(overlays[k]);
      if (el) el.classList.toggle("hidden", k !== next);
    });
    const hud = $("hud");
    if (hud) hud.classList.toggle("hidden", next !== "playing" && next !== "paused");
    if (next === "menu") refreshMenuProgress();
    if (next === "levels") renderLevelGrid();
    if (next === "playing") {
      audio.unlock();
      if (!state.progress.settings.musicMuted) audio.startMusic();
      if (canvas) canvas.focus({ preventScroll: true });
      syncHud(true);
    } else if (audio) {
      audio.stopEngine();
    }
    syncControlBars();
  }

  function syncControlBars() {
    const driveBar = $("drive-controls");
    const jcbBar = $("jcb-controls");
    const actionBtn = $("hud-action-btn");
    const isPlaying = state.screen === "playing";
    const isExcavate = state.stage === "excavate";

    if (driveBar) {
      driveBar.classList.toggle("hidden", !isPlaying || isExcavate);
      const layout = state.progress.settings.controlLayout || "standard";
      driveBar.classList.toggle("layout-mirrored", layout === "mirrored");
      driveBar.classList.toggle("layout-compact", layout === "compact");
    }
    if (jcbBar) jcbBar.classList.toggle("hidden", !isPlaying || !isExcavate);

    const steeringMode = state.progress.settings.steeringMode;
    const wheelWrap = $("wheel-wrap");
    const btnWrap = $("steer-buttons-wrap");
    if (wheelWrap) wheelWrap.classList.toggle("hidden", steeringMode !== "wheel");
    if (btnWrap) btnWrap.classList.toggle("hidden", steeringMode === "wheel");

    if (actionBtn) {
      let label = "";
      let show = false;
      if (state.stage === "drive_to_site" && state.zoneAlign && state.zoneAlign.inZone && state.rig.trolleyLoad >= 100) {
        label = "UNLOAD (E)";
        show = true;
      } else if (state.stage === "return_to_dig" && state.returnHintReady) {
        label = "LOAD (E)";
        show = true;
      }
      actionBtn.textContent = label;
      actionBtn.classList.toggle("hidden", !show);
    }
  }

  function triggerInteract() {
    if (state.screen !== "playing") return;
    audio.unlock();

    if (state.stage === "excavate") {
      if (state.rig.trolleyLoad < 100 && !state.jcb.autoCycle) {
        state.jcb.autoCycle = true;
        state.jcb.autoPhase = state.jcb.bucketSoil > 0.5 ? 2 : 0;
      }
      return;
    }

    if (state.stage === "drive_to_site") {
      if (state.rig.trolleyLoad < 100) {
        showToast("Trolley is not fully loaded yet!", "warn");
        return;
      }
      const align = state.zoneAlign;
      if (align && align.inZone) {
        startUnload();
      } else if (align && align.nearZone) {
        showToast("Align the trolley inside the target box!", "info");
      } else {
        showToast("Drive to the target unloading site first.", "info");
      }
      return;
    }

    if (state.stage === "return_to_dig") {
      if (state.returnHintReady) {
        enterExcavateForNextTrip();
      } else {
        showToast("Return to the digging site for the next load.", "info");
      }
    }
  }

  function startUnload() {
    if (state.rig.trolleyLoad < 100 || state.unloading) return;
    state.stage = "unload";
    state.unloading = true;
    state.unloadTimer = 0;
    state.rig.speed = 0;
    state.unloadReverseBonus = Boolean(state.zoneAlign && state.zoneAlign.isReversePark);
    audio.playHydraulic();
    showToast("Hydraulic lift engaged — unloading soil!", "good");
    syncControlBars();
  }

  function enterExcavateForNextTrip() {
    state.stage = "excavate";
    state.rig.speed = 0;
    state.rig.trolleyLoad = 0;
    state.rig.tipAngle = 0;
    state.rig.fuel = 100; // Top up fuel at digging depot
    // Gently re-seat tractor inside loading bay beside JCB for relaxing digging
    state.rig.tx = state.level.spawn.x;
    state.rig.ty = state.level.spawn.y;
    state.rig.tAngle = 0;
    state.rig.trAngle = 0;
    P.syncRigGeometry(state.rig);
    state.jcb = P.createJcb(state.level.digSite, state.rig);
    P.updateJcbGeometry(state.jcb);
    // Randomize fresh traffic patterns for the new outbound journey!
    spawnJourneyTraffic(true);
    showToast(`Trip ${state.completedDeliveries + 1} / ${state.requiredDeliveries}: Dig & load soil!`, "info");
    syncControlBars();
    syncHud(true);
  }

  function completeCurrentDelivery() {
    state.rig.trolleyLoad = 0;
    state.rig.tipAngle = 0;
    state.unloading = false;
    state.completedDeliveries += 1;

    const bonusReverse = state.unloadReverseBonus ? 100 : 0;
    const deliveryPts = 300 + bonusReverse;
    state.score += deliveryPts;
    state.level.targetSite.fillProgress = state.completedDeliveries / state.requiredDeliveries;
    audio.playDeliveryComplete();

    if (state.completedDeliveries >= state.requiredDeliveries) {
      finishLevel();
    } else {
      state.stage = "return_to_dig";
      // Fresh randomized traffic wave on return trip
      spawnJourneyTraffic(true);
      showToast(
        `Delivered ${state.completedDeliveries}/${state.requiredDeliveries}! +${deliveryPts} pts. Return to dig site!`,
        "good"
      );
      announce(`Delivery ${state.completedDeliveries} of ${state.requiredDeliveries} complete. Return to digging site.`);
      syncControlBars();
      syncHud(true);
    }
  }

  function finishLevel() {
    state.stage = "complete";
    const stars =
      state.violations === 0 && state.collisions <= 1 ? 3 :
      state.violations <= 2 ? 2 : 1;
    state.progress = S.recordLevelComplete(state.levelNum, {
      score: state.score,
      timeSec: Math.round(state.elapsedSec),
      stars,
      violations: state.violations,
      deliveries: state.completedDeliveries
    });
    audio.playLevelComplete();

    $("complete-title").textContent = state.levelNum >= L.TOTAL_LEVELS ? "All 50 Levels Complete!" : `Level ${state.levelNum} Complete!`;
    $("complete-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    $("complete-deliveries").textContent = `${state.completedDeliveries} / ${state.requiredDeliveries}`;
    $("complete-score").textContent = String(state.score);
    $("complete-time").textContent = formatTime(state.elapsedSec);
    $("complete-violations").textContent = String(state.violations);
    $("btn-next-level").classList.toggle("hidden", state.levelNum >= L.TOTAL_LEVELS);
    setScreen("complete");
    announce(`Level ${state.levelNum} complete with ${stars} stars.`);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function getDriveInput() {
    const k = state.keys;
    const t = state.touch;
    return {
      left: Boolean(k.ArrowLeft || k.KeyA || t.left),
      right: Boolean(k.ArrowRight || k.KeyD || t.right),
      forward: Boolean(k.ArrowUp || k.KeyW || t.forward),
      reverse: Boolean(k.ArrowDown || k.KeyS || t.reverse),
      brake: Boolean(k.Space || t.brake),
      steer: state.wheelActive ? state.wheelSteer : 0
    };
  }

  function getJcbInput() {
    const k = state.keys;
    const t = state.jcbTouch;
    const cyclePos = Boolean(t.cyclePos);
    t.cyclePos = false;
    return {
      swingLeft: Boolean(k.ArrowLeft || k.KeyA || t.swingLeft),
      swingRight: Boolean(k.ArrowRight || k.KeyD || t.swingRight),
      extendOut: Boolean(k.ArrowUp || k.KeyW || t.extendOut),
      extendIn: Boolean(k.ArrowDown || k.KeyS || t.extendIn),
      stickOut: Boolean(k.KeyQ || t.stickOut),
      stickIn: Boolean(k.KeyZ || t.stickIn),
      bucketCurl: Boolean(k.KeyB),
      bucketOpen: Boolean(k.KeyN),
      cyclePos,
      dig: Boolean(k.Space && state.spaceActionMode === "dig") || Boolean(t.dig),
      dump: Boolean(k.Space && state.spaceActionMode === "dump") || Boolean(t.dump)
    };
  }

  function stepSimulation(dt) {
    state.timeSec += dt;
    if (state.alertTimer > 0) {
      state.alertTimer -= dt;
      if (state.alertTimer <= 0) {
        const el = $("hud-alert");
        if (el) el.classList.add("hidden");
      }
    }

    if (state.screen === "menu") {
      // Gentle living background preview while on main menu
      P.stepSignals(state.signals, dt);
      T.stepTraffic(state.traffic, state.level, state.signals, state.rig, dt, null, state.convoy);
      C.stepConvoy(state.convoy, state.level, state.signals, state.rig, state.traffic.vehicles, "drive_to_site", dt);
      return;
    }

    if (state.screen !== "playing") return;
    state.elapsedSec += dt;

    // 1. Update traffic signals
    P.stepSignals(state.signals, dt, (sig, newState) => {
      if (state.nearestSignal && state.nearestSignal.ix.id === sig.ix.id) {
        audio.playSignalChime(newState);
      }
    });

    // 2. Stage-specific physics
    if (state.stage === "excavate") {
      const jcbIn = getJcbInput();
      if (jcbIn.swingLeft || jcbIn.swingRight || jcbIn.stickIn || jcbIn.stickOut || jcbIn.bucketCurl || jcbIn.bucketOpen || jcbIn.dig || jcbIn.dump) {
        state.jcb.autoCycle = false;
      }
      const res = P.stepJcb(state.jcb, jcbIn, state.rig, state.level.digSite, dt, {
        onDig: (bx, by) => {
          audio.playDig();
          renderer.spawnSoil(bx, by, bx, by - 14, 8);
        },
        onDumpStart: () => audio.playSoilFall(),
        onSoilFall: (bx, by, tx, ty) => {
          audio.playSoilFall();
          renderer.spawnSoil(bx, by, tx, ty, 3);
        },
        onTrolleyOverload: () => {
          showToast("Trolley is full (100%)!", "warn");
        },
        onTrolleyFull: () => {
          state.score += 75;
          state.stage = "drive_to_site";
          audio.playDeliveryComplete();
          showToast("Trolley 100% loaded! Drive to the target site.", "good");
          syncControlBars();
          syncHud(true);
        }
      });

      state.jcbHint =
        state.rig.trolleyLoad >= 100 ? "FULL!" :
        state.jcb.bucketSoil >= 0.85 && res.overTrolley ? "DUMP!" :
        state.jcb.bucketSoil >= 0.85 ? "SWING TO TROLLEY" :
        res.overPile ? "HOLD DIG" : "SWING TO PILE";
    } else if (state.stage === "unload") {
      state.unloadTimer += dt;
      const dur = state.level.unloadDurationSec || 2.6;
      const p = P.clamp(state.unloadTimer / dur, 0, 1);
      // Raise -> dump -> lower
      state.rig.tipAngle = p < 0.78 ? P.clamp(p / 0.35, 0, 1) : P.clamp((1 - p) / 0.22, 0, 1);
      state.rig.trolleyLoad = Math.max(0, 100 * (1 - p / 0.85));

      if (p < 0.82 && Math.random() < 0.65) {
        const rearX = state.rig.trolleyCX - Math.cos(state.rig.trAngle) * 38;
        const rearY = state.rig.trolleyCY - Math.sin(state.rig.trAngle) * 38;
        renderer.spawnSoil(rearX, rearY, state.level.targetSite.pitX, state.level.targetSite.pitY, 4);
        audio.playSoilFall();
      }
      state.level.targetSite.fillProgress =
        (state.completedDeliveries + (1 - state.rig.trolleyLoad / 100)) / state.requiredDeliveries;

      if (p >= 1) {
        completeCurrentDelivery();
      }
    } else {
      // Driving stages: drive_to_site or return_to_dig
      const driveIn = getDriveInput();
      dynObsBuf.length = 0;
      for (let i = 0; i < state.traffic.vehicles.length; i++) dynObsBuf.push(state.traffic.vehicles[i]);
      for (let i = 0; i < state.convoy.length; i++) dynObsBuf.push(state.convoy[i]);

      const stepRes = P.stepRig(state.rig, driveIn, state.level, dt, dynObsBuf);
      if (stepRes.gearChanged) audio.playGearShift();

      if (stepRes.collision && stepRes.collision.impactSpeed > 18) {
        state.collisions += 1;
        state.score = Math.max(0, state.score - 25);
        audio.playCollision();
        showToast(
          stepRes.collision.body === "trolley"
            ? "Trolley bumped! -25 pts (drive carefully)"
            : "Bump! -25 pts",
          "warn"
        );
      }

      // Dust & exhaust particle effects
      if (Math.abs(state.rig.speed) > 35) {
        state.dustTimer -= dt;
        if (state.dustTimer <= 0) {
          state.dustTimer = 0.09;
          const bx = state.rig.trolleyCX - Math.cos(state.rig.trAngle) * 28;
          const by = state.rig.trolleyCY - Math.sin(state.rig.trAngle) * 28;
          renderer.spawnDust(bx, by, -Math.cos(state.rig.tAngle) * 14, -Math.sin(state.rig.tAngle) * 14, state.level.env.dustColor, 5);
        }
      }
      state.exhaustTimer -= dt;
      if (state.exhaustTimer <= 0) {
        state.exhaustTimer = state.rig.accelerating ? 0.14 : 0.42;
        const ex = state.rig.tx + Math.cos(state.rig.tAngle) * 28 + Math.sin(state.rig.tAngle) * 11;
        const ey = state.rig.ty + Math.sin(state.rig.tAngle) * 28 - Math.cos(state.rig.tAngle) * 11;
        renderer.spawnExhaust(ex, ey);
      }

      // Check traffic light rules & violations
      const events = P.checkSignalViolations(state.signals, state.rig);
      for (const ev of events) {
        if (ev.type === "red_violation") {
          state.violations += 1;
          state.score = Math.max(0, state.score - 100);
          audio.playViolation();
          showToast("Red Signal Violation! -100 pts — Please stop on RED", "danger");
          announce("Red signal violation. Minus 100 points.");
        } else if (ev.type === "red_stop") {
          state.score += 50;
          showToast("Great stop at red signal! +50 pts", "good");
        } else if (ev.type === "green_obey") {
          state.score += 30;
        }
      }

      // Gentle safe driving bonus
      if (Math.abs(state.rig.speed) > 45 && !stepRes.collision) {
        state.safeDriveTimer += dt;
        if (state.safeDriveTimer >= 8) {
          state.safeDriveTimer = 0;
          state.score += 20;
        }
      }

      // Check target / digging zone alignment
      if (state.stage === "drive_to_site") {
        state.zoneAlign = P.getZoneAlignment(state.rig, {
          x: state.level.targetSite.bayX,
          y: state.level.targetSite.bayY,
          w: state.level.targetSite.bayW,
          h: state.level.targetSite.bayH
        });
        state.targetDistM = Math.max(0, Math.round(state.zoneAlign.dist / 18));
        if (state.zoneAlign.inZone && state.zoneAlign.speedOk && state.rig.trolleyLoad >= 100) {
          // Highlight Unload button; player taps Unload / E (also auto-shows clear cue)
          syncControlBars();
        }
      } else if (state.stage === "return_to_dig") {
        const dDig = Math.hypot(state.rig.tx - state.level.digSite.bayX, state.rig.ty - state.level.digSite.bayY);
        state.targetDistM = Math.max(0, Math.round(dDig / 18));
        const ready = dDig < 170;
        if (ready !== state.returnHintReady) {
          state.returnHintReady = ready;
          syncControlBars();
          if (ready) showToast("Arrived at digging site! Tap LOAD (E) to start next trolley.", "good");
        }
      }
    }

    // 3. Find nearest signal for HUD indicator
    let bestSig = null;
    let bestD = Infinity;
    for (const s of state.signals) {
      const d = Math.hypot(state.rig.tractorCX - s.ix.x, state.rig.tractorCY - s.ix.y);
      if (d < bestD) {
        bestD = d;
        bestSig = s;
      }
    }
    state.nearestSignal = bestD < 520 ? bestSig : null;

    // 4. Update traffic & NPC convoy (with cross-street convoy yielding & pass-by audio)
    T.stepTraffic(state.traffic, state.level, state.signals, state.rig, dt, {
      onHorn: () => audio.playHorn()
    }, state.convoy);
    C.stepConvoy(state.convoy, state.level, state.signals, state.rig, state.traffic.vehicles, state.stage, dt);

    if (Math.abs(state.rig.speed) > 25 && state.stage !== "excavate") {
      for (let i = 0; i < state.traffic.vehicles.length; i++) {
        const v = state.traffic.vehicles[i];
        if (v.speed > 40 && Math.hypot(v.x - state.rig.tx, v.y - state.rig.ty) < 95) {
          audio.playTrafficPass();
          break;
        }
      }
    }

    // 5. Update audio
    audio.updateEngine(state.rig, state.stage, dt);
  }

  function syncHud(force) {
    if (!force && state.timeSec - lastHudSync < 0.08) return;
    lastHudSync = state.timeSec;
    if (!state.level || !state.rig) return;

    const lv = state.level;
    const done = state.completedDeliveries;
    const req = state.requiredDeliveries;
    const rem = Math.max(0, req - done);

    $("hud-level").textContent = `Lv ${lv.id}`;
    $("hud-deliveries").textContent = `${done} / ${req}`;
    $("hud-remaining").textContent = `${rem} left`;
    $("hud-load").textContent = `${Math.round(state.rig.trolleyLoad)}%`;
    $("hud-score").textContent = String(state.score);
    $("hud-speed").textContent = `${Math.round(Math.abs(state.rig.speed) * 0.28)} km/h`;
    $("hud-gear").textContent = state.rig.gear;
    const revBadge = $("hud-rev");
    if (revBadge) revBadge.classList.toggle("hidden", !(state.rig.reversing && state.stage !== "excavate"));
    const distEl = $("hud-dist");
    if (distEl) distEl.textContent = state.stage === "excavate" || state.stage === "unload" ? "0 m" : `${state.targetDistM} m`;
    $("hud-fuel").textContent = `${Math.round(state.rig.fuel)}%`;

    const pct = Math.min(100, Math.round(((done + (state.stage === "drive_to_site" || state.stage === "unload" ? state.rig.trolleyLoad / 100 * 0.45 : 0)) / req) * 100));
    $("hud-progress-fill").style.width = `${pct}%`;

    // Stage progress pills (1.DIG -> 2.HAUL -> 3.PARK -> 4.UNLOAD -> 5.RETURN)
    const stepsWrap = $("hud-stage-steps");
    if (stepsWrap) {
      const order = ["excavate", "drive_to_site", "park", "unload", "return_to_dig"];
      const activeKey =
        state.stage === "drive_to_site" && state.zoneAlign && state.zoneAlign.nearZone
          ? "park"
          : state.stage;
      const activeIdx = order.indexOf(activeKey);
      const chips = stepsWrap.children;
      for (let i = 0; i < chips.length; i++) {
        chips[i].classList.toggle("active", i === activeIdx);
        chips[i].classList.toggle("done", activeIdx > i || state.stage === "complete");
      }
    }

    // Target alignment indicator panel when near unloading bay
    const alignWrap = $("hud-align-wrap");
    if (alignWrap) {
      const showAlign = state.stage === "drive_to_site" && state.zoneAlign && state.zoneAlign.nearZone;
      alignWrap.classList.toggle("hidden", !showAlign);
      if (showAlign) {
        const a = state.zoneAlign;
        alignWrap.classList.toggle("ready", a.inZone);
        $("align-tractor-fill").style.width = `${a.tractorAlignPct}%`;
        $("align-trolley-fill").style.width = `${a.trolleyAlignPct}%`;
        $("align-status-text").textContent = a.inZone
          ? (a.isReversePark ? "REVERSE PERFECT! UNLOAD (E)" : "ALIGNED! UNLOAD (E)")
          : !a.trolleyPosOk ? "Move trolley inside bay"
          : !a.tractorPosOk ? "Bring tractor into bay"
          : "Straighten tractor & trolley";
      }
    }

    const objMap = {
      excavate: `Load trolley (${Math.round(state.rig.trolleyLoad)}%)`,
      drive_to_site: state.zoneAlign && state.zoneAlign.inZone
        ? "Stop & tap UNLOAD (E)"
        : `Reach ${lv.targetSite.shortName} (${state.targetDistM}m)`,
      unload: "Unloading soil…",
      return_to_dig: state.returnHintReady
        ? "Tap LOAD (E) at Dig Site"
        : `Return to Dig Site (${state.targetDistM}m)`,
      complete: "Level Complete!"
    };
    $("hud-stage").textContent = objMap[state.stage] || "";

    const sigEl = $("hud-signal");
    if (sigEl) {
      if (state.nearestSignal) {
        const s = state.nearestSignal;
        sigEl.className = `hud-pill signal-pill ${s.mainState}`;
        sigEl.textContent = `${s.mainState.toUpperCase()} ${s.remaining}s`;
        sigEl.classList.remove("hidden");
      } else {
        sigEl.classList.add("hidden");
      }
    }

    const loadBtn = $("btn-jcb-auto");
    if (loadBtn) {
      loadBtn.disabled = state.jcb.autoCycle || state.rig.trolleyLoad >= 100;
    }

    const wheelImg = $("steering-wheel");
    if (wheelImg) {
      const deg = Math.round((state.rig.steerAngle / state.rig.cfg.maxSteer) * 78);
      wheelImg.style.transform = `rotate(${deg}deg)`;
    }

    syncControlBars();
  }

  function loop(ts) {
    rafId = window.requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    accumulator += rawDt;

    while (accumulator >= FIXED_DT) {
      stepSimulation(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    if (renderer && state.level && state.rig) {
      renderer.render({
        level: state.level,
        rig: state.rig,
        jcb: state.jcb,
        traffic: state.traffic,
        convoy: state.convoy,
        signals: state.signals,
        stage: state.stage,
        cameraMode: state.progress.settings.cameraMode,
        guideEnabled: state.progress.settings.showGuide,
        showMinimap: state.progress.settings.showMinimap,
        jcbHint: state.jcbHint,
        zoneAlign: state.zoneAlign,
        targetFillRatio: state.level.targetSite.fillProgress,
        timeSec: state.timeSec
      }, rawDt);
    }

    if (state.screen === "playing") syncHud(false);
  }

  function renderLevelGrid() {
    const grid = $("level-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const unlocked = state.progress.unlockedLevel;
    for (let i = 1; i <= L.TOTAL_LEVELS; i++) {
      const lv = L.getLevel(i);
      const rec = state.progress.records[i];
      const isUnlocked = i <= unlocked;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-tile" + (isUnlocked ? "" : " locked") + (rec ? " done" : "");
      btn.disabled = !isUnlocked;
      btn.innerHTML =
        `<span class="lv-num">${i}</span>` +
        `<span class="lv-trips">${rec ? `${i}/${i}` : `0/${i}`} ${i === 1 ? "trip" : "trips"}</span>` +
        `<span class="lv-env">${lv.env.name.split(" ")[0]}</span>` +
        (rec ? `<span class="lv-score">${rec.bestScore} pts</span><span class="lv-stars">${"★".repeat(rec.stars)}${"☆".repeat(3 - rec.stars)}</span>` : isUnlocked ? `<span class="lv-stars">Play</span>` : `<span class="lv-stars">🔒</span>`);
      btn.addEventListener("click", () => {
        audio.unlock();
        loadLevel(i, true);
      });
      grid.appendChild(btn);
    }
  }

  function bindHoldButton(el, obj, key) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      audio.unlock();
      obj[key] = true;
      el.classList.add("active");
    };
    const up = (e) => {
      e.preventDefault();
      obj[key] = false;
      el.classList.remove("active");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }

  function bindRotaryWheel() {
    const wheel = $("steering-wheel");
    if (!wheel) return;
    let activeId = null;
    const updateFromEvent = (e) => {
      const rect = wheel.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const dx = e.clientX - cx;
      state.wheelSteer = P.clamp(dx / (rect.width * 0.42), -1, 1);
    };
    wheel.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      activeId = e.pointerId;
      state.wheelActive = true;
      if (wheel.setPointerCapture) wheel.setPointerCapture(activeId);
      updateFromEvent(e);
    });
    wheel.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activeId) return;
      updateFromEvent(e);
    });
    const end = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      state.wheelActive = false;
      state.wheelSteer = 0;
    };
    wheel.addEventListener("pointerup", end);
    wheel.addEventListener("pointercancel", end);
  }

  function syncSettingsUI() {
    const s = state.progress.settings;
    audio.setMuted(s.muted);
    audio.setMusicMuted(s.musicMuted);
    if (renderer) renderer.setQuality(s.graphicsQuality || "high");
    $("btn-toggle-sound").textContent = s.muted ? "SFX Sound: OFF" : "SFX Sound: ON";
    const musicBtn = $("btn-toggle-music");
    if (musicBtn) musicBtn.textContent = s.musicMuted ? "Music: OFF" : "Music: ON";
    $("btn-toggle-steer").textContent = `Steering: ${s.steeringMode === "wheel" ? "Wheel" : "Buttons"}`;
    const layoutBtn = $("btn-toggle-layout");
    if (layoutBtn) {
      const lName = (s.controlLayout || "standard");
      layoutBtn.textContent = `Controls Layout: ${lName[0].toUpperCase() + lName.slice(1)}`;
    }
    $("btn-toggle-cam").textContent = `Camera: ${s.cameraMode.replace("_", " ").toUpperCase()}`;
    const qualBtn = $("btn-toggle-quality");
    if (qualBtn) qualBtn.textContent = `Graphics: ${(s.graphicsQuality || "high").toUpperCase()}`;
    $("btn-toggle-guide").textContent = `Route Guide: ${s.showGuide ? "ON" : "OFF"}`;
    $("btn-toggle-minimap").textContent = `Mini-Map: ${s.showMinimap ? "ON" : "OFF"}`;
    const soundIconBtn = $("hud-sound-btn");
    if (soundIconBtn) {
      soundIconBtn.setAttribute("aria-pressed", String(!s.muted));
      soundIconBtn.textContent = s.muted ? "🔇" : "🔊";
    }
    const musicIconBtn = $("hud-music-btn");
    if (musicIconBtn) {
      musicIconBtn.setAttribute("aria-pressed", String(!s.musicMuted));
      musicIconBtn.textContent = s.musicMuted ? "🔕" : "🎵";
    }
    syncControlBars();
  }

  function cycleCamera() {
    const order = ["follow", "first_person", "overhead"];
    const cur = state.progress.settings.cameraMode;
    const idx = order.indexOf(cur);
    const next = order[(idx >= 0 ? idx + 1 : 0) % order.length];
    state.progress = S.updateSettings({ cameraMode: next });
    syncSettingsUI();
    showToast(`Camera: ${next.replace("_", " ").toUpperCase()}`, "info");
  }

  function toggleMute() {
    const next = !state.progress.settings.muted;
    state.progress = S.updateSettings({ muted: next });
    syncSettingsUI();
  }

  function toggleMusic() {
    audio.unlock();
    const next = !state.progress.settings.musicMuted;
    state.progress = S.updateSettings({ musicMuted: next });
    syncSettingsUI();
  }

  function bindEvents() {
    window.addEventListener("resize", () => {
      if (renderer) renderer.resize();
    });

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
        if (state.screen === "playing") e.preventDefault();
      }
      if (e.code === "Space" && !state.keys.Space && state.stage === "excavate") {
        // Lock dig/dump intent for duration of key hold to prevent rapid oscillation
        state.spaceActionMode = state.jcb && state.jcb.bucketSoil >= 0.72 ? "dump" : "dig";
      }
      if (e.code === "Tab" && !e.repeat && state.stage === "excavate" && state.screen === "playing") {
        state.jcbTouch.cyclePos = true;
      }
      state.keys[e.code] = true;
      if (e.repeat) return;

      if (e.code === "KeyP" || e.code === "Escape") {
        if (state.screen === "playing") setScreen("paused");
        else if (state.screen === "paused") setScreen("playing");
        else if (["levels", "help", "settings"].includes(state.screen)) setScreen("menu");
      } else if (e.code === "KeyE") {
        triggerInteract();
      } else if (e.code === "KeyH" && state.screen === "playing") {
        audio.unlock();
        audio.playHorn();
      } else if (e.code === "KeyC" && state.screen === "playing") {
        cycleCamera();
      } else if (e.code === "KeyM") {
        toggleMute();
      } else if (e.code === "KeyR" && (state.screen === "playing" || state.screen === "paused")) {
        loadLevel(state.levelNum, true);
      }
    });

    window.addEventListener("keyup", (e) => {
      state.keys[e.code] = false;
    });

    // Clear held inputs if window loses focus
    window.addEventListener("blur", () => {
      Object.keys(state.keys).forEach((k) => { state.keys[k] = false; });
      Object.keys(state.touch).forEach((k) => { state.touch[k] = false; });
      Object.keys(state.jcbTouch).forEach((k) => { state.jcbTouch[k] = false; });
      state.wheelActive = false;
      state.wheelSteer = 0;
    });

    // Menu & modal buttons
    $("btn-play").addEventListener("click", () => {
      audio.unlock();
      loadLevel(state.progress.lastLevel || 1, true);
    });
    $("btn-levels").addEventListener("click", () => setScreen("levels"));
    $("btn-help").addEventListener("click", () => setScreen("help"));
    $("btn-settings").addEventListener("click", () => setScreen("settings"));
    $("btn-levels-back").addEventListener("click", () => setScreen("menu"));
    $("btn-help-back").addEventListener("click", () => setScreen("menu"));
    $("btn-settings-back").addEventListener("click", () => setScreen("menu"));

    $("btn-resume").addEventListener("click", () => setScreen("playing"));
    $("btn-pause-restart").addEventListener("click", () => loadLevel(state.levelNum, true));
    $("btn-pause-levels").addEventListener("click", () => setScreen("levels"));
    $("btn-pause-menu").addEventListener("click", () => setScreen("menu"));

    $("btn-next-level").addEventListener("click", () => loadLevel(Math.min(L.TOTAL_LEVELS, state.levelNum + 1), true));
    $("btn-replay-level").addEventListener("click", () => loadLevel(state.levelNum, true));
    $("btn-complete-menu").addEventListener("click", () => setScreen("menu"));

    // HUD buttons
    $("hud-home-btn").addEventListener("click", () => setScreen("menu"));
    $("hud-pause-btn").addEventListener("click", () => setScreen("paused"));
    $("hud-restart-btn").addEventListener("click", () => loadLevel(state.levelNum, true));
    $("hud-cam-btn").addEventListener("click", cycleCamera);
    const hudMusicBtn = $("hud-music-btn");
    if (hudMusicBtn) hudMusicBtn.addEventListener("click", toggleMusic);
    $("hud-sound-btn").addEventListener("click", toggleMute);
    $("hud-horn-btn").addEventListener("click", () => {
      audio.unlock();
      audio.playHorn();
    });
    $("hud-action-btn").addEventListener("click", triggerInteract);

    // Settings toggles
    $("btn-toggle-sound").addEventListener("click", toggleMute);
    const btnMusic = $("btn-toggle-music");
    if (btnMusic) btnMusic.addEventListener("click", toggleMusic);
    $("btn-toggle-steer").addEventListener("click", () => {
      const next = state.progress.settings.steeringMode === "wheel" ? "buttons" : "wheel";
      state.progress = S.updateSettings({ steeringMode: next });
      syncSettingsUI();
    });
    const btnLayout = $("btn-toggle-layout");
    if (btnLayout) {
      btnLayout.addEventListener("click", () => {
        const order = ["standard", "compact", "mirrored"];
        const cur = state.progress.settings.controlLayout || "standard";
        const next = order[(order.indexOf(cur) + 1) % order.length];
        state.progress = S.updateSettings({ controlLayout: next });
        syncSettingsUI();
      });
    }
    $("btn-toggle-cam").addEventListener("click", cycleCamera);
    const btnQuality = $("btn-toggle-quality");
    if (btnQuality) {
      btnQuality.addEventListener("click", () => {
        const order = ["low", "medium", "high"];
        const cur = state.progress.settings.graphicsQuality || "high";
        const next = order[(order.indexOf(cur) + 1) % order.length];
        state.progress = S.updateSettings({ graphicsQuality: next });
        syncSettingsUI();
      });
    }
    $("btn-toggle-guide").addEventListener("click", () => {
      state.progress = S.updateSettings({ showGuide: !state.progress.settings.showGuide });
      syncSettingsUI();
    });
    $("btn-toggle-minimap").addEventListener("click", () => {
      state.progress = S.updateSettings({ showMinimap: !state.progress.settings.showMinimap });
      syncSettingsUI();
    });
    $("btn-reset-progress").addEventListener("click", () => {
      if (window.confirm("Reset all unlocked levels and scores?")) {
        state.progress = S.resetProgress();
        loadLevel(1, false);
        refreshMenuProgress();
        showToast("Progress reset.", "info");
      }
    });

    // Driving touch controls
    bindHoldButton($("ctrl-left"), state.touch, "left");
    bindHoldButton($("ctrl-right"), state.touch, "right");
    bindHoldButton($("ctrl-gas"), state.touch, "forward");
    bindHoldButton($("ctrl-rev"), state.touch, "reverse");
    bindHoldButton($("ctrl-brake"), state.touch, "brake");
    bindRotaryWheel();

    // JCB touch controls
    bindHoldButton($("jcb-left"), state.jcbTouch, "swingLeft");
    bindHoldButton($("jcb-right"), state.jcbTouch, "swingRight");
    bindHoldButton($("jcb-in"), state.jcbTouch, "extendIn");
    bindHoldButton($("jcb-out"), state.jcbTouch, "extendOut");
    bindHoldButton($("jcb-stick-in"), state.jcbTouch, "stickIn");
    bindHoldButton($("jcb-stick-out"), state.jcbTouch, "stickOut");
    bindHoldButton($("jcb-dig"), state.jcbTouch, "dig");
    bindHoldButton($("jcb-dump"), state.jcbTouch, "dump");
    const jcbPosBtn = $("jcb-pos");
    if (jcbPosBtn) {
      jcbPosBtn.addEventListener("click", () => {
        audio.unlock();
        state.jcbTouch.cyclePos = true;
      });
    }
    $("btn-jcb-auto").addEventListener("click", triggerInteract);

    window.addEventListener("beforeunload", () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (audio) audio.dispose();
    });
  }

  function init() {
    canvas = $("game-canvas");
    audio = new AudioEngine();
    renderer = new Renderer(canvas);
    state.progress = S.load();

    // Sync subtitle stats on menu
    refreshMenuProgress();

    syncSettingsUI();
    bindEvents();
    loadLevel(state.progress.lastLevel || 1, false);
    setScreen("menu");

    // Register service worker for offline PWA support
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    }

    lastTs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  // Expose safe read/test hooks for verification
  root.JCBTransport = {
    getState: () => state,
    loadLevel,
    setScreen,
    triggerInteract,
    startUnload,
    completeCurrentDelivery,
    enterExcavateForNextTrip,
    stepSimulation
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
