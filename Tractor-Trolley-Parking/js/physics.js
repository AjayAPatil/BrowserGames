/* ============================================================================
   Tractor Trolley Parking — Articulated Vehicle Physics & SAT Collision Engine
   Zero dependencies · Exact off-axle single-hitch articulated bicycle model
   Supports per-level trolley lengths, fixed-timestep determinism, broad-phase
   SAT collision, exact hitch-preserving trolley pushback, jackknife failure
   & recovery, and strict full-rig parking validation.
   ============================================================================ */
(function (root) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const DEFAULT_RIG = {
    wheelbase: 52,
    tractorLen: 74,
    tractorWidth: 38,
    tractorRearOverhang: 14,
    tractorFrontOverhang: 60,
    tractorBodyOffset: 23,
    hitchOffset: 19,

    drawbarLen: 68,
    trolleyLen: 82,
    trolleyWidth: 42,
    tongueLen: 22,
    trolleyCenterFromHitch: 63,

    maxSteer: 0.64,
    steerRate: 2.8,
    steerReturnRate: 3.4,
    maxSpeedFwd: 182,
    maxSpeedRev: 96,
    accelFwd: 148,
    accelRev: 108,
    brakeDecel: 285,
    rollingDrag: 82,

    warnHitchAngle: 54 * DEG,
    criticalHitchAngle: 68 * DEG,
    maxHitchAngle: 76 * DEG,
    jackknifeFailSec: 1.65,

    pxPerMeter: 18
  };

  function buildRigConfig(overrides) {
    const cfg = Object.assign({}, DEFAULT_RIG, overrides || {});
    cfg.tractorBodyOffset = (cfg.tractorFrontOverhang - cfg.tractorRearOverhang) / 2;
    cfg.trolleyCenterFromHitch = cfg.tongueLen + cfg.trolleyLen / 2;
    cfg.tractorRadius = Math.hypot(cfg.tractorLen / 2, cfg.tractorWidth / 2);
    cfg.trolleyRadius = Math.hypot(cfg.trolleyLen / 2, cfg.trolleyWidth / 2);
    cfg.totalLen = cfg.tractorFrontOverhang + cfg.hitchOffset + cfg.tongueLen + cfg.trolleyLen;
    cfg.rigCenterOffset = cfg.tractorFrontOverhang - cfg.totalLen / 2;
    return cfg;
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function createRig(spawn, customCfg) {
    const cfg = buildRigConfig(customCfg);
    const tAngle = (spawn.angleDeg || 0) * DEG;
    const initPhi = clamp((spawn.hitchAngleDeg || 0) * DEG, -cfg.maxHitchAngle, cfg.maxHitchAngle);
    const trAngle = normalizeAngle(tAngle - initPhi);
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
      phi: initPhi,
      hitchX: 0,
      hitchY: 0,
      tractorCX: 0,
      tractorCY: 0,
      trolleyCX: 0,
      trolleyCY: 0,
      trolleyAxleX: 0,
      trolleyAxleY: 0,
      braking: false,
      reversing: false,
      accelerating: false,
      jackknifeWarn: false,
      jackknifeCritical: false,
      jackknifeLocked: false,
      jackknifePressure: 0,
      jackknifeFailed: false,
      _prevLocked: false,
      throttleLoad: 0,
      lastCollisionBody: null,
      isColliding: false,
      totalDistance: 0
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

  function getObb(cx, cy, halfL, halfW, angle) {
    return { x: cx, y: cy, hw: halfL, hh: halfW, angle };
  }

  function getTractorObb(rig) {
    return getObb(rig.tractorCX, rig.tractorCY, rig.cfg.tractorLen / 2, rig.cfg.tractorWidth / 2, rig.tAngle);
  }

  function getTrolleyObb(rig) {
    return getObb(rig.trolleyCX, rig.trolleyCY, rig.cfg.trolleyLen / 2, rig.cfg.trolleyWidth / 2, rig.trAngle);
  }

  function getObbCorners(cx, cy, hw, hh, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const wx = c * hw;
    const wy = s * hw;
    const hx = -s * hh;
    const hy = c * hh;
    return [
      { x: cx + wx + hx, y: cy + wy + hy },
      { x: cx + wx - hx, y: cy + wy - hy },
      { x: cx - wx - hx, y: cy - wy - hy },
      { x: cx - wx + hx, y: cy - wy + hy }
    ];
  }

  function getObbAxes(obb) {
    const c = Math.cos(obb.angle);
    const s = Math.sin(obb.angle);
    return [
      { x: c, y: s },
      { x: -s, y: c }
    ];
  }

  function projectCorners(corners, axis) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i].x * axis.x + corners[i].y * axis.y;
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return { min, max };
  }

  function isCircleObstacle(ob) {
    return ob.type === "tree" || ob.type === "silo" || ob.type === "pillar" || ob.type === "cone" || ob.type === "roundBale";
  }

  function getObstacleRadius(ob) {
    if (isCircleObstacle(ob)) return ob.r || 16;
    return Math.hypot((ob.w || 0) / 2, (ob.h || 0) / 2);
  }

  function collideObbObb(a, b) {
    const ca = getObbCorners(a.x, a.y, a.hw, a.hh, a.angle);
    const cb = getObbCorners(b.x, b.y, b.hw, b.hh, b.angle);
    const axes = getObbAxes(a).concat(getObbAxes(b));

    let minOverlap = Infinity;
    let bestAxis = null;

    for (let i = 0; i < axes.length; i++) {
      const axis = axes[i];
      const pa = projectCorners(ca, axis);
      const pb = projectCorners(cb, axis);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return null;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        bestAxis = axis;
      }
    }

    const dx = a.x - b.x;
    const dy = a.y - b.y;
    let nx = bestAxis.x;
    let ny = bestAxis.y;
    if (dx * nx + dy * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { nx, ny, depth: minOverlap };
  }

  function collideObbCircle(obb, cx, cy, r) {
    const cosA = Math.cos(-obb.angle);
    const sinA = Math.sin(-obb.angle);
    const relX = cx - obb.x;
    const relY = cy - obb.y;
    const localX = relX * cosA - relY * sinA;
    const localY = relX * sinA + relY * cosA;

    const closestX = clamp(localX, -obb.hw, obb.hw);
    const closestY = clamp(localY, -obb.hh, obb.hh);
    const dx = localX - closestX;
    const dy = localY - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= r * r) return null;

    const dist = Math.sqrt(distSq);
    let lnx, lny, depth;
    if (dist > 1e-5) {
      lnx = -dx / dist;
      lny = -dy / dist;
      depth = r - dist;
    } else {
      const penX = obb.hw - Math.abs(localX);
      const penY = obb.hh - Math.abs(localY);
      if (penX < penY) {
        lnx = localX >= 0 ? -1 : 1;
        lny = 0;
        depth = penX + r;
      } else {
        lnx = 0;
        lny = localY >= 0 ? -1 : 1;
        depth = penY + r;
      }
    }

    const cw = Math.cos(obb.angle);
    const sw = Math.sin(obb.angle);
    return {
      nx: lnx * cw - lny * sw,
      ny: lnx * sw + lny * cw,
      depth
    };
  }

  function collideObbObstacle(obb, obbRadius, ob) {
    const obRadius = getObstacleRadius(ob);
    const dx = obb.x - ob.x;
    const dy = obb.y - ob.y;
    const sumR = obbRadius + obRadius + 2;
    if (dx * dx + dy * dy > sumR * sumR) return null;

    if (isCircleObstacle(ob)) {
      return collideObbCircle(obb, ob.x, ob.y, ob.r);
    }
    const obbB = getObb(ob.x, ob.y, ob.w / 2, ob.h / 2, (ob.angleDeg || 0) * DEG);
    return collideObbObb(obb, obbB);
  }

  function wallPushForObb(obb, worldW, worldH, margin) {
    const corners = getObbCorners(obb.x, obb.y, obb.hw, obb.hh, obb.angle);
    let px = 0;
    let py = 0;
    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      if (c.x < margin) px = Math.max(px, margin - c.x);
      if (c.x > worldW - margin) px = Math.min(px, worldW - margin - c.x);
      if (c.y < margin) py = Math.max(py, margin - c.y);
      if (c.y > worldH - margin) py = Math.min(py, worldH - margin - c.y);
    }
    return { px, py };
  }

  function resolveTrolleyPushExact(rig, pushX, pushY) {
    const cfg = rig.cfg;
    const oldCX = rig.trolleyCX;
    const oldCY = rig.trolleyCY;
    const rx = oldCX - rig.hitchX;
    const ry = oldCY - rig.hitchY;
    const rLenSq = rx * rx + ry * ry;

    if (rLenSq > 1) {
      const cross = rx * pushY - ry * pushX;
      const dTheta = clamp((cross / rLenSq) * 0.6, -0.055, 0.055);
      const nextTrAngle = normalizeAngle(rig.trAngle + dTheta);
      const nextPhi = normalizeAngle(rig.tAngle - nextTrAngle);

      if (Math.abs(nextPhi) <= cfg.maxHitchAngle) {
        rig.trAngle = nextTrAngle;
        const newCX = rig.hitchX - cfg.trolleyCenterFromHitch * Math.cos(nextTrAngle);
        const newCY = rig.hitchY - cfg.trolleyCenterFromHitch * Math.sin(nextTrAngle);
        const remX = pushX - (newCX - oldCX);
        const remY = pushY - (newCY - oldCY);
        const pushLenSq = pushX * pushX + pushY * pushY;
        if (pushLenSq > 1e-8) {
          const proj = (remX * pushX + remY * pushY) / pushLenSq;
          if (proj > 0) {
            rig.tx += pushX * proj;
            rig.ty += pushY * proj;
          }
        }
      } else {
        rig.tx += pushX;
        rig.ty += pushY;
      }
    } else {
      rig.tx += pushX;
      rig.ty += pushY;
    }
    syncRigGeometry(rig);
  }

  function checkRigOverlaps(rig, level) {
    const obstacles = level.obstacles || [];
    const margin = level.wallMargin != null ? level.wallMargin : 24;
    const tObb = getTractorObb(rig);
    const trObb = getTrolleyObb(rig);

    let tractorHit = false;
    let trolleyHit = false;

    const tw = wallPushForObb(tObb, level.worldW, level.worldH, margin);
    if (tw.px !== 0 || tw.py !== 0) tractorHit = true;
    const trw = wallPushForObb(trObb, level.worldW, level.worldH, margin);
    if (trw.px !== 0 || trw.py !== 0) trolleyHit = true;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.collidable === false) continue;
      if (!tractorHit && collideObbObstacle(tObb, rig.cfg.tractorRadius, ob)) tractorHit = true;
      if (!trolleyHit && collideObbObstacle(trObb, rig.cfg.trolleyRadius, ob)) trolleyHit = true;
      if (tractorHit && trolleyHit) break;
    }
    return { tractorHit, trolleyHit, anyHit: tractorHit || trolleyHit };
  }

  function stepRig(rig, controls, level, dt) {
    const cfg = rig.cfg;
    const worldW = level.worldW;
    const worldH = level.worldH;
    const margin = level.wallMargin != null ? level.wallMargin : 24;
    const obstacles = level.obstacles || [];

    // 1. Speed-sensitive steering (supports analog wheel value OR digital left/right)
    const speedNorm = Math.min(1, Math.abs(rig.speed) / cfg.maxSpeedFwd);
    const effectiveMaxSteer = cfg.maxSteer * (1 - speedNorm * 0.30);
    const hasAnalog = typeof controls.steer === "number" && Number.isFinite(controls.steer) && Math.abs(controls.steer) > 0.005;
    const rawSteer = hasAnalog
      ? clamp(controls.steer, -1, 1)
      : (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const targetSteer = rawSteer * effectiveMaxSteer;
    const steerRate = Math.abs(rawSteer) > 0.01
      ? cfg.steerRate * (hasAnalog ? 2.4 : (1 - speedNorm * 0.14))
      : cfg.steerReturnRate * (0.9 + speedNorm * 0.55);

    if (rig.steerAngle < targetSteer) {
      rig.steerAngle = Math.min(targetSteer, rig.steerAngle + steerRate * dt);
    } else {
      rig.steerAngle = Math.max(targetSteer, rig.steerAngle - steerRate * dt);
    }

    // 2. Longitudinal acceleration, gradual diesel curve, braking & reverse
    let accelerating = false;
    let reversing = false;
    let braking = false;

    if (controls.brake) {
      braking = true;
      if (Math.abs(rig.speed) <= cfg.brakeDecel * dt) {
        rig.speed = 0;
      } else {
        rig.speed -= Math.sign(rig.speed) * cfg.brakeDecel * dt;
      }
    } else if (controls.forward && !controls.reverse) {
      if (rig.speed < -2) {
        rig.speed += cfg.brakeDecel * 0.92 * dt;
        braking = true;
      } else {
        const taper = Math.max(0.28, 1 - 0.58 * speedNorm * speedNorm);
        rig.speed += cfg.accelFwd * taper * dt;
        accelerating = true;
      }
    } else if (controls.reverse && !controls.forward) {
      if (rig.speed > 2) {
        rig.speed = Math.max(0, rig.speed - cfg.brakeDecel * 0.92 * dt);
        braking = true;
      } else {
        const revNorm = Math.min(1, Math.abs(Math.min(0, rig.speed)) / cfg.maxSpeedRev);
        const revTaper = Math.max(0.35, 1 - 0.45 * revNorm * revNorm);
        rig.speed -= cfg.accelRev * revTaper * dt;
        reversing = true;
      }
    } else {
      const drag = cfg.rollingDrag + 0.0022 * rig.speed * rig.speed;
      if (Math.abs(rig.speed) <= drag * dt) {
        rig.speed = 0;
      } else {
        rig.speed -= Math.sign(rig.speed) * drag * dt;
      }
    }

    rig.speed = clamp(rig.speed, -cfg.maxSpeedRev, cfg.maxSpeedFwd);
    rig.accelerating = accelerating;
    rig.braking = braking;
    rig.reversing = rig.speed < -2 || (reversing && rig.speed <= 0);
    rig.throttleLoad = clamp(
      (accelerating ? 0.8 : reversing ? 0.65 : 0) + speedNorm * 0.45,
      0, 1
    );

    // 3. Sub-stepped exact articulated vehicle integration
    const travel = Math.abs(rig.speed) * dt;
    const steps = Math.max(1, Math.ceil(travel / 2.0));
    const subDt = dt / steps;

    let hitTractor = false;
    let hitTrolley = false;
    let hitWallTractor = false;
    let hitWallTrolley = false;
    let jackknifeLocked = false;
    let pushingIntoLock = false;
    let impactPoint = null;
    const impactSpeed = Math.abs(rig.speed);
    let lastTrolleyOmega = 0;
    let lastTractorOmega = 0;

    for (let s = 0; s < steps; s++) {
      if (Math.abs(rig.speed) > 0.08) {
        const omega1 = (rig.speed / cfg.wheelbase) * Math.tan(rig.steerAngle);
        const phi = normalizeAngle(rig.tAngle - rig.trAngle);

        // Exact off-axle single-hitch articulated trailer kinematic equation:
        //   omega2 = (v1 * sin(phi) - d1 * omega1 * cos(phi)) / L2
        let omega2 = (rig.speed * Math.sin(phi) - cfg.hitchOffset * omega1 * Math.cos(phi)) / cfg.drawbarLen;

        const nextTAngle = normalizeAngle(rig.tAngle + omega1 * subDt);
        let nextTrAngle = normalizeAngle(rig.trAngle + omega2 * subDt);
        const nextPhi = normalizeAngle(nextTAngle - nextTrAngle);

        if (Math.abs(nextPhi) >= cfg.maxHitchAngle) {
          const sign = nextPhi > 0 ? 1 : -1;
          nextTrAngle = normalizeAngle(nextTAngle - sign * cfg.maxHitchAngle);
          if (Math.abs(nextPhi) > Math.abs(phi) && rig.speed < 0) {
            rig.speed *= Math.exp(-3.6 * subDt);
            pushingIntoLock = true;
          }
          omega2 = normalizeAngle(nextTrAngle - rig.trAngle) / subDt;
          jackknifeLocked = true;
        }

        rig.tAngle = nextTAngle;
        rig.trAngle = nextTrAngle;
        lastTractorOmega = omega1;
        lastTrolleyOmega = omega2;

        const dx = Math.cos(rig.tAngle) * rig.speed * subDt;
        const dy = Math.sin(rig.tAngle) * rig.speed * subDt;
        rig.tx += dx;
        rig.ty += dy;
        rig.totalDistance += Math.hypot(dx, dy);
      }

      syncRigGeometry(rig);

      for (let pass = 0; pass < 2; pass++) {
        let movedAny = false;

        let tObb = getTractorObb(rig);
        const tWall = wallPushForObb(tObb, worldW, worldH, margin);
        if (tWall.px !== 0 || tWall.py !== 0) {
          rig.tx += tWall.px;
          rig.ty += tWall.py;
          hitTractor = true;
          hitWallTractor = true;
          movedAny = true;
          if (!impactPoint) impactPoint = { x: rig.tractorCX - tWall.px * 4, y: rig.tractorCY - tWall.py * 4 };
          syncRigGeometry(rig);
          tObb = getTractorObb(rig);
        }

        for (let i = 0; i < obstacles.length; i++) {
          const ob = obstacles[i];
          if (ob.collidable === false) continue;
          const mtv = collideObbObstacle(tObb, cfg.tractorRadius, ob);
          if (mtv) {
            rig.tx += mtv.nx * mtv.depth;
            rig.ty += mtv.ny * mtv.depth;
            hitTractor = true;
            movedAny = true;
            if (!impactPoint) {
              impactPoint = {
                x: rig.tractorCX - mtv.nx * (cfg.tractorWidth * 0.45),
                y: rig.tractorCY - mtv.ny * (cfg.tractorWidth * 0.45)
              };
            }
            syncRigGeometry(rig);
            tObb = getTractorObb(rig);
          }
        }

        let trObb = getTrolleyObb(rig);
        const trWall = wallPushForObb(trObb, worldW, worldH, margin);
        if (trWall.px !== 0 || trWall.py !== 0) {
          resolveTrolleyPushExact(rig, trWall.px, trWall.py);
          hitTrolley = true;
          hitWallTrolley = true;
          movedAny = true;
          if (!impactPoint) impactPoint = { x: rig.trolleyCX, y: rig.trolleyCY };
          trObb = getTrolleyObb(rig);
        }

        for (let i = 0; i < obstacles.length; i++) {
          const ob = obstacles[i];
          if (ob.collidable === false) continue;
          const mtv = collideObbObstacle(trObb, cfg.trolleyRadius, ob);
          if (mtv) {
            resolveTrolleyPushExact(rig, mtv.nx * mtv.depth, mtv.ny * mtv.depth);
            hitTrolley = true;
            movedAny = true;
            if (!impactPoint) {
              impactPoint = {
                x: rig.trolleyCX - mtv.nx * (cfg.trolleyWidth * 0.45),
                y: rig.trolleyCY - mtv.ny * (cfg.trolleyWidth * 0.45)
              };
            }
            trObb = getTrolleyObb(rig);
          }
        }

        if (!movedAny) break;
      }
    }

    const absPhi = Math.abs(rig.phi);
    rig.jackknifeWarn = absPhi >= cfg.warnHitchAngle;
    rig.jackknifeCritical = absPhi >= cfg.criticalHitchAngle;
    rig.jackknifeLocked = jackknifeLocked || absPhi >= cfg.maxHitchAngle - 0.008;

    const justLocked = rig.jackknifeLocked && !rig._prevLocked;
    rig._prevLocked = rig.jackknifeLocked;

    if (pushingIntoLock && controls.reverse && !controls.forward) {
      rig.jackknifePressure = Math.min(cfg.jackknifeFailSec, rig.jackknifePressure + dt);
      if (rig.jackknifePressure >= cfg.jackknifeFailSec) {
        rig.jackknifeFailed = true;
      }
    } else if (rig.speed > 4 || !rig.jackknifeLocked) {
      rig.jackknifePressure = Math.max(0, rig.jackknifePressure - dt * 2.2);
    } else {
      rig.jackknifePressure = Math.max(0, rig.jackknifePressure - dt * 0.4);
    }

    rig.tAngularVel = lastTractorOmega;
    rig.trAngularVel = lastTrolleyOmega;

    const anyHit = hitTractor || hitTrolley;
    rig.isColliding = anyHit;
    if (anyHit) {
      rig.speed *= -0.14;
      if (Math.abs(rig.speed) < 8) rig.speed = 0;
      rig.lastCollisionBody = hitTractor && hitTrolley ? "both" : (hitTractor ? "tractor" : "trolley");
    } else {
      rig.lastCollisionBody = null;
    }

    return {
      collided: anyHit,
      hitTractor,
      hitTrolley,
      hitWall: hitWallTractor || hitWallTrolley,
      hitWallTractor,
      hitWallTrolley,
      body: rig.lastCollisionBody,
      impactSpeed,
      impactPoint,
      jackknifeLocked: rig.jackknifeLocked,
      jackknifeJustLocked: justLocked,
      jackknifeFailed: rig.jackknifeFailed
    };
  }

  function obbInsideBay(obb, bay, margin) {
    const bayAngle = (bay.angleDeg || 0) * DEG;
    const cosB = Math.cos(-bayAngle);
    const sinB = Math.sin(-bayAngle);
    const halfL = bay.length / 2 + margin;
    const halfW = bay.width / 2 + margin;
    const corners = getObbCorners(obb.x, obb.y, obb.hw, obb.hh, obb.angle);

    let insideCount = 0;
    let maxDistOut = 0;
    for (let i = 0; i < corners.length; i++) {
      const dx = corners[i].x - bay.x;
      const dy = corners[i].y - bay.y;
      const lx = dx * cosB - dy * sinB;
      const ly = dx * sinB + dy * cosB;
      const outX = Math.max(0, Math.abs(lx) - halfL);
      const outY = Math.max(0, Math.abs(ly) - halfW);
      if (outX <= 0 && outY <= 0) insideCount++;
      else maxDistOut = Math.max(maxDistOut, Math.hypot(outX, outY));
    }
    return { inside: insideCount === 4, insideCount, maxDistOut };
  }

  function evaluateParking(rig, bay, options) {
    const opts = options || {};
    const bayAngle = (bay.angleDeg || 0) * DEG;
    const bayMargin = bay.margin != null ? bay.margin : 8;
    const maxAngleErrDeg = bay.angleTolDeg != null ? bay.angleTolDeg : 14;
    const maxHitchErrDeg = bay.hitchTolDeg != null ? bay.hitchTolDeg : 16;
    const maxParkSpeed = 14;

    const tObb = getTractorObb(rig);
    const trObb = getTrolleyObb(rig);

    const tCheck = obbInsideBay(tObb, bay, bayMargin);
    const trCheck = obbInsideBay(trObb, bay, bayMargin);

    const tAngleErrDeg = Math.abs(normalizeAngle(rig.tAngle - bayAngle)) * RAD;
    const trAngleErrDeg = Math.abs(normalizeAngle(rig.trAngle - bayAngle)) * RAD;
    const hitchErrDeg = Math.abs(rig.phi) * RAD;

    const tAligned = tAngleErrDeg <= maxAngleErrDeg;
    const trAligned = trAngleErrDeg <= maxAngleErrDeg;
    const hitchAligned = hitchErrDeg <= maxHitchErrDeg;
    const stationary = Math.abs(rig.speed) <= maxParkSpeed;

    let colliding = Boolean(opts.colliding || rig.isColliding);
    if (!colliding && opts.level) {
      colliding = checkRigOverlaps(rig, opts.level).anyHit;
    }

    const reverseRequired = bay.mode === "reverse" && opts.requireReverse === true;
    const reverseOk = !reverseRequired || Boolean(opts.enteredReversing);

    const midX = (rig.tractorCX + rig.trolleyCX) / 2;
    const midY = (rig.tractorCY + rig.trolleyCY) / 2;
    const distPx = Math.hypot(bay.x - midX, bay.y - midY);
    const distMeters = distPx / rig.cfg.pxPerMeter;

    const tAlignPct = Math.round(clamp(100 - (tAngleErrDeg / 45) * 100, 0, 100));
    const trAlignPct = Math.round(clamp(100 - (trAngleErrDeg / 45) * 100, 0, 100));

    const cosB = Math.cos(-bayAngle);
    const sinB = Math.sin(-bayAngle);
    const rdx = midX - bay.x;
    const rdy = midY - bay.y;
    const centerOff = Math.hypot(rdx * cosB - rdy * sinB, rdx * sinB + rdy * cosB);
    const centerScore = clamp(1 - centerOff / 65, 0, 1);
    const tAngleScore = clamp(1 - tAngleErrDeg / 30, 0, 1);
    const trAngleScore = clamp(1 - trAngleErrDeg / 30, 0, 1);
    const hitchScore = clamp(1 - hitchErrDeg / 30, 0, 1);
    const accuracy = Math.round(
      (centerScore * 0.28 + tAngleScore * 0.24 + trAngleScore * 0.32 + hitchScore * 0.16) * 100
    );

    const readyToHold = tCheck.inside && trCheck.inside && tAligned && trAligned && hitchAligned && !colliding && reverseOk;
    const readyToComplete = readyToHold && stationary;

    let status = "Drive to parking bay";
    let statusKind = "idle";
    if (colliding && (tCheck.inside || trCheck.inside)) {
      status = "Clear obstacle!";
      statusKind = "stop";
    } else if (tCheck.inside && !trCheck.inside) {
      status = "Trolley outside bay!";
      statusKind = "partial";
    } else if (!tCheck.inside && trCheck.inside) {
      status = "Tractor outside bay!";
      statusKind = "partial";
    } else if (tCheck.inside && trCheck.inside) {
      if (!reverseOk) {
        status = "Reverse into bay!";
        statusKind = "partial";
      } else if (!tAligned) {
        status = `Align tractor (${Math.round(tAngleErrDeg)}°)`;
        statusKind = "align";
      } else if (!trAligned) {
        status = `Align trolley (${Math.round(trAngleErrDeg)}°)`;
        statusKind = "align";
      } else if (!hitchAligned) {
        status = `Straighten hitch (${Math.round(hitchErrDeg)}°)`;
        statusKind = "align";
      } else if (!stationary) {
        status = "Hold brake to stop";
        statusKind = "stop";
      } else {
        status = "Hold steady...";
        statusKind = "hold";
      }
    } else if (distMeters < 6) {
      status = reverseRequired ? "Reverse into bay" : "Entering bay...";
      statusKind = "partial";
    }

    return {
      tractorInside: tCheck.inside,
      trolleyInside: trCheck.inside,
      tractorAligned: tAligned,
      trolleyAligned: trAligned,
      hitchAligned,
      colliding,
      reverseOk,
      stationary,
      readyToHold,
      readyToComplete,
      distPx,
      distMeters,
      tAngleErrDeg,
      trAngleErrDeg,
      hitchErrDeg,
      tAlignPct,
      trAlignPct,
      accuracy,
      status,
      statusKind
    };
  }

  function predictTrajectory(rig, direction, durationSec) {
    const cfg = rig.cfg;
    const ghost = {
      tx: rig.tx,
      ty: rig.ty,
      tAngle: rig.tAngle,
      trAngle: rig.trAngle,
      speed: direction * 55,
      steerAngle: rig.steerAngle
    };
    const steps = 20;
    const subDt = durationSec / steps;
    const trolleyPts = [];
    const tractorPts = [];

    for (let i = 0; i < steps; i++) {
      const omega1 = (ghost.speed / cfg.wheelbase) * Math.tan(ghost.steerAngle);
      const phi = normalizeAngle(ghost.tAngle - ghost.trAngle);
      const omega2 = (ghost.speed * Math.sin(phi) - cfg.hitchOffset * omega1 * Math.cos(phi)) / cfg.drawbarLen;

      const nextT = normalizeAngle(ghost.tAngle + omega1 * subDt);
      let nextTr = normalizeAngle(ghost.trAngle + omega2 * subDt);
      const nextPhi = normalizeAngle(nextT - nextTr);
      if (Math.abs(nextPhi) > cfg.maxHitchAngle) {
        nextTr = normalizeAngle(nextT - Math.sign(nextPhi) * cfg.maxHitchAngle);
      }

      ghost.tAngle = nextT;
      ghost.trAngle = nextTr;
      ghost.tx += Math.cos(ghost.tAngle) * ghost.speed * subDt;
      ghost.ty += Math.sin(ghost.tAngle) * ghost.speed * subDt;

      const hx = ghost.tx - cfg.hitchOffset * Math.cos(ghost.tAngle);
      const hy = ghost.ty - cfg.hitchOffset * Math.sin(ghost.tAngle);
      trolleyPts.push({
        x: hx - (cfg.tongueLen + cfg.trolleyLen) * Math.cos(ghost.trAngle),
        y: hy - (cfg.tongueLen + cfg.trolleyLen) * Math.sin(ghost.trAngle)
      });
      tractorPts.push({
        x: ghost.tx + cfg.tractorFrontOverhang * Math.cos(ghost.tAngle),
        y: ghost.ty + cfg.tractorFrontOverhang * Math.sin(ghost.tAngle)
      });
    }
    return { tractorPts, trolleyPts };
  }

  root.TTPPhysics = {
    RIG: DEFAULT_RIG,
    buildRigConfig,
    DEG,
    RAD,
    normalizeAngle,
    clamp,
    createRig,
    syncRigGeometry,
    getObbCorners,
    getTractorObb,
    getTrolleyObb,
    collideObbObb,
    collideObbCircle,
    checkRigOverlaps,
    stepRig,
    evaluateParking,
    predictTrajectory
  };
})(typeof window !== "undefined" ? window : globalThis);
