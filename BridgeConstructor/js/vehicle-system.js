/* ============================================================================
   Bridge Constructor — Vehicle System
   Handles 8 vehicle types, multi-vehicle queues, road-deck contact tracking,
   front/rear axle load distribution onto bridge nodes, pitch/slope following,
   freefall physics when support collapses, and arrival / splash detection.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  function createVehicleQueue(vehicleDefs, level) {
    const startX = (level.leftBankX !== undefined ? level.leftBankX : -6) - 2.6;
    const startY = level.leftBankY !== undefined ? level.leftBankY : 0;
    const list = [];
    let spawnDelay = 0.25;

    vehicleDefs.forEach((def, idx) => {
      const id = typeof def === "string" ? def : def.type;
      const spec = BC.VEHICLES[id] || BC.VEHICLES.smallCar;
      const weightOverride = typeof def === "object" && Number.isFinite(def.weightTonnes) ? def.weightTonnes : spec.weightTonnes;
      list.push({
        id: "v" + (idx + 1),
        spec,
        weightTonnes: weightOverride,
        weightKN: weightOverride * BC.GRAVITY,
        x: startX,
        y: startY + spec.wheelRadius,
        vx: 0,
        vy: 0,
        angle: 0,
        angVel: 0,
        wheelSpin: 0,
        spawnAt: spawnDelay,
        spawned: false,
        state: "waiting", // waiting | driving | falling | splashed | crashed | arrived
        frontWheel: { x: startX + spec.wheelbase / 2, y: startY, member: null, t: 0, grounded: true },
        rearWheel: { x: startX - spec.wheelbase / 2, y: startY, member: null, t: 0, grounded: true },
        airTime: 0,
        currentLoadRatio: 0
      });
      // Space multiple vehicles realistically apart
      spawnDelay += Math.max(2.6, (spec.bodyLength + 3.2) / Math.max(1.5, spec.speed));
    });

    return list;
  }

  /**
   * Finds the highest drivable road surface directly under world coordinate x
   * near reference height refY. Checks left/right bank decks and unbroken road members.
   */
  function sampleRoadSurface(x, refY, roadSegments, level, nodeById) {
    const leftX = level.leftBankX;
    const leftY = level.leftBankY;
    const rightX = level.rightBankX;
    const rightY = level.rightBankY;

    let best = null;
    const maxDropTolerance = 1.6;
    const maxStepUp = 1.25;

    // Left bank flat approach road
    if (x <= leftX + 0.06) {
      const dy = leftY - refY;
      if (dy <= maxStepUp && dy >= -maxDropTolerance) {
        best = { y: leftY, slope: 0, member: null, t: 0, isBank: true, side: "left" };
      }
    }

    // Right bank flat destination road
    if (x >= rightX - 0.06) {
      const dy = rightY - refY;
      if (dy <= maxStepUp && dy >= -maxDropTolerance) {
        if (!best || rightY > best.y) {
          best = { y: rightY, slope: 0, member: null, t: 0, isBank: true, side: "right" };
        }
      }
    }

    // Unbroken bridge road members
    for (let i = 0; i < roadSegments.length; i++) {
      const m = roadSegments[i];
      if (m.broken) continue;
      const na = nodeById.get(m.a);
      const nb = nodeById.get(m.b);
      if (!na || !nb) continue;

      const minX = Math.min(na.x, nb.x) - 0.08;
      const maxX = Math.max(na.x, nb.x) + 0.08;
      if (x < minX || x > maxX) continue;

      const dx = nb.x - na.x;
      if (Math.abs(dx) < 0.05) continue; // vertical road segment isn't drivable
      let t = (x - na.x) / dx;
      t = Math.max(0, Math.min(1, t));
      const sy = na.y + (nb.y - na.y) * t;
      const dy = sy - refY;
      if (dy > maxStepUp || dy < -maxDropTolerance) continue;

      // Prefer surface closest to wheel's current height (slightly favoring higher deck)
      const slope = (nb.y - na.y) / dx;
      if (!best || Math.abs(sy - refY) < Math.abs(best.y - refY) - 0.02) {
        best = { y: sy, slope, member: m, t, isBank: false };
      }
    }

    return best;
  }

  /**
   * Computes axle load force vectors (in kN) applied by all active vehicles
   * to the bridge nodes beneath their wheels.
   */
  function applyVehicleLoads(vehicles, roadSegments, level, nodeById) {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.spawned || v.state !== "driving") continue;

      const halfWb = v.spec.wheelbase * 0.5;
      const fx = v.x + Math.cos(v.angle) * halfWb;
      const rx = v.x - Math.cos(v.angle) * halfWb;

      const frontSurf = sampleRoadSurface(fx, v.frontWheel.y, roadSegments, level, nodeById);
      const rearSurf = sampleRoadSurface(rx, v.rearWheel.y, roadSegments, level, nodeById);

      // Weight split between front & rear axles
      const frontW = v.weightKN * v.spec.frontLoadBias;
      const rearW = v.weightKN * (1 - v.spec.frontLoadBias);

      if (frontSurf && frontSurf.member) {
        const na = nodeById.get(frontSurf.member.a);
        const nb = nodeById.get(frontSurf.member.b);
        if (na && nb) {
          const t = frontSurf.t;
          na.extFy -= frontW * (1 - t);
          nb.extFy -= frontW * t;
          // Slight longitudinal braking/traction force while climbing
          const drag = frontW * Math.sin(v.angle) * 0.12;
          na.extFx -= drag * (1 - t);
          nb.extFx -= drag * t;
        }
      }

      if (rearSurf && rearSurf.member) {
        const na = nodeById.get(rearSurf.member.a);
        const nb = nodeById.get(rearSurf.member.b);
        if (na && nb) {
          const t = rearSurf.t;
          na.extFy -= rearW * (1 - t);
          nb.extFy -= rearW * t;
        }
      }
    }
  }

  /**
   * Advances vehicle kinematics by dt seconds.
   * Returns event array (e.g. { type: "arrived"|"splashed"|"crashed", vehicle }).
   */
  function stepVehicles(vehicles, simTime, dt, roadSegments, level, nodeById) {
    const events = [];
    const finishX = (level.rightBankX !== undefined ? level.rightBankX : 6) + 2.8;
    const waterY = Number.isFinite(level.waterLevel) ? level.waterLevel : null;
    const canyonFloorY = Number.isFinite(level.canyonFloorY) ? level.canyonFloorY : -10;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.spawned) {
        if (simTime >= v.spawnAt) {
          v.spawned = true;
          v.state = "driving";
          v.vx = v.spec.speed * 0.6;
        } else {
          continue;
        }
      }

      if (v.state === "arrived" || v.state === "splashed" || v.state === "crashed") {
        // Gentle settle in water for splashed vehicles
        if (v.state === "splashed" && waterY !== null) {
          v.y += (waterY - 0.55 - v.y) * Math.min(1, dt * 1.4);
          v.angle += (0.28 - v.angle) * Math.min(1, dt * 1.1);
        }
        continue;
      }

      if (v.state === "driving") {
        const halfWb = v.spec.wheelbase * 0.5;
        const fx = v.x + Math.cos(v.angle) * halfWb;
        const rx = v.x - Math.cos(v.angle) * halfWb;

        const frontSurf = sampleRoadSurface(fx, v.frontWheel.y, roadSegments, level, nodeById);
        const rearSurf = sampleRoadSurface(rx, v.rearWheel.y, roadSegments, level, nodeById);

        v.frontWheel.grounded = Boolean(frontSurf);
        v.rearWheel.grounded = Boolean(rearSurf);
        v.frontWheel.member = frontSurf ? frontSurf.member : null;
        v.rearWheel.member = rearSurf ? rearSurf.member : null;

        if (!frontSurf && !rearSurf) {
          // Completely unsupported — drop into freefall!
          v.state = "falling";
          v.angVel = (v.vx >= 0 ? -1.4 : 1.0);
          continue;
        }

        // If front wheel drops off a gap while rear is still on bank/deck, tip forward
        if (!frontSurf && rearSurf) {
          v.airTime += dt;
          v.angle = Math.max(-1.1, v.angle - 1.6 * dt);
          v.vy -= BC.GRAVITY * dt * 0.55;
          v.y += v.vy * dt;
          v.x += v.vx * dt;
          if (v.airTime > 0.24 || v.angle < -0.5) {
            v.state = "falling";
            v.angVel = -1.8;
          }
          continue;
        }

        if (frontSurf && !rearSurf) {
          // Rear wheel dangling over edge; allow brief climb onto deck before dropping
          v.frontWheel.y = frontSurf.y;
          const targetAngle = Math.min(0.65, Math.atan(frontSurf.slope));
          v.angle += (targetAngle - v.angle) * Math.min(1, dt * 8);
          v.y = frontSurf.y + v.spec.wheelRadius - Math.sin(v.angle) * halfWb;
          v.airTime += dt * 0.5;
        } else {
          // Both wheels supported!
          v.airTime = 0;
          v.frontWheel.y = frontSurf.y;
          v.rearWheel.y = rearSurf.y;
          const targetY = (frontSurf.y + rearSurf.y) * 0.5 + v.spec.wheelRadius;
          const targetAngle = Math.max(-0.85, Math.min(0.85, Math.atan2(frontSurf.y - rearSurf.y, Math.max(0.2, fx - rx))));
          v.y += (targetY - v.y) * Math.min(1, dt * 20);
          v.angle += (targetAngle - v.angle) * Math.min(1, dt * 14);
          v.vy = 0;
        }

        // Slope affects target speed slightly (slower uphill, faster downhill)
        const slopeFactor = Math.max(0.45, Math.min(1.25, 1 - Math.sin(v.angle) * 0.75));
        const targetSpeed = v.spec.speed * slopeFactor;
        v.vx += (targetSpeed - v.vx) * Math.min(1, dt * 2.8);

        // If slope is way too steep (deck collapsed into steep ramp), stall & fall
        if (Math.abs(v.angle) > 0.92) {
          v.state = "falling";
          v.angVel = v.angle > 0 ? 1.2 : -1.8;
          continue;
        }

        v.x += v.vx * Math.cos(v.angle) * dt;
        v.wheelSpin += (v.vx / Math.max(0.2, v.spec.wheelRadius)) * dt;

        // Check if vehicle fell below water or canyon floor even while clinging to a falling deck
        if (waterY !== null && v.y < waterY + 0.15) {
          v.state = "splashed";
          events.push({ type: "splashed", vehicle: v, x: v.x, y: waterY });
          continue;
        }
        if (v.y < canyonFloorY + 0.4) {
          v.state = "crashed";
          events.push({ type: "crashed", vehicle: v, x: v.x, y: v.y });
          continue;
        }

        // Check arrival at destination
        if (v.x >= finishX) {
          v.state = "arrived";
          events.push({ type: "arrived", vehicle: v, x: v.x, y: v.y });
        }
      } else if (v.state === "falling") {
        v.vy -= BC.GRAVITY * dt;
        v.x += v.vx * dt * 0.65;
        v.y += v.vy * dt;
        v.angle += v.angVel * dt;
        v.wheelSpin += 2.0 * dt;

        if (waterY !== null && v.y <= waterY + 0.05) {
          v.state = "splashed";
          v.vx *= 0.2;
          v.vy = 0;
          events.push({ type: "splashed", vehicle: v, x: v.x, y: waterY });
        } else if (v.y <= canyonFloorY + 0.4) {
          v.state = "crashed";
          v.vx = 0;
          v.vy = 0;
          events.push({ type: "crashed", vehicle: v, x: v.x, y: canyonFloorY + 0.4 });
        }
      }
    }

    return events;
  }

  BC.vehicles = {
    createVehicleQueue,
    sampleRoadSurface,
    applyVehicleLoads,
    stepVehicles
  };
})(window);
