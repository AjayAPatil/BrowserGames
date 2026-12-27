/* ============================================================================
   JCB Tractor Transport — Articulated Physics, JCB Arm & Signal Engine
   Zero dependencies · Off-axle single-hitch articulated bicycle model
   - Tractor & trolley remain physically joined through a single hitch joint
   - Realistic trailer swing, reverse articulation & jackknife limit
   - OBB / SAT collision detection against off-road buildings, walls & traffic
   - JCB excavator turret/boom/stick/bucket kinematics & soil transfer
   - Traffic light cycle controller & stop-line red-light violation detection
   ============================================================================ */
(function (root) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const DEFAULT_RIG = {
    wheelbase: 50,
    tractorLen: 72,
    tractorWidth: 36,
    tractorRearOverhang: 14,
    tractorFrontOverhang: 58,
    tractorBodyOffset: 22,
    hitchOffset: 18,

    drawbarLen: 66,
    trolleyLen: 80,
    trolleyWidth: 42,
    tongueLen: 20,
    trolleyCenterFromHitch: 60,

    maxSteer: 0.62,
    steerRate: 2.75,
    steerReturnRate: 3.4,
    maxSpeedFwd: 225,
    maxSpeedRev: 105,
    accelFwd: 168,
    accelRev: 112,
    brakeDecel: 320,
    rollingDrag: 88,

    warnHitchAngle: 52 * DEG,
    maxHitchAngle: 74 * DEG,
    pxPerMeter: 18
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function buildRigConfig(overrides) {
    const cfg = Object.assign({}, DEFAULT_RIG, overrides || {});
    cfg.tractorBodyOffset = (cfg.tractorFrontOverhang - cfg.tractorRearOverhang) / 2;
    cfg.trolleyCenterFromHitch = cfg.tongueLen + cfg.trolleyLen / 2;
    cfg.tractorRadius = Math.hypot(cfg.tractorLen / 2, cfg.tractorWidth / 2);
    cfg.trolleyRadius = Math.hypot(cfg.trolleyLen / 2, cfg.trolleyWidth / 2);
    return cfg;
  }

  function createRig(spawn, customCfg) {
    const cfg = buildRigConfig(customCfg);
    const tAngle = (spawn.angleDeg || 0) * DEG;
    const phi = clamp((spawn.hitchAngleDeg || 0) * DEG, -cfg.maxHitchAngle, cfg.maxHitchAngle);
    const trAngle = normalizeAngle(tAngle - phi);
    const rig = {
      cfg,
      tx: spawn.x,
      ty: spawn.y,
      tAngle,
      trAngle,
      speed: 0,
      steerAngle: 0,
      tAngularVel: 0,
      trAngularVel: 0,
      phi,
      hitchX: 0,
      hitchY: 0,
      tractorCX: 0,
      tractorCY: 0,
      trolleyCX: 0,
      trolleyCY: 0,
      trolleyAxleX: 0,
      trolleyAxleY: 0,
      wheelSpin: 0,
      trolleyWheelSpin: 0,
      suspBounce: 0,
      suspVel: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      offRoad: false,
      gear: "N",
      braking: false,
      accelerating: false,
      reversing: false,
      jackknifeWarn: false,
      jackknifeLocked: false,
      isColliding: false,
      throttleLoad: 0,
      fuel: 100,
      trolleyLoad: 0,        // 0..100 (%)
      tipAngle: 0,           // 0..1 hydraulic lift progress
      damage: 0,             // 0..100 cosmetic/score metric (never hard-locks player)
      distanceTraveled: 0,
      lastRouteIdx: 0,
      bumpCooldown: 0
    };
    syncRigGeometry(rig);
    return rig;
  }

  function syncRigGeometry(rig) {
    const cfg = rig.cfg;
    const ct = Math.cos(rig.tAngle);
    const st = Math.sin(rig.tAngle);
    const ctr = Math.cos(rig.trAngle);
    const str = Math.sin(rig.trAngle);

    rig.hitchX = rig.tx - cfg.hitchOffset * ct;
    rig.hitchY = rig.ty - cfg.hitchOffset * st;
    rig.tractorCX = rig.tx + cfg.tractorBodyOffset * ct;
    rig.tractorCY = rig.ty + cfg.tractorBodyOffset * st;
    rig.trolleyAxleX = rig.hitchX - cfg.drawbarLen * ctr;
    rig.trolleyAxleY = rig.hitchY - cfg.drawbarLen * str;
    rig.trolleyCX = rig.hitchX - cfg.trolleyCenterFromHitch * ctr;
    rig.trolleyCY = rig.hitchY - cfg.trolleyCenterFromHitch * str;
    rig.phi = normalizeAngle(rig.tAngle - rig.trAngle);
  }

  function getObb(cx, cy, hw, hh, angle) {
    return { x: cx, y: cy, hw, hh, angle };
  }

  function getObbCorners(obb) {
    const c = Math.cos(obb.angle);
    const s = Math.sin(obb.angle);
    const wx = c * obb.hw;
    const wy = s * obb.hw;
    const hx = -s * obb.hh;
    const hy = c * obb.hh;
    return [
      { x: obb.x + wx + hx, y: obb.y + wy + hy },
      { x: obb.x + wx - hx, y: obb.y + wy - hy },
      { x: obb.x - wx - hx, y: obb.y - wy - hy },
      { x: obb.x - wx + hx, y: obb.y - wy + hy }
    ];
  }

  function projectCorners(corners, ax, ay) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < 4; i++) {
      const p = corners[i].x * ax + corners[i].y * ay;
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return { min, max };
  }

  function collideObbObb(a, b) {
    const ca = getObbCorners(a);
    const cb = getObbCorners(b);
    const axes = [
      { x: Math.cos(a.angle), y: Math.sin(a.angle) },
      { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
      { x: Math.cos(b.angle), y: Math.sin(b.angle) },
      { x: -Math.sin(b.angle), y: Math.cos(b.angle) }
    ];
    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNy = 0;
    for (let i = 0; i < 4; i++) {
      const ax = axes[i].x;
      const ay = axes[i].y;
      const pa = projectCorners(ca, ax, ay);
      const pb = projectCorners(cb, ax, ay);
      const ov = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (ov <= 0) return null;
      if (ov < minOverlap) {
        minOverlap = ov;
        bestNx = ax;
        bestNy = ay;
      }
    }
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    if (dx * bestNx + dy * bestNy < 0) {
      bestNx = -bestNx;
      bestNy = -bestNy;
    }
    return { nx: bestNx, ny: bestNy, depth: minOverlap };
  }

  function collideObbCircle(obb, cx, cy, r) {
    const dx = cx - obb.x;
    const dy = cy - obb.y;
    const c = Math.cos(-obb.angle);
    const s = Math.sin(-obb.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const clx = clamp(lx, -obb.hw, obb.hw);
    const cly = clamp(ly, -obb.hh, obb.hh);
    const rx = lx - clx;
    const ry = ly - cly;
    const distSq = rx * rx + ry * ry;
    if (distSq >= r * r) return null;
    const dist = Math.sqrt(distSq);
    let lnx = 0, lny = 0, depth = 0;
    if (dist > 1e-4) {
      lnx = -rx / dist;
      lny = -ry / dist;
      depth = r - dist;
    } else {
      const px = obb.hw - Math.abs(lx);
      const py = obb.hh - Math.abs(ly);
      if (px < py) {
        lnx = lx >= 0 ? -1 : 1;
        depth = px + r;
      } else {
        lny = ly >= 0 ? -1 : 1;
        depth = py + r;
      }
    }
    const cw = Math.cos(obb.angle);
    const sw = Math.sin(obb.angle);
    return { nx: lnx * cw - lny * sw, ny: lnx * sw + lny * cw, depth };
  }

  function wallPush(obb, worldW, worldH, margin) {
    const cs = getObbCorners(obb);
    let px = 0, py = 0;
    for (let i = 0; i < 4; i++) {
      if (cs[i].x < margin) px = Math.max(px, margin - cs[i].x);
      if (cs[i].x > worldW - margin) px = Math.min(px, worldW - margin - cs[i].x);
      if (cs[i].y < margin) py = Math.max(py, margin - cs[i].y);
      if (cs[i].y > worldH - margin) py = Math.min(py, worldH - margin - cs[i].y);
    }
    return { px, py };
  }

  function stepRig(rig, controls, level, dt, dynamicObstacles) {
    const cfg = rig.cfg;
    const loadNorm = clamp((rig.trolleyLoad || 0) / 100, 0, 1);
    // Loaded trolley adds mass: slower acceleration, longer braking distance, slightly lower top speed & heavier steering feel
    const massRatio = 1 + loadNorm * 0.42;
    const loadFactor = 1 - loadNorm * 0.22;
    const speedNorm = Math.min(1, Math.abs(rig.speed) / cfg.maxSpeedFwd);
    const maxSteer = cfg.maxSteer * (1 - speedNorm * 0.34);

    // Off-road surface check (gentle drag when driving far off paved road, excluding dig/target yards)
    let offRoad = false;
    if (level.routePts && level.routePts.length > 1 && root.JCBLevels && root.JCBLevels.minDistToPolyline) {
      const roadDist = root.JCBLevels.minDistToPolyline(rig.tractorCX, rig.tractorCY, level.routePts);
      const inDigYard = level.digSite && Math.hypot(rig.tractorCX - level.digSite.x, rig.tractorCY - level.digSite.y) < level.digSite.radius + 45;
      const inTargetYard = level.targetSite && Math.hypot(rig.tractorCX - level.targetSite.x, rig.tractorCY - level.targetSite.y) < level.targetSite.radius + 75;
      if (!inDigYard && !inTargetYard && roadDist > (level.roadWidth || 200) * 0.56) {
        offRoad = true;
      }
    }
    rig.offRoad = offRoad;

    const hasAnalog = typeof controls.steer === "number" && Number.isFinite(controls.steer) && Math.abs(controls.steer) > 0.01;
    const rawSteer = hasAnalog
      ? clamp(controls.steer, -1, 1)
      : (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const targetSteer = rawSteer * maxSteer;
    const steerWeight = 1 - loadNorm * 0.14;
    const steerRate = Math.abs(rawSteer) > 0.01
      ? cfg.steerRate * steerWeight * (hasAnalog ? 2.6 : 1)
      : cfg.steerReturnRate * (0.9 + speedNorm * 0.45);

    if (rig.steerAngle < targetSteer) {
      rig.steerAngle = Math.min(targetSteer, rig.steerAngle + steerRate * dt);
    } else {
      rig.steerAngle = Math.max(targetSteer, rig.steerAngle - steerRate * dt);
    }

    let accelerating = false;
    let reversing = false;
    let braking = false;
    const prevSpeed = rig.speed;
    const surfaceMult = offRoad ? 0.80 : 1.0;
    const maxFwd = cfg.maxSpeedFwd * loadFactor * surfaceMult;
    const maxRev = cfg.maxSpeedRev * (1 - loadNorm * 0.16) * surfaceMult;
    const effBrake = cfg.brakeDecel / (1 + loadNorm * 0.28);

    if (controls.brake) {
      braking = true;
      if (Math.abs(rig.speed) <= effBrake * dt) rig.speed = 0;
      else rig.speed -= Math.sign(rig.speed) * effBrake * dt;
    } else if (controls.forward && !controls.reverse) {
      if (rig.speed < -2) {
        rig.speed += effBrake * 0.94 * dt;
        braking = true;
      } else {
        const taper = Math.max(0.30, 1 - 0.54 * speedNorm * speedNorm);
        rig.speed += (cfg.accelFwd / massRatio) * taper * surfaceMult * dt;
        accelerating = true;
      }
    } else if (controls.reverse && !controls.forward) {
      if (rig.speed > 2) {
        rig.speed = Math.max(0, rig.speed - effBrake * 0.96 * dt);
        braking = true;
      } else {
        const revNorm = Math.min(1, Math.abs(Math.min(0, rig.speed)) / maxRev);
        rig.speed -= (cfg.accelRev / (1 + loadNorm * 0.25)) * Math.max(0.4, 1 - 0.4 * revNorm) * surfaceMult * dt;
        reversing = true;
      }
    } else {
      const drag = (cfg.rollingDrag + (offRoad ? 42 : 0)) + 0.002 * rig.speed * rig.speed;
      const dragDecel = drag / (1 + loadNorm * 0.18);
      if (Math.abs(rig.speed) <= dragDecel * dt) rig.speed = 0;
      else rig.speed -= Math.sign(rig.speed) * dragDecel * dt;
    }

    rig.speed = clamp(rig.speed, -maxRev, maxFwd);
    rig.accelerating = accelerating;
    rig.braking = braking;
    rig.reversing = rig.speed < -2 || (reversing && rig.speed <= 0);
    rig.throttleLoad = clamp((accelerating ? 0.78 : reversing ? 0.65 : 0) + speedNorm * 0.4 + loadNorm * 0.18, 0, 1);

    // Body pitch (squat on accel, dive on brake) & roll during turns
    const longAccel = clamp((rig.speed - prevSpeed) / Math.max(dt, 0.001), -420, 420);
    const targetPitch = clamp(-longAccel / 420, -1, 1) * (1 + loadNorm * 0.35);
    const lateralForce = clamp((rig.speed * rig.tAngularVel) / 140, -1, 1);
    const targetRoll = lateralForce * (1 + loadNorm * 0.3);
    rig.bodyPitch += (targetPitch - rig.bodyPitch) * Math.min(1, dt * 8);
    rig.bodyRoll += (targetRoll - rig.bodyRoll) * Math.min(1, dt * 7);

    // Speed bump & off-road suspension bounce spring-damper
    if (rig.bumpCooldown > 0) rig.bumpCooldown -= dt;
    let hitBump = false;
    if (level.bumps && rig.bumpCooldown <= 0 && Math.abs(rig.speed) > 25) {
      for (let i = 0; i < level.bumps.length; i++) {
        const b = level.bumps[i];
        if (Math.hypot(rig.tractorCX - b.x, rig.tractorCY - b.y) < 55) {
          rig.suspVel += Math.min(18, Math.abs(rig.speed) * 0.11);
          rig.bumpCooldown = 0.65;
          hitBump = true;
          break;
        }
      }
    }
    if (offRoad && Math.abs(rig.speed) > 22) {
      rig.suspVel += (Math.sin(rig.distanceTraveled * 0.22) * 3.8) * dt * 14;
    }
    const springAcc = -rig.suspBounce * 85 - rig.suspVel * 9.5;
    rig.suspVel += springAcc * dt;
    rig.suspBounce = clamp(rig.suspBounce + rig.suspVel * dt, -3.5, 4.5);

    const prevGear = rig.gear;
    if (rig.speed > 4 || (accelerating && rig.speed >= 0)) rig.gear = rig.speed > 135 ? "3" : rig.speed > 65 ? "2" : "1";
    else if (rig.speed < -4 || reversing) rig.gear = "R";
    else rig.gear = "N";
    const gearChanged = prevGear !== rig.gear;

    // Gentle fuel consumption (auto-refills softly at digging site so player is never stranded)
    if (accelerating || reversing) {
      rig.fuel = Math.max(5, rig.fuel - dt * (0.12 + loadNorm * 0.05));
    }

    // Sub-stepped exact articulated single-hitch integration
    const travel = Math.abs(rig.speed) * dt;
    const steps = Math.max(1, Math.ceil(travel / 2.2));
    const subDt = dt / steps;
    let jackknifeLocked = false;
    let collision = null;

    for (let s = 0; s < steps; s++) {
      if (Math.abs(rig.speed) > 0.08) {
        const omega1 = (rig.speed / cfg.wheelbase) * Math.tan(rig.steerAngle);
        const phi = normalizeAngle(rig.tAngle - rig.trAngle);
        // Exact off-axle single-hitch kinematic equation
        let omega2 = (rig.speed * Math.sin(phi) - cfg.hitchOffset * omega1 * Math.cos(phi)) / cfg.drawbarLen;
        // Exact forward velocity of trailer axle for independent wheel spin
        const v2 = rig.speed * Math.cos(phi) + cfg.hitchOffset * omega1 * Math.sin(phi);

        const nextTAngle = normalizeAngle(rig.tAngle + omega1 * subDt);
        let nextTrAngle = normalizeAngle(rig.trAngle + omega2 * subDt);
        const nextPhi = normalizeAngle(nextTAngle - nextTrAngle);

        if (Math.abs(nextPhi) >= cfg.maxHitchAngle) {
          const sign = nextPhi > 0 ? 1 : -1;
          nextTrAngle = normalizeAngle(nextTAngle - sign * cfg.maxHitchAngle);
          if (Math.abs(nextPhi) > Math.abs(phi) && rig.speed < 0) {
            rig.speed *= Math.exp(-3.2 * subDt);
          }
          jackknifeLocked = true;
        }

        rig.tAngle = nextTAngle;
        rig.trAngle = nextTrAngle;
        rig.tAngularVel = omega1;
        rig.trAngularVel = omega2;

        const dx = Math.cos(rig.tAngle) * rig.speed * subDt;
        const dy = Math.sin(rig.tAngle) * rig.speed * subDt;
        rig.tx += dx;
        rig.ty += dy;
        rig.wheelSpin += rig.speed * subDt * 0.09;
        rig.trolleyWheelSpin += v2 * subDt * 0.09;
        rig.distanceTraveled += Math.hypot(dx, dy);
      }
      syncRigGeometry(rig);

      // Wall bounds
      const tObb = getObb(rig.tractorCX, rig.tractorCY, cfg.tractorLen / 2, cfg.tractorWidth / 2, rig.tAngle);
      const trObb = getObb(rig.trolleyCX, rig.trolleyCY, cfg.trolleyLen / 2, cfg.trolleyWidth / 2, rig.trAngle);
      const tw = wallPush(tObb, level.worldW, level.worldH, level.wallMargin || 40);
      if (tw.px !== 0 || tw.py !== 0) {
        rig.tx += tw.px;
        rig.ty += tw.py;
        rig.speed *= 0.5;
        syncRigGeometry(rig);
        if (!collision) collision = { kind: "wall", impactSpeed: Math.abs(rig.speed) };
      }
      const trw = wallPush(trObb, level.worldW, level.worldH, level.wallMargin || 40);
      if (trw.px !== 0 || trw.py !== 0) {
        rig.tx += trw.px;
        rig.ty += trw.py;
        rig.speed *= 0.5;
        syncRigGeometry(rig);
        if (!collision) collision = { kind: "wall", impactSpeed: Math.abs(rig.speed) };
      }

      // Static off-road obstacles (broad-phase circle check before SAT)
      const obstacles = level.obstacles || [];
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const dx = rig.tractorCX - ob.x;
        const dy = rig.tractorCY - ob.y;
        const sumR = cfg.tractorRadius + (ob.r || Math.hypot(ob.w / 2, ob.h / 2)) + 16;
        if (dx * dx + dy * dy <= sumR * sumR) {
          const hit = ob.circle
            ? collideObbCircle(tObb, ob.x, ob.y, ob.r)
            : collideObbObb(tObb, getObb(ob.x, ob.y, ob.w / 2, ob.h / 2, ob.angle || 0));
          if (hit) {
            rig.tx += hit.nx * hit.depth;
            rig.ty += hit.ny * hit.depth;
            if (!collision) collision = { kind: "obstacle", body: "tractor", impactSpeed: Math.abs(rig.speed) };
            rig.speed *= 0.45;
            syncRigGeometry(rig);
          }
        }
        const dx2 = rig.trolleyCX - ob.x;
        const dy2 = rig.trolleyCY - ob.y;
        const sumR2 = cfg.trolleyRadius + (ob.r || Math.hypot(ob.w / 2, ob.h / 2)) + 16;
        if (dx2 * dx2 + dy2 * dy2 <= sumR2 * sumR2) {
          const hit2 = ob.circle
            ? collideObbCircle(trObb, ob.x, ob.y, ob.r)
            : collideObbObb(trObb, getObb(ob.x, ob.y, ob.w / 2, ob.h / 2, ob.angle || 0));
          if (hit2) {
            rig.tx += hit2.nx * hit2.depth * 0.7;
            rig.ty += hit2.ny * hit2.depth * 0.7;
            if (!collision) collision = { kind: "obstacle", body: "trolley", impactSpeed: Math.abs(rig.speed) };
            rig.speed *= 0.5;
            syncRigGeometry(rig);
          }
        }
      }
    }

    // Dynamic traffic/NPC collisions (checked once per step for performance)
    if (dynamicObstacles && dynamicObstacles.length) {
      const tObb = getObb(rig.tractorCX, rig.tractorCY, cfg.tractorLen / 2 - 2, cfg.tractorWidth / 2 - 2, rig.tAngle);
      const trObb = getObb(rig.trolleyCX, rig.trolleyCY, cfg.trolleyLen / 2 - 2, cfg.trolleyWidth / 2 - 2, rig.trAngle);
      for (let i = 0; i < dynamicObstacles.length; i++) {
        const v = dynamicObstacles[i];
        const vr = Math.hypot(v.len / 2, v.width / 2);
        const dtx = rig.tractorCX - v.x;
        const dty = rig.tractorCY - v.y;
        let hit = null;
        let body = "tractor";
        if (dtx * dtx + dty * dty < (cfg.tractorRadius + vr) * (cfg.tractorRadius + vr)) {
          hit = collideObbObb(tObb, getObb(v.x, v.y, v.len / 2, v.width / 2, v.angle));
        }
        if (!hit) {
          const drx = rig.trolleyCX - v.x;
          const dry = rig.trolleyCY - v.y;
          if (drx * drx + dry * dry < (cfg.trolleyRadius + vr) * (cfg.trolleyRadius + vr)) {
            hit = collideObbObb(trObb, getObb(v.x, v.y, v.len / 2, v.width / 2, v.angle));
            body = "trolley";
          }
        }
        if (hit) {
          rig.tx += hit.nx * Math.min(8, hit.depth * 0.65);
          rig.ty += hit.ny * Math.min(8, hit.depth * 0.65);
          rig.speed *= 0.4;
          syncRigGeometry(rig);
          if (!collision) {
            collision = { kind: v.kind || "vehicle", body, impactSpeed: Math.abs(rig.speed) + Math.abs(v.speed || 0), x: v.x, y: v.y };
          }
          if (v.onPlayerBump) v.onPlayerBump();
          break;
        }
      }
    }

    rig.jackknifeLocked = jackknifeLocked;
    rig.jackknifeWarn = Math.abs(rig.phi) >= cfg.warnHitchAngle;
    rig.isColliding = Boolean(collision);
    if (collision && collision.body === "trolley") {
      rig.damage = Math.min(100, rig.damage + 4);
    }

    return { gearChanged, collision, jackknifeLocked, hitBump, offRoad };
  }

  /* ======================= JCB EXCAVATOR KINEMATICS ======================= */
  function createJcb(digSite, rig) {
    // Orient base between soil piles (West/North-West) and trolley (South)
    return {
      x: digSite.jcbX,
      y: digSite.jcbY,
      homeX: digSite.jcbX,
      homeY: digSite.jcbY,
      digPosIdx: 0,
      baseAngle: 0,
      turretAngle: Math.PI * 0.92, // starts aimed toward soil piles
      boomExtend: 0.62,            // 0.30..1.05 (boom reach)
      boomRaise: 0.48,             // 0.0 (lowered into soil) .. 1.0 (lifted high)
      stickExtend: 0.58,           // 0.25..1.05 (independent stick joint)
      bucketCurl: 0.25,            // 0 = open, 1 = curled/holding soil
      bucketSoil: 0,               // 0..1 fraction of scoop held
      isDigging: false,
      isDumping: false,
      animTimer: 0,
      autoCycle: false,
      autoPhase: 0,
      activePileIdx: 0,
      bucketX: 0,
      bucketY: 0,
      elbowX: 0,
      elbowY: 0,
      targetTrolleyX: rig.trolleyCX,
      targetTrolleyY: rig.trolleyCY
    };
  }

  function updateJcbGeometry(jcb) {
    const boomLen = 28 + jcb.boomExtend * 42;
    const stickLen = 22 + jcb.stickExtend * 40;
    const totalReach = boomLen + stickLen;
    jcb.elbowX = jcb.x + Math.cos(jcb.turretAngle) * boomLen;
    jcb.elbowY = jcb.y + Math.sin(jcb.turretAngle) * boomLen;
    jcb.bucketX = jcb.x + Math.cos(jcb.turretAngle) * totalReach;
    jcb.bucketY = jcb.y + Math.sin(jcb.turretAngle) * totalReach;
    jcb.reach = totalReach;
    jcb.boomLen = boomLen;
    jcb.stickLen = stickLen;
  }

  function pickBestPile(digSite) {
    let bestIdx = 0;
    let bestAmt = -1;
    const piles = digSite.piles || [];
    for (let i = 0; i < piles.length; i++) {
      if (piles[i].amount > bestAmt) {
        bestAmt = piles[i].amount;
        bestIdx = i;
      }
    }
    return { pile: piles[bestIdx] || null, idx: bestIdx };
  }

  function depletePile(pile, digSite, amt) {
    if (!pile) return;
    const actual = Math.min(amt, Math.max(0, pile.amount - 0.14));
    pile.amount = Math.max(0.14, pile.amount - actual);
    pile.depth = Math.min(1, (pile.depth || 0) + actual * 1.15);
    if (digSite) {
      digSite.removedSoil = (digSite.removedSoil || 0) + actual;
    }
  }

  function stepJcb(jcb, input, rig, digSite, dt, callbacks) {
    const cb = callbacks || {};
    jcb.targetTrolleyX = rig.trolleyCX;
    jcb.targetTrolleyY = rig.trolleyCY;

    const swingSpeed = 1.95;
    const boomSpeed = 0.85;
    const stickSpeed = 0.95;
    const bucketSpeed = 1.65;
    let overPile = null;
    let overTrolley = false;

    // Optional digging position switch (multiple digging positions around excavation pit)
    if (input.cyclePos && digSite.digPositions && digSite.digPositions.length > 1) {
      jcb.digPosIdx = (jcb.digPosIdx + 1) % digSite.digPositions.length;
    }
    if (digSite.digPositions && digSite.digPositions[jcb.digPosIdx]) {
      const targetPos = digSite.digPositions[jcb.digPosIdx];
      jcb.x += (targetPos.x - jcb.x) * Math.min(1, dt * 4.5);
      jcb.y += (targetPos.y - jcb.y) * Math.min(1, dt * 4.5);
    }

    // Auto scoop-and-load helper cycle (triggered by E or Smart Load button)
    if (jcb.autoCycle) {
      if (rig.trolleyLoad >= 100) {
        jcb.autoCycle = false;
      } else {
        const picked = pickBestPile(digSite);
        if (jcb.autoPhase === 0) jcb.activePileIdx = picked.idx;
        const pile = (digSite.piles && digSite.piles[jcb.activePileIdx]) || picked.pile || { x: jcb.x - 105, y: jcb.y - 16 };
        if (jcb.autoPhase === 0) {
          // Swing & extend boom+stick to fullest soil pile
          const goalAngle = Math.atan2(pile.y - jcb.y, pile.x - jcb.x);
          const dist = Math.hypot(pile.x - jcb.x, pile.y - jcb.y);
          const targetReachFrac = clamp((dist - 50) / 82, 0.30, 1.02);
          const diff = normalizeAngle(goalAngle - jcb.turretAngle);
          jcb.turretAngle = normalizeAngle(jcb.turretAngle + clamp(diff, -swingSpeed * 1.35 * dt, swingSpeed * 1.35 * dt));
          jcb.boomExtend = clamp(jcb.boomExtend + (targetReachFrac - jcb.boomExtend) * dt * 4.2, 0.30, 1.05);
          jcb.stickExtend = clamp(jcb.stickExtend + (targetReachFrac - jcb.stickExtend) * dt * 4.2, 0.25, 1.05);
          jcb.boomRaise = clamp(jcb.boomRaise + (0.12 - jcb.boomRaise) * dt * 4.0, 0, 1); // lower boom into soil
          jcb.bucketCurl = clamp(jcb.bucketCurl - dt * 2.5, 0, 1);
          if (Math.abs(diff) < 0.14 && Math.abs(jcb.boomExtend - targetReachFrac) < 0.12) {
            jcb.autoPhase = 1;
            jcb.animTimer = 0.48;
            jcb.isDigging = true;
            if (cb.onDig) cb.onDig(jcb.bucketX, jcb.bucketY);
          }
        } else if (jcb.autoPhase === 1) {
          // Dig soil & curl bucket visibly
          jcb.animTimer -= dt;
          jcb.boomRaise = clamp(jcb.boomRaise - dt * 1.4, 0, 1);
          jcb.bucketCurl = clamp(jcb.bucketCurl + dt * 2.4, 0, 1);
          jcb.bucketSoil = clamp(jcb.bucketSoil + dt * 2.25, 0, 1);
          depletePile(pile, digSite, dt * 0.50);
          if (jcb.animTimer <= 0) {
            jcb.isDigging = false;
            jcb.bucketSoil = 1;
            jcb.autoPhase = 2;
          }
        } else if (jcb.autoPhase === 2) {
          // Lift boom & swing toward trolley
          const goalAngle = Math.atan2(rig.trolleyCY - jcb.y, rig.trolleyCX - jcb.x);
          const diff = normalizeAngle(goalAngle - jcb.turretAngle);
          const dist = Math.hypot(rig.trolleyCX - jcb.x, rig.trolleyCY - jcb.y);
          const goalExt = clamp((dist - 50) / 82, 0.30, 1.02);
          jcb.turretAngle = normalizeAngle(jcb.turretAngle + clamp(diff, -swingSpeed * 1.35 * dt, swingSpeed * 1.35 * dt));
          jcb.boomExtend = clamp(jcb.boomExtend + (goalExt - jcb.boomExtend) * dt * 4.2, 0.30, 1.05);
          jcb.stickExtend = clamp(jcb.stickExtend + (goalExt - jcb.stickExtend) * dt * 4.2, 0.25, 1.05);
          jcb.boomRaise = clamp(jcb.boomRaise + (0.85 - jcb.boomRaise) * dt * 4.5, 0, 1);
          if (Math.abs(diff) < 0.14 && Math.abs(jcb.boomExtend - goalExt) < 0.12) {
            jcb.autoPhase = 3;
            jcb.animTimer = 0.56;
            jcb.isDumping = true;
            if (cb.onDumpStart) cb.onDumpStart(jcb.bucketX, jcb.bucketY);
          }
        } else if (jcb.autoPhase === 3) {
          // Release soil into trolley (capped strictly at 100%)
          jcb.animTimer -= dt;
          jcb.bucketCurl = clamp(jcb.bucketCurl - dt * 2.3, 0, 1);
          const dumpRate = dt * 1.9;
          if (jcb.bucketSoil > 0 && rig.trolleyLoad < 100) {
            const transfer = Math.min(jcb.bucketSoil, dumpRate);
            jcb.bucketSoil = Math.max(0, jcb.bucketSoil - transfer);
            rig.trolleyLoad = Math.min(100, rig.trolleyLoad + transfer * 34.5);
            if (cb.onSoilFall) cb.onSoilFall(jcb.bucketX, jcb.bucketY, rig.trolleyCX, rig.trolleyCY);
          }
          if (jcb.animTimer <= 0 || jcb.bucketSoil <= 0.01 || rig.trolleyLoad >= 100) {
            jcb.bucketSoil = 0;
            jcb.isDumping = false;
            jcb.autoCycle = false;
            jcb.autoPhase = 0;
            if (rig.trolleyLoad >= 99.2) {
              rig.trolleyLoad = 100;
              if (cb.onTrolleyFull) cb.onTrolleyFull();
            }
          }
        }
      }
    } else {
      // Independent manual controls: turret swing, boom reach/height, stick extend, bucket rotation, dig, dump
      if (input.swingLeft) jcb.turretAngle = normalizeAngle(jcb.turretAngle - swingSpeed * dt);
      if (input.swingRight) jcb.turretAngle = normalizeAngle(jcb.turretAngle + swingSpeed * dt);
      if (input.extendOut) jcb.boomExtend = clamp(jcb.boomExtend + boomSpeed * dt, 0.30, 1.05);
      if (input.extendIn) jcb.boomExtend = clamp(jcb.boomExtend - boomSpeed * dt, 0.30, 1.05);
      if (input.stickOut) jcb.stickExtend = clamp(jcb.stickExtend + stickSpeed * dt, 0.25, 1.05);
      if (input.stickIn) jcb.stickExtend = clamp(jcb.stickExtend - stickSpeed * dt, 0.25, 1.05);
      if (input.boomDown) jcb.boomRaise = clamp(jcb.boomRaise - boomSpeed * 1.1 * dt, 0, 1);
      if (input.boomUp) jcb.boomRaise = clamp(jcb.boomRaise + boomSpeed * 1.1 * dt, 0, 1);
      if (input.bucketCurl) jcb.bucketCurl = clamp(jcb.bucketCurl + bucketSpeed * dt, 0, 1);
      if (input.bucketOpen) jcb.bucketCurl = clamp(jcb.bucketCurl - bucketSpeed * dt, 0, 1);

      updateJcbGeometry(jcb);
      for (const p of digSite.piles) {
        if (Math.hypot(jcb.bucketX - p.x, jcb.bucketY - p.y) <= p.r + 48) {
          overPile = p;
          break;
        }
      }
      overTrolley = Math.hypot(jcb.bucketX - rig.trolleyCX, jcb.bucketY - rig.trolleyCY) <= 84;

      // Dig soil by lowering/curling bucket over any soil pile
      if (input.dig && jcb.bucketSoil < 1) {
        jcb.isDigging = true;
        jcb.isDumping = false;
        jcb.boomRaise = clamp(jcb.boomRaise - dt * 1.6, 0, 1);
        jcb.bucketCurl = clamp(jcb.bucketCurl + dt * 2.5, 0, 1);
        if (overPile) {
          const prev = jcb.bucketSoil;
          jcb.bucketSoil = clamp(jcb.bucketSoil + dt * 2.15, 0, 1);
          depletePile(overPile, digSite, dt * 0.45);
          if (prev < 0.1 && cb.onDig) cb.onDig(jcb.bucketX, jcb.bucketY);
        }
      } else {
        jcb.isDigging = false;
      }

      // Release soil into trolley (prevent loading when bucket is empty or trolley full)
      const wantsDump = input.dump || (input.bucketOpen && jcb.bucketCurl < 0.28);
      if (wantsDump && jcb.bucketSoil > 0.01) {
        jcb.isDumping = true;
        jcb.bucketCurl = clamp(jcb.bucketCurl - dt * 2.6, 0, 1);
        if (overTrolley && rig.trolleyLoad < 100) {
          const drop = Math.min(jcb.bucketSoil, dt * 1.9);
          jcb.bucketSoil = Math.max(0, jcb.bucketSoil - drop);
          rig.trolleyLoad = Math.min(100, rig.trolleyLoad + drop * 34.5);
          if (cb.onSoilFall) cb.onSoilFall(jcb.bucketX, jcb.bucketY, rig.trolleyCX, rig.trolleyCY);
          if (rig.trolleyLoad >= 99.2) {
            rig.trolleyLoad = 100;
            jcb.bucketSoil = 0;
            if (cb.onTrolleyFull) cb.onTrolleyFull();
          }
        } else if (overTrolley && rig.trolleyLoad >= 100) {
          if (cb.onTrolleyOverload) cb.onTrolleyOverload();
        } else if (cb.onSoilFall) {
          const drop = Math.min(jcb.bucketSoil, dt * 1.3);
          jcb.bucketSoil = Math.max(0, jcb.bucketSoil - drop);
          cb.onSoilFall(jcb.bucketX, jcb.bucketY, jcb.bucketX, jcb.bucketY + 18);
        }
      } else {
        jcb.isDumping = false;
      }
    }

    updateJcbGeometry(jcb);
    if (!overPile) {
      for (const p of digSite.piles) {
        if (Math.hypot(jcb.bucketX - p.x, jcb.bucketY - p.y) <= p.r + 48) {
          overPile = p;
          break;
        }
      }
    }
    overTrolley = Math.hypot(jcb.bucketX - rig.trolleyCX, jcb.bucketY - rig.trolleyCY) <= 84;
    return { overPile: Boolean(overPile), overTrolley };
  }

  /* ======================= TRAFFIC LIGHT CONTROLLER ======================= */
  function createSignalStates(intersections, randomize) {
    return intersections.map((ix) => {
      const phase = randomize ? Math.random() * ix.cycle : ix.initialPhase;
      return {
        ix,
        timer: phase,
        mainState: "green",
        crossState: "red",
        remaining: 5,
        violatedThisCycle: false,
        lastSide: 0,
        passedGreenThisCycle: false
      };
    });
  }

  function stepSignals(signals, dt, onPhaseChange) {
    for (let i = 0; i < signals.length; i++) {
      const s = signals[i];
      const ix = s.ix;
      const prev = s.mainState;
      s.timer = (s.timer + dt) % ix.cycle;
      if (s.timer < ix.greenSec) {
        s.mainState = "green";
        s.crossState = "red";
        s.remaining = Math.ceil(ix.greenSec - s.timer);
      } else if (s.timer < ix.greenSec + ix.yellowSec) {
        s.mainState = "yellow";
        s.crossState = "red";
        s.remaining = Math.ceil(ix.greenSec + ix.yellowSec - s.timer);
      } else {
        s.mainState = "red";
        const redElapsed = s.timer - (ix.greenSec + ix.yellowSec);
        s.crossState = redElapsed < ix.redSec - 1.8 ? "green" : "yellow";
        s.remaining = Math.ceil(ix.cycle - s.timer);
      }
      if (prev !== s.mainState) {
        s.violatedThisCycle = false;
        s.passedGreenThisCycle = false;
        if (onPhaseChange) onPhaseChange(s, s.mainState);
      }
    }
  }

  function checkSignalViolations(signals, rig) {
    const events = [];
    for (let i = 0; i < signals.length; i++) {
      const s = signals[i];
      const ix = s.ix;
      const dx = rig.tractorCX - ix.x;
      const dy = rig.tractorCY - ix.y;
      const along = dx * ix.mainDirX + dy * ix.mainDirY;
      const perp = Math.abs(-dx * ix.mainDirY + dy * ix.mainDirX);

      // Ignore if player is far laterally from the intersection corridor
      if (perp > 125) {
        s.lastSide = 0;
        continue;
      }

      const movingFwd = Math.cos(rig.tAngle - Math.atan2(ix.mainDirY, ix.mainDirX)) * rig.speed;
      const approachBound = ix.stopOffset + 12;

      // Track entering the intersection box
      const insideBox = Math.abs(along) < ix.crossWidth * 0.45 && Math.abs(rig.speed) > 12;
      if (insideBox && !s.violatedThisCycle && !s.passedGreenThisCycle) {
        if (s.mainState === "red") {
          s.violatedThisCycle = true;
          events.push({ type: "red_violation", signal: s });
        } else if (s.mainState === "green" && Math.abs(movingFwd) > 12) {
          s.passedGreenThisCycle = true;
          events.push({ type: "green_obey", signal: s });
        }
      }

      // Track good stop at red light
      const stoppedAtLine = s.mainState === "red" && Math.abs(along) > ix.crossWidth * 0.4 && Math.abs(along) < approachBound + 65 && Math.abs(rig.speed) < 8;
      if (stoppedAtLine && !s.violatedThisCycle && !s.stoppedAwarded) {
        s.stoppedAwarded = true;
        events.push({ type: "red_stop", signal: s });
      }
      if (s.mainState === "green") {
        s.stoppedAwarded = false;
      }
    }
    return events;
  }

  function isRigInZone(rig, zoneRect) {
    const dx = rig.trolleyCX - zoneRect.x;
    const dy = rig.trolleyCY - zoneRect.y;
    return Math.abs(dx) <= zoneRect.w * 0.56 && Math.abs(dy) <= zoneRect.h * 0.62;
  }

  function getZoneAlignment(rig, zoneRect) {
    const trDx = Math.abs(rig.trolleyCX - zoneRect.x);
    const trDy = Math.abs(rig.trolleyCY - zoneRect.y);
    const tDx = Math.abs(rig.tractorCX - zoneRect.x);
    const tDy = Math.abs(rig.tractorCY - zoneRect.y);
    const trolleyPosOk = trDx <= zoneRect.w * 0.56 && trDy <= zoneRect.h * 0.62;
    const tractorPosOk = tDx <= zoneRect.w * 0.72 && tDy <= zoneRect.h * 0.66;
    const posOk = trolleyPosOk && tractorPosOk;
    const tAngleDiff = Math.min(Math.abs(normalizeAngle(rig.tAngle)), Math.abs(normalizeAngle(rig.tAngle - Math.PI)));
    const trAngleDiff = Math.min(Math.abs(normalizeAngle(rig.trAngle)), Math.abs(normalizeAngle(rig.trAngle - Math.PI)));
    const angleOk = trAngleDiff < 36 * DEG && tAngleDiff < 42 * DEG;
    const speedOk = Math.abs(rig.speed) < 22;
    const isReversePark = Math.abs(normalizeAngle(rig.tAngle - Math.PI)) < 65 * DEG;
    const dist = Math.hypot(rig.trolleyCX - zoneRect.x, rig.trolleyCY - zoneRect.y);
    return {
      inZone: posOk && angleOk,
      nearZone: dist < Math.max(zoneRect.w, zoneRect.h) * 1.15,
      posOk,
      trolleyPosOk,
      tractorPosOk,
      angleOk,
      speedOk,
      isReversePark,
      dist,
      lateralOffset: rig.trolleyCY - zoneRect.y,
      longOffset: rig.trolleyCX - zoneRect.x,
      tractorAlignPct: Math.round(clamp(100 - (tAngleDiff / (Math.PI / 2)) * 100, 0, 100)),
      trolleyAlignPct: Math.round(clamp(100 - (trAngleDiff / (Math.PI / 2)) * 100, 0, 100))
    };
  }

  function projectOntoRoute(x, y, pts, cumLen) {
    let bestD2 = Infinity;
    let bestDist = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l2 = dx * dx + dy * dy;
      const t = l2 > 1e-6 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1) : 0;
      const qx = a.x + dx * t;
      const qy = a.y + dy * t;
      const d2 = (x - qx) * (x - qx) + (y - qy) * (y - qy);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestDist = cumLen[i - 1] + Math.sqrt(l2) * t;
      }
    }
    return { distAlong: bestDist, offRouteDist: Math.sqrt(bestD2) };
  }

  root.JCBPhysics = {
    DEG,
    RAD,
    DEFAULT_RIG,
    clamp,
    normalizeAngle,
    createRig,
    syncRigGeometry,
    getObb,
    collideObbObb,
    stepRig,
    createJcb,
    updateJcbGeometry,
    stepJcb,
    createSignalStates,
    stepSignals,
    checkSignalViolations,
    isRigInZone,
    getZoneAlignment,
    projectOntoRoute
  };
})(window);
