/* ============================================================================
   Tractor Trolley Parking — Articulated Vehicle Physics & SAT Collision Engine
   Zero dependencies · Exact single-hitch articulated kinematic bicycle model
   ============================================================================ */
(function (root) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const RIG = {
    // Tractor geometry (referenced from tractor rear axle at (tx, ty))
    wheelbase: 52,            // L1: rear axle -> front axle
    tractorLen: 74,           // full body length
    tractorWidth: 38,         // body collider width (tires drawn slightly wider)
    tractorRearOverhang: 14,  // rear bumper behind rear axle
    tractorFrontOverhang: 60, // front bumper ahead of rear axle
    tractorBodyOffset: 23,    // body center ahead of rear axle = (60 - 14) / 2
    hitchOffset: 19,          // d1: single pivot hitch behind tractor rear axle

    // Trolley geometry (referenced strictly from single hitch pivot)
    drawbarLen: 68,           // L2: hitch pivot -> trolley axle
    trolleyLen: 82,           // cargo bed length
    trolleyWidth: 42,         // cargo bed width
    tongueLen: 22,            // exposed A-frame drawbar ahead of trolley bed
    trolleyCenterFromHitch: 63, // 22 + 82 / 2

    // Steering & handling dynamics
    maxSteer: 0.64,           // ~36.7 deg front wheel lock (nimble farm tractor)
    steerRate: 2.8,           // rad/s steering speed
    steerReturnRate: 3.4,     // rad/s self-centering speed
    maxSpeedFwd: 182,         // px/s forward top speed
    maxSpeedRev: 96,          // px/s reverse top speed
    accelFwd: 148,            // px/s^2 gradual diesel acceleration
    accelRev: 108,            // px/s^2 reverse acceleration
    brakeDecel: 280,          // px/s^2 hydraulic braking
    rollingDrag: 82,          // px/s^2 natural coast deceleration

    // Articulation joint limits
    warnHitchAngle: 56 * DEG, // yellow/red warning threshold
    maxHitchAngle: 76 * DEG,  // hard physical stop to prevent jackknife clipping

    // Scale for telemetry
    pxPerMeter: 18
  };

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  /**
   * Create a fresh articulated rig state from a spawn descriptor.
   * spawn: { x, y, angleDeg, hitchAngleDeg? }
   * (x, y) is the tractor REAR AXLE position so the rig always starts cleanly.
   */
  function createRig(spawn) {
    const tAngle = (spawn.angleDeg || 0) * DEG;
    const initPhi = (spawn.hitchAngleDeg || 0) * DEG;
    const trAngle = normalizeAngle(tAngle - initPhi);
    const rig = {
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
      jackknifeLocked: false,
      throttleLoad: 0,
      lastCollisionBody: null, // "tractor" | "trolley" | "both" | null
      totalDistance: 0
    };
    syncRigGeometry(rig);
    return rig;
  }

  /**
   * Derive hitch, trolley axle, and both body centers strictly from the
   * single fixed pivot joint. Guarantees zero separation or snapping.
   */
  function syncRigGeometry(rig) {
    const ct = Math.cos(rig.tAngle);
    const st = Math.sin(rig.tAngle);
    const ctr = Math.cos(rig.trAngle);
    const str = Math.sin(rig.trAngle);

    rig.hitchX = rig.tx - RIG.hitchOffset * ct;
    rig.hitchY = rig.ty - RIG.hitchOffset * st;

    rig.tractorCX = rig.tx + RIG.tractorBodyOffset * ct;
    rig.tractorCY = rig.ty + RIG.tractorBodyOffset * st;

    rig.trolleyAxleX = rig.hitchX - RIG.drawbarLen * ctr;
    rig.trolleyAxleY = rig.hitchY - RIG.drawbarLen * str;

    rig.trolleyCX = rig.hitchX - RIG.trolleyCenterFromHitch * ctr;
    rig.trolleyCY = rig.hitchY - RIG.trolleyCenterFromHitch * str;

    rig.phi = normalizeAngle(rig.tAngle - rig.trAngle);
  }

  function getObb(cx, cy, halfL, halfW, angle) {
    return { x: cx, y: cy, hw: halfL, hh: halfW, angle };
  }

  function getTractorObb(rig) {
    return getObb(rig.tractorCX, rig.tractorCY, RIG.tractorLen / 2, RIG.tractorWidth / 2, rig.tAngle);
  }

  function getTrolleyObb(rig) {
    return getObb(rig.trolleyCX, rig.trolleyCY, RIG.trolleyLen / 2, RIG.trolleyWidth / 2, rig.trAngle);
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

  /**
   * Exact Separating Axis Theorem (OBB vs OBB).
   * Returns minimum translation vector { nx, ny, depth } pushing A out of B, or null.
   */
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

  /**
   * Exact OBB vs Circle collision.
   * Returns minimum translation vector { nx, ny, depth } pushing OBB out of circle, or null.
   */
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
      // Push OBB away from circle center
      lnx = -dx / dist;
      lny = -dy / dist;
      depth = r - dist;
    } else {
      // Circle center lies inside OBB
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

  /**
   * Check whether a single obstacle overlaps an OBB. Returns MTV pushing OBB out or null.
   */
  function collideObbObstacle(obb, ob) {
    if (ob.type === "tree" || ob.type === "silo" || ob.type === "pillar" || ob.type === "cone" || ob.type === "roundBale") {
      return collideObbCircle(obb, ob.x, ob.y, ob.r);
    }
    const obbB = getObb(ob.x, ob.y, ob.w / 2, ob.h / 2, (ob.angleDeg || 0) * DEG);
    return collideObbObb(obb, obbB);
  }

  /**
   * Advance the articulated tractor-trolley physics by dt seconds.
   * Controls: { forward, reverse, left, right, brake }
   * Returns collision event summary for the frame.
   */
  function stepRig(rig, controls, level, dt) {
    const worldW = level.worldW;
    const worldH = level.worldH;
    const margin = level.wallMargin != null ? level.wallMargin : 24;
    const obstacles = level.obstacles || [];

    // 1. Speed-sensitive steering with smooth self-centering
    const speedNorm = Math.min(1, Math.abs(rig.speed) / RIG.maxSpeedFwd);
    const effectiveMaxSteer = RIG.maxSteer * (1 - speedNorm * 0.30);
    const rawSteer = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const targetSteer = rawSteer * effectiveMaxSteer;
    const steerRate = rawSteer !== 0
      ? RIG.steerRate * (1 - speedNorm * 0.15)
      : RIG.steerReturnRate * (0.9 + speedNorm * 0.55);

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
      if (Math.abs(rig.speed) <= RIG.brakeDecel * dt) {
        rig.speed = 0;
      } else {
        rig.speed -= Math.sign(rig.speed) * RIG.brakeDecel * dt;
      }
    } else if (controls.forward && !controls.reverse) {
      if (rig.speed < -2) {
        // Braking out of reverse
        rig.speed += RIG.brakeDecel * 0.92 * dt;
        braking = true;
      } else {
        const taper = Math.max(0.28, 1 - 0.58 * speedNorm * speedNorm);
        rig.speed += RIG.accelFwd * taper * dt;
        accelerating = true;
      }
    } else if (controls.reverse && !controls.forward) {
      if (rig.speed > 2) {
        // Braking out of forward before reversing
        rig.speed = Math.max(0, rig.speed - RIG.brakeDecel * 0.92 * dt);
        braking = true;
      } else {
        const revNorm = Math.min(1, Math.abs(Math.min(0, rig.speed)) / RIG.maxSpeedRev);
        const revTaper = Math.max(0.35, 1 - 0.45 * revNorm * revNorm);
        rig.speed -= RIG.accelRev * revTaper * dt;
        reversing = true;
      }
    } else {
      // Rolling resistance + engine braking
      const drag = RIG.rollingDrag + 0.0022 * rig.speed * rig.speed;
      if (Math.abs(rig.speed) <= drag * dt) {
        rig.speed = 0;
      } else {
        rig.speed -= Math.sign(rig.speed) * drag * dt;
      }
    }

    rig.speed = clamp(rig.speed, -RIG.maxSpeedRev, RIG.maxSpeedFwd);
    rig.accelerating = accelerating;
    rig.braking = braking;
    rig.reversing = rig.speed < -2 || (reversing && rig.speed <= 0);
    rig.throttleLoad = clamp(
      (accelerating ? 0.8 : reversing ? 0.65 : 0) + speedNorm * 0.45,
      0, 1
    );

    // 3. Sub-stepped articulated vehicle integration & independent collision checks
    const travel = Math.abs(rig.speed) * dt;
    const steps = Math.max(1, Math.ceil(travel / 2.2));
    const subDt = dt / steps;

    let hitTractor = false;
    let hitTrolley = false;
    let jackknifeLocked = false;
    let impactPoint = null;
    let impactSpeed = Math.abs(rig.speed);
    let lastTrolleyOmega = 0;
    let lastTractorOmega = 0;

    for (let s = 0; s < steps; s++) {
      // Only rotate when physically moving (trolley cannot rotate independently while stopped!)
      if (Math.abs(rig.speed) > 0.08) {
        const omega1 = (rig.speed / RIG.wheelbase) * Math.tan(rig.steerAngle);
        const phi = normalizeAngle(rig.tAngle - rig.trAngle);

        // Exact off-axle single-hitch articulated trailer kinematic equation:
        //   omega2 = (v1 * sin(phi) - d1 * omega1 * cos(phi)) / L2
        let omega2 = (rig.speed * Math.sin(phi) - RIG.hitchOffset * omega1 * Math.cos(phi)) / RIG.drawbarLen;

        // Predict next angles
        let nextTAngle = normalizeAngle(rig.tAngle + omega1 * subDt);
        let nextTrAngle = normalizeAngle(rig.trAngle + omega2 * subDt);
        let nextPhi = normalizeAngle(nextTAngle - nextTrAngle);

        // Enforce jackknife angle limit cleanly without breaking hitch
        if (Math.abs(nextPhi) > RIG.maxHitchAngle) {
          const sign = nextPhi > 0 ? 1 : -1;
          // Dampen tractor rotation into the lock so rig pushes cleanly instead of snapping
          nextTrAngle = normalizeAngle(nextTAngle - sign * RIG.maxHitchAngle);
          // Slightly resist further folding while reversing into lock
          if (Math.abs(nextPhi) > Math.abs(phi) && rig.speed < 0) {
            rig.speed *= 0.92;
          }
          omega2 = normalizeAngle(nextTrAngle - rig.trAngle) / subDt;
          jackknifeLocked = true;
        }

        rig.tAngle = nextTAngle;
        rig.trAngle = nextTrAngle;
        lastTractorOmega = omega1;
        lastTrolleyOmega = omega2;

        // Advance tractor rear axle
        const dx = Math.cos(rig.tAngle) * rig.speed * subDt;
        const dy = Math.sin(rig.tAngle) * rig.speed * subDt;
        rig.tx += dx;
        rig.ty += dy;
        rig.totalDistance += Math.hypot(dx, dy);
      }

      // Derive hitch & trolley strictly from pivot joint
      syncRigGeometry(rig);

      // --- Independent TRACTOR collisions ---
      let tObb = getTractorObb(rig);
      const tWall = wallPushForObb(tObb, worldW, worldH, margin);
      if (tWall.px !== 0 || tWall.py !== 0) {
        rig.tx += tWall.px;
        rig.ty += tWall.py;
        hitTractor = true;
        impactPoint = { x: rig.tractorCX - tWall.px * 4, y: rig.tractorCY - tWall.py * 4 };
        syncRigGeometry(rig);
        tObb = getTractorObb(rig);
      }

      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ob.collidable === false) continue;
        const mtv = collideObbObstacle(tObb, ob);
        if (mtv) {
          rig.tx += mtv.nx * mtv.depth;
          rig.ty += mtv.ny * mtv.depth;
          hitTractor = true;
          impactPoint = {
            x: rig.tractorCX - mtv.nx * (RIG.tractorWidth * 0.45),
            y: rig.tractorCY - mtv.ny * (RIG.tractorWidth * 0.45)
          };
          syncRigGeometry(rig);
          tObb = getTractorObb(rig);
        }
      }

      // --- Independent TROLLEY collisions (keeps hitch intact!) ---
      let trObb = getTrolleyObb(rig);
      const resolveTrolleyPush = (pushX, pushY) => {
        // Decompose trolley push into:
        // (1) lateral torque around the hitch pivot (physically swings trolley slightly!)
        // (2) residual translation through the hitch into the tractor (never breaks joint!)
        const rx = rig.trolleyCX - rig.hitchX;
        const ry = rig.trolleyCY - rig.hitchY;
        const rLenSq = rx * rx + ry * ry;
        if (rLenSq > 1) {
          const cross = rx * pushY - ry * pushX; // z-component of torque
          const dTheta = clamp((cross / rLenSq) * 0.65, -0.06, 0.06);
          const candidatePhi = normalizeAngle(rig.tAngle - (rig.trAngle + dTheta));
          if (Math.abs(candidatePhi) <= RIG.maxHitchAngle) {
            rig.trAngle = normalizeAngle(rig.trAngle + dTheta);
            // Subtract the displacement achieved by rotation
            const rotDx = -dTheta * ry;
            const rotDy = dTheta * rx;
            const remX = pushX - rotDx;
            const remY = pushY - rotDy;
            rig.tx += remX * 0.72;
            rig.ty += remY * 0.72;
          } else {
            // At hitch lock, push whole rig
            rig.tx += pushX;
            rig.ty += pushY;
          }
        } else {
          rig.tx += pushX;
          rig.ty += pushY;
        }
        syncRigGeometry(rig);
      };

      const trWall = wallPushForObb(trObb, worldW, worldH, margin);
      if (trWall.px !== 0 || trWall.py !== 0) {
        resolveTrolleyPush(trWall.px, trWall.py);
        hitTrolley = true;
        impactPoint = { x: rig.trolleyCX, y: rig.trolleyCY };
        trObb = getTrolleyObb(rig);
      }

      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ob.collidable === false) continue;
        const mtv = collideObbObstacle(trObb, ob);
        if (mtv) {
          resolveTrolleyPush(mtv.nx * mtv.depth, mtv.ny * mtv.depth);
          hitTrolley = true;
          impactPoint = {
            x: rig.trolleyCX - mtv.nx * (RIG.trolleyWidth * 0.45),
            y: rig.trolleyCY - mtv.ny * (RIG.trolleyWidth * 0.45)
          };
          trObb = getTrolleyObb(rig);
        }
      }

      // Final safety clamp on tractor OBB inside world walls (after trolley pushback)
      const finalTW = wallPushForObb(getTractorObb(rig), worldW, worldH, margin);
      if (finalTW.px !== 0 || finalTW.py !== 0) {
        rig.tx += finalTW.px;
        rig.ty += finalTW.py;
        syncRigGeometry(rig);
      }
      const finalTrW = wallPushForObb(getTrolleyObb(rig), worldW, worldH, margin);
      if (finalTrW.px !== 0 || finalTrW.py !== 0) {
        rig.tx += finalTrW.px;
        rig.ty += finalTrW.py;
        syncRigGeometry(rig);
      }
    }

    // Smooth angular velocities for HUD / visual feedback
    rig.tAngularVel = lastTractorOmega;
    rig.trAngularVel = lastTrolleyOmega;
    rig.jackknifeLocked = jackknifeLocked;
    rig.jackknifeWarn = Math.abs(rig.phi) >= RIG.warnHitchAngle;

    const anyHit = hitTractor || hitTrolley;
    if (anyHit) {
      // Gentle damped collision response without wild bouncing or spinning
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
      body: rig.lastCollisionBody,
      impactSpeed,
      impactPoint,
      jackknifeLocked
    };
  }

  /**
   * Check if all 4 corners of an OBB lie inside the rotated parking bay (with margin).
   */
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
      if (outX <= 0 && outY <= 0) {
        insideCount++;
      } else {
        maxDistOut = Math.max(maxDistOut, Math.hypot(outX, outY));
      }
    }
    return {
      inside: insideCount === 4,
      insideCount,
      maxDistOut
    };
  }

  /**
   * Evaluate full tractor-trolley parking alignment & containment.
   * Requires BOTH tractor AND trolley inside bay, aligned, straight hitch, and stationary.
   */
  function evaluateParking(rig, bay) {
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

    // Distance from rig midpoint to bay center in meters
    const midX = (rig.tractorCX + rig.trolleyCX) / 2;
    const midY = (rig.tractorCY + rig.trolleyCY) / 2;
    const distPx = Math.hypot(bay.x - midX, bay.y - midY);
    const distMeters = distPx / RIG.pxPerMeter;

    // Alignment accuracy percentages (0..100)
    const tAlignPct = Math.round(clamp(100 - (tAngleErrDeg / 45) * 100, 0, 100));
    const trAlignPct = Math.round(clamp(100 - (trAngleErrDeg / 45) * 100, 0, 100));

    // Combined parking accuracy (computed from alignment + centering)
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
      (centerScore * 0.30 + tAngleScore * 0.25 + trAngleScore * 0.30 + hitchScore * 0.15) * 100
    );

    const readyToHold = tCheck.inside && trCheck.inside && tAligned && trAligned && hitchAligned;
    const readyToComplete = readyToHold && stationary;

    // Helpful live status message
    let status = "Drive to parking bay";
    let statusKind = "idle"; // idle | partial | align | stop | hold | ok
    if (tCheck.inside && !trCheck.inside) {
      status = "Trolley outside bay!";
      statusKind = "partial";
    } else if (!tCheck.inside && trCheck.inside) {
      status = "Tractor outside bay!";
      statusKind = "partial";
    } else if (tCheck.inside && trCheck.inside) {
      if (!tAligned) {
        status = "Align tractor";
        statusKind = "align";
      } else if (!trAligned) {
        status = "Align trolley";
        statusKind = "align";
      } else if (!hitchAligned) {
        status = "Straighten hitch";
        statusKind = "align";
      } else if (!stationary) {
        status = "Hold brake to stop";
        statusKind = "stop";
      } else {
        status = "Hold steady...";
        statusKind = "hold";
      }
    } else if (distMeters < 6) {
      status = "Entering bay...";
      statusKind = "partial";
    }

    return {
      tractorInside: tCheck.inside,
      trolleyInside: trCheck.inside,
      tractorAligned: tAligned,
      trolleyAligned: trAligned,
      hitchAligned,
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

  /**
   * Simulate a short trajectory preview for the trolley (used by Guide overlay).
   * Predicts where tractor & trolley will swing under the current steering angle!
   */
  function predictTrajectory(rig, direction, durationSec) {
    const ghost = {
      tx: rig.tx,
      ty: rig.ty,
      tAngle: rig.tAngle,
      trAngle: rig.trAngle,
      speed: direction * 55,
      steerAngle: rig.steerAngle
    };
    const steps = 18;
    const subDt = durationSec / steps;
    const trolleyPts = [];
    const tractorPts = [];

    for (let i = 0; i < steps; i++) {
      const omega1 = (ghost.speed / RIG.wheelbase) * Math.tan(ghost.steerAngle);
      const phi = normalizeAngle(ghost.tAngle - ghost.trAngle);
      const omega2 = (ghost.speed * Math.sin(phi) - RIG.hitchOffset * omega1 * Math.cos(phi)) / RIG.drawbarLen;

      const nextT = normalizeAngle(ghost.tAngle + omega1 * subDt);
      let nextTr = normalizeAngle(ghost.trAngle + omega2 * subDt);
      const nextPhi = normalizeAngle(nextT - nextTr);
      if (Math.abs(nextPhi) > RIG.maxHitchAngle) {
        nextTr = normalizeAngle(nextT - Math.sign(nextPhi) * RIG.maxHitchAngle);
      }

      ghost.tAngle = nextT;
      ghost.trAngle = nextTr;
      ghost.tx += Math.cos(ghost.tAngle) * ghost.speed * subDt;
      ghost.ty += Math.sin(ghost.tAngle) * ghost.speed * subDt;

      const hx = ghost.tx - RIG.hitchOffset * Math.cos(ghost.tAngle);
      const hy = ghost.ty - RIG.hitchOffset * Math.sin(ghost.tAngle);
      trolleyPts.push({
        x: hx - (RIG.tongueLen + RIG.trolleyLen) * Math.cos(ghost.trAngle),
        y: hy - (RIG.tongueLen + RIG.trolleyLen) * Math.sin(ghost.trAngle)
      });
      tractorPts.push({
        x: ghost.tx + RIG.tractorFrontOverhang * Math.cos(ghost.tAngle),
        y: ghost.ty + RIG.tractorFrontOverhang * Math.sin(ghost.tAngle)
      });
    }
    return { tractorPts, trolleyPts };
  }

  root.TTPPhysics = {
    RIG,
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
    stepRig,
    evaluateParking,
    predictTrajectory
  };
})(typeof window !== "undefined" ? window : globalThis);
