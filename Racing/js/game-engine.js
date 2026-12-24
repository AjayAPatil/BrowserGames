/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Core Game Engine & Renderer
   Single-RAF 60 FPS loop using true 3D camera-basis projection so straight
   roads, curves, hairpins, hills, bridges, tunnels, figure-8s, and full 360°
   vertical loops all render smoothly in one unified lightweight Canvas engine.
   ============================================================================ */
(function (global) {
  "use strict";

  const DRAW_AHEAD_SEGS = 92;   // ~460m sightline
  const DRAW_BEHIND_SEGS = 3;

  function createEngine(canvas, callbacks) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const cbs = callbacks || {};

    let width = 800;
    let height = 450;
    let dpr = 1;

    let mode = "demo"; // "demo" | "playing" | "paused" | "finished"
    let rafId = null;
    let lastTimestamp = 0;
    let elapsedTime = 0;
    let raceTimer = 0;
    let collisionCount = 0;
    let quality = "high";
    let showMinimap = true;
    let units = "kmh";

    let level = null;
    let road = null;
    let vehicle = null;
    let state = null;
    let cam = null;
    let entities = { obstacles: [], traffic: [] };

    // Weather particle pool (zero GC during gameplay)
    const WEATHER_COUNT = 85;
    const weatherPool = [];
    for (let i = 0; i < WEATHER_COUNT; i++) {
      weatherPool.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.4 + Math.random() * 0.9,
        size: 1 + Math.random() * 2.5
      });
    }

    // Track projected segment cache array (reused every frame)
    const projPool = [];
    for (let i = 0; i < DRAW_AHEAD_SEGS + DRAW_BEHIND_SEGS + 10; i++) {
      projPool.push({
        seg: null,
        pL: null, pR: null, pC: null,
        pOuterL: null, pOuterR: null
      });
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.floor(rect.width || global.innerWidth));
      const targetH = Math.max(240, Math.floor(rect.height || global.innerHeight));
      const maxDpr = quality === "high" ? 2 : 1.25;
      dpr = Math.min(maxDpr, global.devicePixelRatio || 1);
      width = targetW;
      height = targetH;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function loadLevel(levelId, vehicleId, startMode) {
      level = global.LevelSystem.getLevelById(levelId);
      vehicle = global.VehicleConfig.getVehicleById(vehicleId);
      road = global.RoadSystem.buildRoad(level);
      state = global.RacingPhysics.createState(vehicle);
      cam = global.RacingCamera.createCamera();
      global.RacingCamera.snapToPlayer(cam, state, road, vehicle);
      entities = global.CollisionSystem.populateEntities(road, level);

      raceTimer = 0;
      collisionCount = 0;
      mode = startMode || "playing";

      if (global.RacingControls) {
        global.RacingControls.resetAllInputs();
        global.RacingControls.setActive(mode === "playing");
      }

      if (mode === "playing" && global.RacingAudio) {
        global.RacingAudio.startEngine(vehicle.soundType);
      } else if (global.RacingAudio) {
        global.RacingAudio.pauseEngine();
      }
    }

    function startDemo() {
      loadLevel(15, global.RacingStorage.load().selectedVehicle || "sports-car", "demo");
    }

    function startRace(levelId, vehicleId) {
      loadLevel(levelId, vehicleId, "playing");
      if (cbs.onHudUpdate) emitHud(true);
    }

    function pause() {
      if (mode !== "playing") return;
      mode = "paused";
      if (global.RacingControls) global.RacingControls.setActive(false);
      if (global.RacingAudio) global.RacingAudio.pauseEngine();
    }

    function resume() {
      if (mode !== "paused") return;
      mode = "playing";
      lastTimestamp = performance.now();
      if (global.RacingControls) global.RacingControls.setActive(true);
      if (global.RacingAudio && vehicle) global.RacingAudio.startEngine(vehicle.soundType);
    }

    function restart() {
      if (!level || !vehicle) return;
      startRace(level.id, vehicle.id);
    }

    function setOptions(opts) {
      if (opts.quality === "high" || opts.quality === "balanced") {
        quality = opts.quality;
        resize();
      }
      if (typeof opts.showMinimap === "boolean") showMinimap = opts.showMinimap;
      if (opts.units === "kmh" || opts.units === "mph") units = opts.units;
    }

    // ── Loop management (prevents duplicate RAF loops!) ────────────────────
    function startLoop() {
      if (rafId !== null) return;
      lastTimestamp = performance.now();
      const tick = (now) => {
        const rawDt = (now - lastTimestamp) / 1000;
        lastTimestamp = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));

        update(dt);
        render();

        rafId = global.requestAnimationFrame(tick);
      };
      rafId = global.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId !== null) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    // ── Simulation Step ────────────────────────────────────────────────────
    let hudAccum = 0;

    function update(dt) {
      elapsedTime += dt;
      if (!state || !road || !vehicle) return;

      if (mode === "paused" || mode === "finished") {
        // Gentle camera idle & engine silence
        return;
      }

      let input;
      if (mode === "demo") {
        // Smooth autopilot scenic drive behind Home screen
        const lookSeg = global.RoadSystem.sampleAt(road, state.s + 22);
        const autoSteer = Math.max(-0.85, Math.min(0.85, lookSeg.curvature * 65 - state.lat * 0.14));
        input = {
          accelerate: state.speed < Math.min(28, vehicle.maxSpeedMs * 0.72),
          brake: false,
          handbrake: false,
          steer: autoSteer
        };
        if (state.s >= road.finishDistance - 30) {
          state.s = 4;
          state.lat = 0;
        }
      } else {
        input = global.RacingControls ? global.RacingControls.sample(dt) : { accelerate: false, brake: false, handbrake: false, steer: 0 };
        raceTimer += dt;
      }

      const physEvent = global.RacingPhysics.step(state, vehicle, road, level, input, dt);
      if (mode === "playing" && physEvent && physEvent.event === "speedBump" && global.RacingAudio) {
        global.RacingAudio.playSpeedBump();
      }

      // Move traffic & update knocked cones
      global.CollisionSystem.updateTraffic(entities.traffic, road, dt);
      global.CollisionSystem.updateObstacles(entities.obstacles, dt);

      // Collision detection in active play
      if (mode === "playing") {
        const colEvent = global.CollisionSystem.checkCollisions(state, vehicle, entities);
        if (colEvent) {
          if (colEvent.count > 0) collisionCount += colEvent.count;
          if (global.RacingAudio) global.RacingAudio.playCollision(colEvent.severity);
          if (cbs.onCollision) cbs.onCollision(colEvent, collisionCount);
        }
      }

      // Camera update
      global.RacingCamera.updateCamera(cam, state, road, vehicle, dt, elapsedTime);

      // Audio update
      if (mode === "playing" && global.RacingAudio) {
        const spdRatio = Math.abs(state.speed) / Math.max(10, vehicle.maxSpeedMs);
        global.RacingAudio.updateEngine(spdRatio, state.throttle, state.braking, state.onBoost, level.weather);
      }

      // Weather particles
      updateWeather(dt);

      // Check Finish Line!
      if (mode === "playing" && state.s >= road.finishDistance) {
        finishRace();
        return;
      }

      // Throttled HUD updates (~20 Hz to avoid unnecessary DOM thrash)
      hudAccum += dt;
      if (mode === "playing" && hudAccum >= 0.05) {
        hudAccum = 0;
        emitHud(false);
      }
    }

    function finishRace() {
      mode = "finished";
      if (global.RacingControls) global.RacingControls.setActive(false);
      if (global.RacingAudio) {
        global.RacingAudio.pauseEngine();
        global.RacingAudio.playFinishFanfare();
      }

      // Fair 3-star rating based on completion time & collisions
      const targets = level.starTimes;
      let stars = 1;
      if (raceTimer <= targets.three && collisionCount <= 2) {
        stars = 3;
      } else if (raceTimer <= targets.two && collisionCount <= 6) {
        stars = 2;
      } else if (raceTimer <= targets.three * 1.15 && collisionCount === 0) {
        // Bonus reward for clean driving!
        stars = 3;
      }

      const saveRes = global.RacingStorage.recordCompletion(
        level.id, raceTimer, stars, collisionCount, vehicle.id
      );

      if (cbs.onLevelComplete) {
        cbs.onLevelComplete({
          level,
          vehicle,
          time: raceTimer,
          bestTime: saveRes.record.bestTime,
          isNewBest: saveRes.isNewBest,
          stars,
          collisions: collisionCount
        });
      }
    }

    function emitHud(force) {
      if (!cbs.onHudUpdate || !state || !road || !level || !vehicle) return;
      const kmh = Math.max(0, Math.round(Math.abs(state.speed) * 3.6));
      const displaySpeed = units === "mph" ? Math.round(kmh * 0.621371) : kmh;
      const distLeft = Math.max(0, Math.round(road.finishDistance - state.s));
      const curSeg = global.RoadSystem.sampleAt(road, state.s);
      cbs.onHudUpdate({
        levelId: level.id,
        levelName: level.name,
        vehicleName: vehicle.name,
        speed: displaySpeed,
        speedRatio: Math.min(1, Math.abs(state.speed) / Math.max(10, vehicle.maxSpeedMs)),
        unitLabel: units === "mph" ? "mph" : "km/h",
        timer: raceTimer,
        distLeft,
        progress: Math.max(0, Math.min(1, state.s / road.finishDistance)),
        collisions: collisionCount,
        inLoop: curSeg.inLoop,
        onBoost: state.onBoost,
        slopePct: Math.round(curSeg.slope * 100),
        force
      });
    }

    function updateWeather(dt) {
      if (!level || level.weather === "clear") return;
      const speedMult = level.weather === "rain" ? 2.4 : level.weather === "snow" ? 0.35 : 0.85;
      for (let i = 0; i < weatherPool.length; i++) {
        const p = weatherPool[i];
        if (level.weather === "sandstorm" || level.weather === "dust") {
          p.x -= dt * p.speed * speedMult;
          p.y += dt * 0.08 * (Math.sin(elapsedTime + i) * 0.5 + 0.5);
        } else {
          p.y += dt * p.speed * speedMult;
          p.x += dt * (level.weather === "snow" ? Math.sin(elapsedTime * 1.5 + i) * 0.08 : -0.35);
        }
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
        if (p.x < -0.05) { p.x = 1.05; p.y = Math.random(); }
        if (p.x > 1.05) { p.x = -0.05; }
      }
    }

    // ── Rendering Pipeline ─────────────────────────────────────────────────
    function render() {
      if (!road || !state || !cam || !level) return;

      const curSeg = global.RoadSystem.sampleAt(road, state.s);
      const pal = global.RoadSystem.ENV_PALETTES[curSeg.env] || global.RoadSystem.ENV_PALETTES.countryside;

      // Apply subtle camera roll (smooth corner banking)
      ctx.save();
      if (Math.abs(cam.roll) > 0.002) {
        ctx.translate(width * 0.5, height * 0.5);
        ctx.rotate(cam.roll);
        ctx.translate(-width * 0.5, -height * 0.5);
      }

      // 1. Sky, Sun, Clouds & Horizon Mountains (flips smoothly inside 360° loops!)
      drawBackdrop(pal, curSeg);

      // 2. Project visible road segments
      const curIdx = Math.floor(state.s / road.segLen);
      const startIdx = Math.max(0, curIdx - DRAW_BEHIND_SEGS);
      const endIdx = Math.min(road.segments.length - 1, curIdx + DRAW_AHEAD_SEGS);

      let count = 0;
      for (let i = startIdx; i <= endIdx; i++) {
        const seg = road.segments[i];
        const hw = seg.width * 0.5;
        const pC = global.RacingCamera.projectPoint(cam, seg.x, seg.y, seg.z, width, height);
        const pL = global.RacingCamera.projectPoint(
          cam,
          seg.x - seg.rx * hw, seg.y - seg.ry * hw, seg.z - seg.rz * hw,
          width, height
        );
        const pR = global.RacingCamera.projectPoint(
          cam,
          seg.x + seg.rx * hw, seg.y + seg.ry * hw, seg.z + seg.rz * hw,
          width, height
        );
        if (!pL || !pR || !pC) continue;

        const outW = hw + (seg.structure === "bridge" ? 0.95 : 1.15);
        const pOuterL = global.RacingCamera.projectPoint(
          cam,
          seg.x - seg.rx * outW, seg.y - seg.ry * outW, seg.z - seg.rz * outW,
          width, height
        );
        const pOuterR = global.RacingCamera.projectPoint(
          cam,
          seg.x + seg.rx * outW, seg.y + seg.ry * outW, seg.z + seg.rz * outW,
          width, height
        );

        const slot = projPool[count++];
        slot.seg = seg;
        slot.pL = pL;
        slot.pR = pR;
        slot.pC = pC;
        slot.pOuterL = pOuterL || pL;
        slot.pOuterR = pOuterR || pR;
      }

      // 3. Draw road back-to-front (painter's algorithm)
      for (let k = count - 1; k >= 1; k--) {
        const far = projPool[k];
        const near = projPool[k - 1];
        const seg = near.seg;
        const sPal = global.RoadSystem.ENV_PALETTES[seg.env] || pal;
        const alt = (seg.index % 2) === 0;

        // Ground shoulder ribbon (extended wide outside bridge/loop)
        if (!seg.inLoop && seg.structure !== "bridge") {
          ctx.fillStyle = alt ? sPal.groundA : sPal.groundB;
          const minY = Math.min(far.pL.y, far.pR.y);
          const maxY = Math.max(near.pL.y, near.pR.y);
          if (maxY >= minY) {
            ctx.fillRect(-60, minY, width + 120, Math.max(1, maxY - minY + 1.5));
          }
        }

        // Loop steel support frame underneath 360° loop deck
        if (seg.inLoop && seg.index % 4 === 0) {
          drawLoopSupport(near, seg);
        }

        // Bridge piers plunging down to water
        if (seg.structure === "bridge" && seg.index % 5 === 0) {
          drawBridgePier(near);
        }

        // Outer curb / rumble strip
        ctx.fillStyle = alt ? sPal.curbA : sPal.curbB;
        drawQuad(near.pOuterL, near.pOuterR, far.pOuterR, far.pOuterL);

        // Main road asphalt / dirt / snow / sand quad
        if (seg.boostPad) {
          const pulse = Math.sin(elapsedTime * 16 + seg.index) > 0;
          ctx.fillStyle = pulse ? "#0284c7" : "#0ea5e9";
        } else {
          ctx.fillStyle = alt ? sPal.roadA : sPal.roadB;
        }
        drawQuad(near.pL, near.pR, far.pR, far.pL);

        // Boost chevron arrows
        if (seg.boostPad) {
          drawBoostChevron(near, far);
        }

        // Lane markings
        if (seg.lanes >= 2 && (seg.index % 3) < 2) {
          ctx.fillStyle = sPal.laneColor;
          for (let l = 1; l < seg.lanes; l++) {
            const frac = l / seg.lanes;
            const lw = 0.012;
            const nL = lerpPt(near.pL, near.pR, frac - lw);
            const nR = lerpPt(near.pL, near.pR, frac + lw);
            const fL = lerpPt(far.pL, far.pR, frac - lw);
            const fR = lerpPt(far.pL, far.pR, frac + lw);
            drawQuad(nL, nR, fR, fL);
          }
        }

        // Speed bump stripe
        if (seg.speedBump) {
          ctx.fillStyle = "#facc15";
          drawQuad(near.pL, near.pR, far.pR, far.pL);
          ctx.fillStyle = "#0f172a";
          for (let b = 0; b < 5; b++) {
            const f0 = b / 5 + 0.02;
            const f1 = f0 + 0.10;
            drawQuad(
              lerpPt(near.pL, near.pR, f0),
              lerpPt(near.pL, near.pR, f1),
              lerpPt(far.pL, far.pR, f1),
              lerpPt(far.pL, far.pR, f0)
            );
          }
        }

        // Start & Finish checkered strip + overhead arch
        if (seg.isStart || seg.isFinish) {
          drawCheckeredLine(near, far);
          drawArch(near, seg, seg.isFinish ? "FINISH" : "START");
        }

        // Tunnel concrete arch ribs & lights
        if (seg.structure === "tunnel" && (seg.index % 2 === 0)) {
          drawTunnelArch(near, seg);
        }

        // Bridge side guardrails
        if (seg.structure === "bridge") {
          drawBridgeRails(near, far, seg);
        }

        // Roadside props (trees, houses, rocks, cranes, snowmen, lamps)
        if (seg.props && seg.props.length > 0 && quality === "high") {
          for (let p = 0; p < seg.props.length; p++) {
            drawProp(seg, seg.props[p]);
          }
        } else if (seg.props && seg.props.length > 0 && seg.index % 6 === 0) {
          drawProp(seg, seg.props[0]);
        }
      }

      // 4. Draw static obstacles & moving traffic sorted far-to-near
      const drawables = [];
      for (let i = 0; i < entities.obstacles.length; i++) {
        const o = entities.obstacles[i];
        const ds = o.s - state.s;
        if (ds < -6 || ds > DRAW_AHEAD_SEGS * road.segLen) continue;
        drawables.push({ kind: "obs", item: o, ds });
      }
      for (let i = 0; i < entities.traffic.length; i++) {
        const t = entities.traffic[i];
        const ds = t.s - state.s;
        if (ds < -6 || ds > DRAW_AHEAD_SEGS * road.segLen) continue;
        drawables.push({ kind: "car", item: t, ds });
      }
      drawables.sort((a, b) => b.ds - a.ds);

      for (let i = 0; i < drawables.length; i++) {
        const d = drawables[i];
        if (d.kind === "obs") drawObstacle(d.item);
        else drawTrafficCar(d.item);
      }

      // 5. Draw Player Vehicle (centered cleanly with clear separation from controls & top HUD)
      const isNarrowPortrait = width < 480 && height > width;
      const pScreenX = width * 0.5 + (state.latVel * 3.8 + state.steerInput * 10);
      const pScreenY = height * (isNarrowPortrait ? 0.80 : 0.89) + cam.shakeY * 0.6;
      const pScale = Math.max(0.70, Math.min(1.22, Math.min(width / 680, height / 430)));
      global.VehicleRenderer.drawChaseVehicle(ctx, vehicle, pScreenX, pScreenY, pScale, {
        steer: state.steerInput,
        braking: state.braking,
        throttle: state.throttle,
        speed: state.speed,
        wheelSpin: state.wheelSpin,
        bounceY: state.bounceY,
        time: elapsedTime,
        trailerAngle: state.trailerAngle,
        hitFlash: state.hitFlash
      });

      ctx.restore();

      // 6. Weather Overlay (rain, snow, sandstorm, dust)
      drawWeather();

      // 7. Speed lines when flying fast or boosting
      const spdRatio = Math.abs(state.speed) / Math.max(12, vehicle.maxSpeedMs);
      if (state.onBoost || spdRatio > 0.85) {
        drawSpeedLines(state.onBoost ? 1.0 : (spdRatio - 0.85) * 4);
      }

      // 8. Hit flash vignette
      if (state.hitFlash > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.32, state.hitFlash * 0.9)})`;
        ctx.fillRect(0, 0, width, height);
      }

      // 9. Minimap (top-right corner during active play)
      if (mode === "playing" && showMinimap) {
        drawMinimap();
      }
    }

    function drawBackdrop(pal, curSeg) {
      // Flip horizon gently when upside-down inside a 360° vertical loop!
      const isInverted = curSeg.uy < 0;
      const horizonY = height * (0.48 + curSeg.fy * 0.16);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (isInverted) {
        skyGrad.addColorStop(0, pal.groundB);
        skyGrad.addColorStop(0.5, pal.skyBot);
        skyGrad.addColorStop(1, pal.skyTop);
      } else {
        skyGrad.addColorStop(0, pal.skyTop);
        skyGrad.addColorStop(Math.max(0.15, Math.min(0.75, horizonY / height * 0.72)), pal.skyMid);
        skyGrad.addColorStop(Math.max(0.25, Math.min(0.88, horizonY / height)), pal.skyBot);
        skyGrad.addColorStop(1, pal.groundB);
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-60, -60, width + 120, height + 120);

      if (curSeg.structure === "tunnel") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.fillRect(-60, -60, width + 120, height + 120);
        return;
      }

      // Sun / glow
      const yawOffset = Math.atan2(cam.fx, cam.fz) * width * 0.25;
      const sunX = ((width * 0.72 - yawOffset) % (width * 1.4) + width * 1.4) % (width * 1.4) - width * 0.2;
      const sunY = isInverted ? height * 0.78 : Math.max(46, horizonY * 0.38);
      ctx.save();
      ctx.fillStyle = pal.sunColor;
      ctx.shadowColor = pal.sunColor;
      ctx.shadowBlur = 32;
      ctx.beginPath();
      ctx.arc(sunX, sunY, Math.min(width, height) * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!isInverted) {
        // Parallax Clouds
        ctx.fillStyle = "rgba(255,255,255,0.62)";
        for (let i = 0; i < 5; i++) {
          const cx = ((i * width * 0.27 - yawOffset * 0.5 + elapsedTime * 6) % (width + 180) + (width + 180)) % (width + 180) - 90;
          const cy = horizonY * (0.22 + (i % 3) * 0.16);
          ctx.beginPath();
          ctx.ellipse(cx, cy, 48, 16, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 26, cy - 8, 30, 14, 0, 0, Math.PI * 2);
          ctx.ellipse(cx - 24, cy - 4, 28, 12, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Far Mountain Ridge
        ctx.fillStyle = pal.mountainFar;
        ctx.beginPath();
        ctx.moveTo(-60, horizonY + 80);
        for (let x = -60; x <= width + 80; x += 60) {
          const h = Math.sin((x + yawOffset * 0.7) * 0.0085) * 38 + Math.cos((x + yawOffset * 0.7) * 0.017) * 20;
          ctx.lineTo(x, horizonY - 28 - h);
        }
        ctx.lineTo(width + 80, horizonY + 120);
        ctx.closePath();
        ctx.fill();

        // Near Hill Ridge
        ctx.fillStyle = pal.mountainNear;
        ctx.beginPath();
        ctx.moveTo(-60, horizonY + 120);
        for (let x = -60; x <= width + 80; x += 48) {
          const h = Math.sin((x + yawOffset * 1.1) * 0.014 + 1.2) * 22 + Math.cos((x + yawOffset * 1.1) * 0.025) * 12;
          ctx.lineTo(x, horizonY - 6 - h);
        }
        ctx.lineTo(width + 80, height + 80);
        ctx.lineTo(-60, height + 80);
        ctx.closePath();
        ctx.fill();

        // Flat base ground beneath horizon
        ctx.fillStyle = pal.groundB;
        ctx.fillRect(-60, horizonY + 10, width + 120, height - horizonY + 80);
      }
    }

    function drawQuad(p1, p2, p3, p4) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    }

    function lerpPt(a, b, t) {
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }

    function drawBoostChevron(near, far) {
      ctx.fillStyle = "#fef08a";
      const fC = lerpPt(far.pL, far.pR, 0.5);
      const nL = lerpPt(near.pL, near.pR, 0.25);
      const nR = lerpPt(near.pL, near.pR, 0.75);
      const nC = lerpPt(near.pL, near.pR, 0.5);
      const mC = lerpPt(nC, fC, 0.45);
      ctx.beginPath();
      ctx.moveTo(nL.x, nL.y);
      ctx.lineTo(fC.x, fC.y);
      ctx.lineTo(nR.x, nR.y);
      ctx.lineTo(mC.x, mC.y);
      ctx.closePath();
      ctx.fill();
    }

    function drawCheckeredLine(near, far) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = c % 2 === 0 ? "#ffffff" : "#0f172a";
        drawQuad(
          lerpPt(near.pL, near.pR, c / cols),
          lerpPt(near.pL, near.pR, (c + 1) / cols),
          lerpPt(far.pL, far.pR, (c + 1) / cols),
          lerpPt(far.pL, far.pR, c / cols)
        );
      }
    }

    function drawArch(near, seg, label) {
      const archH = 6.2;
      const topL = global.RacingCamera.projectPoint(
        cam,
        seg.x - seg.rx * seg.width * 0.54 + seg.ux * archH,
        seg.y - seg.ry * seg.width * 0.54 + seg.uy * archH,
        seg.z - seg.rz * seg.width * 0.54 + seg.uz * archH,
        width, height
      );
      const topR = global.RacingCamera.projectPoint(
        cam,
        seg.x + seg.rx * seg.width * 0.54 + seg.ux * archH,
        seg.y + seg.ry * seg.width * 0.54 + seg.uy * archH,
        seg.z + seg.rz * seg.width * 0.54 + seg.uz * archH,
        width, height
      );
      if (!topL || !topR) return;

      const postW = Math.max(3, near.pC.scale * 0.45);
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(near.pOuterL.x - postW, near.pOuterL.y);
      ctx.lineTo(near.pOuterL.x + postW, near.pOuterL.y);
      ctx.lineTo(topL.x + postW, topL.y);
      ctx.lineTo(topL.x - postW, topL.y);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(near.pOuterR.x - postW, near.pOuterR.y);
      ctx.lineTo(near.pOuterR.x + postW, near.pOuterR.y);
      ctx.lineTo(topR.x + postW, topR.y);
      ctx.lineTo(topR.x - postW, topR.y);
      ctx.closePath();
      ctx.fill();

      // Overhead banner board
      const barH = Math.max(8, topL.scale * 1.45);
      ctx.fillStyle = label === "FINISH" ? "#ef4444" : "#22c55e";
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y - barH);
      ctx.lineTo(topR.x, topR.y - barH);
      ctx.lineTo(topR.x, topR.y + barH * 0.25);
      ctx.lineTo(topL.x, topL.y + barH * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1, topL.scale * 0.14);
      ctx.stroke();

      const fontSize = Math.round(barH * 0.85);
      if (fontSize >= 7) {
        ctx.fillStyle = "#ffffff";
        ctx.font = `900 ${fontSize}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, (topL.x + topR.x) * 0.5, (topL.y + topR.y) * 0.5 - barH * 0.35);
      }
    }

    function drawTunnelArch(near, seg) {
      const h = 5.6;
      const tL = global.RacingCamera.projectPoint(
        cam,
        seg.x - seg.rx * seg.width * 0.54 + seg.ux * h,
        seg.y - seg.ry * seg.width * 0.54 + seg.uy * h,
        seg.z - seg.rz * seg.width * 0.54 + seg.uz * h,
        width, height
      );
      const tR = global.RacingCamera.projectPoint(
        cam,
        seg.x + seg.rx * seg.width * 0.54 + seg.ux * h,
        seg.y + seg.ry * seg.width * 0.54 + seg.uy * h,
        seg.z + seg.rz * seg.width * 0.54 + seg.uz * h,
        width, height
      );
      if (!tL || !tR) return;
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = Math.max(2, near.pC.scale * 0.55);
      ctx.beginPath();
      ctx.moveTo(near.pOuterL.x, near.pOuterL.y);
      ctx.lineTo(tL.x, tL.y);
      ctx.lineTo(tR.x, tR.y);
      ctx.lineTo(near.pOuterR.x, near.pOuterR.y);
      ctx.stroke();

      // Warm ceiling light strip
      if (seg.index % 6 === 0) {
        const lx = (tL.x + tR.x) * 0.5;
        const ly = (tL.y + tR.y) * 0.5;
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.ellipse(lx, ly, Math.max(3, tL.scale * 0.9), Math.max(1.5, tL.scale * 0.25), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawBridgePier(near) {
      const seg = near.seg;
      const drop = 18;
      const bL = global.RacingCamera.projectPoint(cam, seg.x - seg.rx * seg.width * 0.45, seg.y - drop, seg.z - seg.rz * seg.width * 0.45, width, height);
      const bR = global.RacingCamera.projectPoint(cam, seg.x + seg.rx * seg.width * 0.45, seg.y - drop, seg.z + seg.rz * seg.width * 0.45, width, height);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = Math.max(2, near.pC.scale * 0.65);
      if (bL) {
        ctx.beginPath();
        ctx.moveTo(near.pL.x, near.pL.y);
        ctx.lineTo(bL.x, bL.y);
        ctx.stroke();
      }
      if (bR) {
        ctx.beginPath();
        ctx.moveTo(near.pR.x, near.pR.y);
        ctx.lineTo(bR.x, bR.y);
        ctx.stroke();
      }
    }

    function drawBridgeRails(near, far, seg) {
      const rh = 1.2;
      const ntL = global.RacingCamera.projectPoint(cam, seg.x - seg.rx * seg.width * 0.52 + seg.ux * rh, seg.y - seg.ry * seg.width * 0.52 + seg.uy * rh, seg.z - seg.rz * seg.width * 0.52 + seg.uz * rh, width, height);
      const ntR = global.RacingCamera.projectPoint(cam, seg.x + seg.rx * seg.width * 0.52 + seg.ux * rh, seg.y + seg.ry * seg.width * 0.52 + seg.uy * rh, seg.z + seg.rz * seg.width * 0.52 + seg.uz * rh, width, height);
      const fseg = far.seg;
      const ftL = global.RacingCamera.projectPoint(cam, fseg.x - fseg.rx * fseg.width * 0.52 + fseg.ux * rh, fseg.y - fseg.ry * fseg.width * 0.52 + fseg.uy * rh, fseg.z - fseg.rz * fseg.width * 0.52 + fseg.uz * rh, width, height);
      const ftR = global.RacingCamera.projectPoint(cam, fseg.x + fseg.rx * fseg.width * 0.52 + fseg.ux * rh, fseg.y + fseg.ry * fseg.width * 0.52 + fseg.uy * rh, fseg.z + fseg.rz * fseg.width * 0.52 + fseg.uz * rh, width, height);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = Math.max(1.5, near.pC.scale * 0.2);
      if (ntL && ftL) {
        ctx.beginPath(); ctx.moveTo(ntL.x, ntL.y); ctx.lineTo(ftL.x, ftL.y); ctx.stroke();
      }
      if (ntR && ftR) {
        ctx.beginPath(); ctx.moveTo(ntR.x, ntR.y); ctx.lineTo(ftR.x, ftR.y); ctx.stroke();
      }
      if (seg.index % 3 === 0) {
        if (ntL) { ctx.beginPath(); ctx.moveTo(near.pL.x, near.pL.y); ctx.lineTo(ntL.x, ntL.y); ctx.stroke(); }
        if (ntR) { ctx.beginPath(); ctx.moveTo(near.pR.x, near.pR.y); ctx.lineTo(ntR.x, ntR.y); ctx.stroke(); }
      }
    }

    function drawLoopSupport(near, seg) {
      // Glowing side rail + steel truss marker to make 360° loops feel thrilling & grounded
      const h = 1.6;
      const lP = global.RacingCamera.projectPoint(cam, seg.x - seg.rx * seg.width * 0.56 + seg.ux * h, seg.y - seg.ry * seg.width * 0.56 + seg.uy * h, seg.z - seg.rz * seg.width * 0.56 + seg.uz * h, width, height);
      const rP = global.RacingCamera.projectPoint(cam, seg.x + seg.rx * seg.width * 0.56 + seg.ux * h, seg.y + seg.ry * seg.width * 0.56 + seg.uy * h, seg.z + seg.rz * seg.width * 0.56 + seg.uz * h, width, height);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = Math.max(1.5, near.pC.scale * 0.25);
      if (lP) { ctx.beginPath(); ctx.moveTo(near.pOuterL.x, near.pOuterL.y); ctx.lineTo(lP.x, lP.y); ctx.stroke(); }
      if (rP) { ctx.beginPath(); ctx.moveTo(near.pOuterR.x, near.pOuterR.y); ctx.lineTo(rP.x, rP.y); ctx.stroke(); }
    }

    function drawProp(seg, prop) {
      const wx = seg.x + seg.rx * (prop.side * prop.dist);
      const wy = seg.y + seg.ry * (prop.side * prop.dist);
      const wz = seg.z + seg.rz * (prop.side * prop.dist);
      const pt = global.RacingCamera.projectPoint(cam, wx, wy, wz, width, height);
      if (!pt || pt.x < -120 || pt.x > width + 120 || pt.scale < 1.2) return;

      const s = pt.scale * prop.scale;
      ctx.save();
      ctx.translate(pt.x, pt.y);

      switch (prop.type) {
        case "tree":
          ctx.fillStyle = "#78350f";
          ctx.fillRect(-0.35 * s, -2.5 * s, 0.7 * s, 2.5 * s);
          ctx.fillStyle = "#16a34a";
          ctx.beginPath();
          ctx.arc(0, -3.5 * s, 1.9 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(-0.5 * s, -3.9 * s, 1.2 * s, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "pine":
        case "snowpine":
          ctx.fillStyle = "#5c3317";
          ctx.fillRect(-0.28 * s, -1.6 * s, 0.56 * s, 1.6 * s);
          ctx.fillStyle = prop.type === "snowpine" ? "#334155" : "#14532d";
          ctx.beginPath();
          ctx.moveTo(0, -6.2 * s);
          ctx.lineTo(1.8 * s, -1.4 * s);
          ctx.lineTo(-1.8 * s, -1.4 * s);
          ctx.closePath();
          ctx.fill();
          if (prop.type === "snowpine") {
            ctx.fillStyle = "#f8fafc";
            ctx.beginPath();
            ctx.moveTo(0, -6.2 * s);
            ctx.lineTo(0.95 * s, -3.7 * s);
            ctx.lineTo(-0.95 * s, -3.7 * s);
            ctx.closePath();
            ctx.fill();
          }
          break;
        case "house":
          ctx.fillStyle = "#fef3c7";
          ctx.fillRect(-2.6 * s, -3.0 * s, 5.2 * s, 3.0 * s);
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.moveTo(-3.1 * s, -3.0 * s);
          ctx.lineTo(0, -5.0 * s);
          ctx.lineTo(3.1 * s, -3.0 * s);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(-1.7 * s, -2.0 * s, 1.0 * s, 0.9 * s);
          ctx.fillRect(0.7 * s, -2.0 * s, 1.0 * s, 0.9 * s);
          ctx.fillStyle = "#78350f";
          ctx.fillRect(-0.4 * s, -1.4 * s, 0.8 * s, 1.4 * s);
          break;
        case "cactus":
          ctx.fillStyle = "#15803d";
          ctx.fillRect(-0.35 * s, -3.6 * s, 0.7 * s, 3.6 * s);
          ctx.fillRect(-1.2 * s, -2.4 * s, 0.85 * s, 0.5 * s);
          ctx.fillRect(-1.2 * s, -3.2 * s, 0.45 * s, 1.0 * s);
          ctx.fillRect(0.35 * s, -2.0 * s, 0.85 * s, 0.5 * s);
          ctx.fillRect(0.75 * s, -2.9 * s, 0.45 * s, 1.1 * s);
          break;
        case "snowman":
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath(); ctx.arc(0, -0.8 * s, 0.85 * s, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -1.9 * s, 0.6 * s, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -2.75 * s, 0.4 * s, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f97316";
          ctx.fillRect(0, -2.8 * s, 0.5 * s, 0.14 * s);
          break;
        case "boulder":
        case "duneRock":
          ctx.fillStyle = prop.type === "duneRock" ? "#b45309" : "#64748b";
          ctx.beginPath();
          ctx.moveTo(-1.8 * s, 0);
          ctx.lineTo(-1.2 * s, -1.9 * s);
          ctx.lineTo(0.4 * s, -2.3 * s);
          ctx.lineTo(1.7 * s, -1.2 * s);
          ctx.lineTo(1.9 * s, 0);
          ctx.closePath();
          ctx.fill();
          break;
        case "lamp":
          ctx.fillStyle = "#334155";
          ctx.fillRect(-0.14 * s, -5.2 * s, 0.28 * s, 5.2 * s);
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(prop.side * -0.5 * s, -5.2 * s, 0.42 * s, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "sign":
          ctx.fillStyle = "#475569";
          ctx.fillRect(-0.12 * s, -3.1 * s, 0.24 * s, 3.1 * s);
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.moveTo(0, -4.1 * s);
          ctx.lineTo(1.1 * s, -3.0 * s);
          ctx.lineTo(0, -1.9 * s);
          ctx.lineTo(-1.1 * s, -3.0 * s);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = Math.max(1, s * 0.12);
          ctx.stroke();
          break;
        case "barrel":
          ctx.fillStyle = "#f97316";
          ctx.fillRect(-0.55 * s, -1.3 * s, 1.1 * s, 1.3 * s);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-0.55 * s, -0.85 * s, 1.1 * s, 0.25 * s);
          break;
        case "grandstand":
          ctx.fillStyle = "#334155";
          ctx.fillRect(-3.8 * s, -3.6 * s, 7.6 * s, 3.6 * s);
          ctx.fillStyle = "#e11d48";
          ctx.fillRect(-4.1 * s, -4.1 * s, 8.2 * s, 0.65 * s);
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(-3.2 * s, -2.5 * s, 6.4 * s, 0.4 * s);
          ctx.fillRect(-3.2 * s, -1.4 * s, 6.4 * s, 0.4 * s);
          break;
        case "crane":
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-0.35 * s, -8.5 * s, 0.7 * s, 8.5 * s);
          ctx.fillRect(-3.5 * s, -8.5 * s, 7.0 * s, 0.55 * s);
          break;
        case "bush":
        case "flower":
          ctx.fillStyle = "#15803d";
          ctx.beginPath(); ctx.arc(0, -0.7 * s, 0.95 * s, 0, Math.PI * 2); ctx.fill();
          if (prop.type === "flower") {
            ctx.fillStyle = "#fde047";
            ctx.beginPath(); ctx.arc(-0.3 * s, -0.9 * s, 0.2 * s, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fb7185";
            ctx.beginPath(); ctx.arc(0.35 * s, -0.6 * s, 0.2 * s, 0, Math.PI * 2); ctx.fill();
          }
          break;
        default:
          ctx.fillStyle = "#16a34a";
          ctx.beginPath(); ctx.arc(0, -2.0 * s, 1.3 * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function drawObstacle(o) {
      const seg = global.RoadSystem.sampleAt(road, o.s);
      const wx = seg.x + seg.rx * o.lat + seg.ux * o.knockY;
      const wy = seg.y + seg.ry * o.lat + seg.uy * o.knockY;
      const wz = seg.z + seg.rz * o.lat + seg.uz * o.knockY;
      const pt = global.RacingCamera.projectPoint(cam, wx, wy, wz, width, height);
      if (!pt || pt.scale < 1.5) return;
      const s = pt.scale;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      if (o.knocked) ctx.rotate(o.knockRot);

      switch (o.type) {
        case "cone":
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.moveTo(0, -1.05 * s);
          ctx.lineTo(0.42 * s, 0);
          ctx.lineTo(-0.42 * s, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-0.24 * s, -0.52 * s, 0.48 * s, 0.16 * s);
          break;
        case "pothole":
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.ellipse(0, -0.05 * s, 1.05 * s, 0.34 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = Math.max(1, s * 0.12);
          ctx.stroke();
          break;
        case "rock":
          ctx.fillStyle = "#64748b";
          ctx.beginPath();
          ctx.moveTo(-0.85 * s, 0);
          ctx.lineTo(-0.55 * s, -1.0 * s);
          ctx.lineTo(0.25 * s, -1.15 * s);
          ctx.lineTo(0.85 * s, -0.6 * s);
          ctx.lineTo(0.9 * s, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.moveTo(-0.45 * s, -0.85 * s);
          ctx.lineTo(0.22 * s, -1.02 * s);
          ctx.lineTo(0.1 * s, -0.45 * s);
          ctx.closePath();
          ctx.fill();
          break;
        case "barrier":
        case "construction":
          ctx.fillStyle = "#f97316";
          ctx.fillRect(-1.15 * s, -1.1 * s, 2.3 * s, 0.85 * s);
          ctx.fillStyle = "#ffffff";
          for (let i = -0.9; i < 0.9; i += 0.65) {
            ctx.fillRect(i * s, -1.1 * s, 0.28 * s, 0.85 * s);
          }
          ctx.fillStyle = "#334155";
          ctx.fillRect(-0.95 * s, -0.25 * s, 0.2 * s, 0.25 * s);
          ctx.fillRect(0.75 * s, -0.25 * s, 0.2 * s, 0.25 * s);
          break;
        case "tree":
          ctx.fillStyle = "#78350f";
          ctx.fillRect(-1.55 * s, -0.82 * s, 3.1 * s, 0.82 * s);
          ctx.fillStyle = "#92400e";
          ctx.beginPath();
          ctx.ellipse(-1.55 * s, -0.41 * s, 0.25 * s, 0.41 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#16a34a";
          ctx.beginPath(); ctx.arc(1.2 * s, -0.9 * s, 0.65 * s, 0, Math.PI * 2); ctx.fill();
          break;
      }
      ctx.restore();
    }

    function drawTrafficCar(t) {
      const seg = global.RoadSystem.sampleAt(road, t.s);
      const wx = seg.x + seg.rx * t.lat;
      const wy = seg.y + seg.ry * t.lat;
      const wz = seg.z + seg.rz * t.lat;
      const pt = global.RacingCamera.projectPoint(cam, wx, wy, wz, width, height);
      if (!pt || pt.scale < 1.8) return;
      const s = pt.scale;
      const w = t.widthM * s;
      const h = t.heightM * s;

      ctx.save();
      ctx.translate(pt.x, pt.y);

      // Shadow
      ctx.fillStyle = "rgba(15,23,42,0.38)";
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.56, Math.max(2, h * 0.12), 0, 0, Math.PI * 2);
      ctx.fill();

      // Tires
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-w * 0.48, -h * 0.26, w * 0.18, h * 0.26);
      ctx.fillRect(w * 0.30, -h * 0.26, w * 0.18, h * 0.26);

      // Body
      ctx.fillStyle = t.color;
      ctx.fillRect(-w * 0.48, -h * 0.72, w * 0.96, h * 0.54);

      // Roof / cabin
      ctx.fillStyle = t.kind === "truck" ? "#e2e8f0" : t.roof;
      ctx.fillRect(-w * 0.40, -h, w * 0.80, h * 0.34);

      // Rear glass
      if (t.kind !== "truck") {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-w * 0.34, -h * 0.94, w * 0.68, h * 0.22);
      }

      // Tail lights
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-w * 0.44, -h * 0.52, w * 0.18, Math.max(2, h * 0.12));
      ctx.fillRect(w * 0.26, -h * 0.52, w * 0.18, Math.max(2, h * 0.12));
      ctx.restore();
    }

    function drawWeather() {
      if (!level || level.weather === "clear") return;
      ctx.save();
      if (level.weather === "rain") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < weatherPool.length; i++) {
          const p = weatherPool[i];
          const x = p.x * width;
          const y = p.y * height;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 6, y + 18 * p.size * 0.5);
        }
        ctx.stroke();
      } else if (level.weather === "snow") {
        ctx.fillStyle = "rgba(241, 245, 249, 0.16)";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        for (let i = 0; i < weatherPool.length; i++) {
          const p = weatherPool[i];
          ctx.beginPath();
          ctx.arc(p.x * width, p.y * height, p.size * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (level.weather === "sandstorm" || level.weather === "dust") {
        ctx.fillStyle = level.weather === "sandstorm" ? "rgba(245, 158, 11, 0.18)" : "rgba(168, 162, 158, 0.14)";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = level.weather === "sandstorm" ? "rgba(254, 243, 199, 0.45)" : "rgba(231, 229, 228, 0.40)";
        for (let i = 0; i < weatherPool.length; i++) {
          const p = weatherPool[i];
          ctx.fillRect(p.x * width, p.y * height, p.size * 5, 1.5);
        }
      }
      ctx.restore();
    }

    function drawSpeedLines(alpha) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.42, alpha * 0.35)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = width * 0.5;
      const cy = height * 0.46;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + (elapsedTime * 11) % 0.5;
        const r1 = Math.min(width, height) * 0.36;
        const r2 = Math.max(width, height) * 0.65;
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawMinimap() {
      const size = Math.min(92, Math.max(60, Math.round(Math.min(width, height) * 0.19)));
      const pad = 12;
      const x0 = width - size - pad;
      let y0 = 64;
      const progEl = global.document && global.document.querySelector(".hud-progress-track");
      if (progEl) {
        const pr = progEl.getBoundingClientRect();
        if (pr && pr.bottom > 0) {
          y0 = Math.max(60, Math.round(pr.bottom + 8));
        }
      }
      const b = road.bounds;
      const spanX = Math.max(40, b.maxX - b.minX);
      const spanZ = Math.max(40, b.maxZ - b.minZ);
      const scale = (size - 16) / Math.max(spanX, spanZ);

      const mx = (wx) => x0 + size * 0.5 + (wx - (b.minX + b.maxX) * 0.5) * scale;
      const my = (wz) => y0 + size * 0.5 - (wz - (b.minZ + b.maxZ) * 0.5) * scale;

      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.58)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.5;
      global.VehicleRenderer.roundRect(ctx, x0, y0, size, size, 12);
      ctx.fill();
      ctx.stroke();

      // Track line
      ctx.strokeStyle = "rgba(226, 232, 240, 0.85)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      const step = Math.max(1, Math.floor(road.segments.length / 60));
      for (let i = 0; i < road.segments.length; i += step) {
        const sg = road.segments[i];
        if (i === 0) ctx.moveTo(mx(sg.x), my(sg.z));
        else ctx.lineTo(mx(sg.x), my(sg.z));
      }
      ctx.stroke();

      // Finish dot
      const fin = road.segments[road.finishIndex];
      if (fin) {
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(mx(fin.x), my(fin.z), 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Player dot
      const cur = global.RoadSystem.sampleAt(road, state.s);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(mx(cur.x), my(cur.z), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    function getDebugState() {
      const curSeg = road && state ? global.RoadSystem.sampleAt(road, state.s) : null;
      return {
        mode,
        levelId: level ? level.id : null,
        vehicleId: vehicle ? vehicle.id : null,
        s: state ? state.s : 0,
        lat: state ? state.lat : 0,
        speed: state ? state.speed : 0,
        kmh: state ? Math.round(Math.abs(state.speed) * 3.6) : 0,
        throttle: state ? state.throttle : 0,
        steerInput: state ? state.steerInput : 0,
        raceTimer,
        collisionCount,
        finishDistance: road ? road.finishDistance : 0,
        inLoop: curSeg ? curSeg.inLoop : false,
        controls: global.RacingControls ? global.RacingControls.getDebugState() : null
      };
    }

    return {
      resize,
      startDemo,
      startRace,
      pause,
      resume,
      restart,
      setOptions,
      startLoop,
      stopLoop,
      getDebugState
    };
  }

  global.RacingEngine = {
    createEngine
  };
})(window);
