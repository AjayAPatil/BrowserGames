/* ============================================================================
   JCB Tractor Transport — Dynamic Traffic & Pedestrian System
   - Cars, Bikes, Buses, Trucks, Tractors w/ Trolleys, Auto-Rickshaws, Pedestrians
   - Both directions on main route + cross-street traffic at intersections
   - Obeys traffic lights, maintains safe headway, gentle overtaking when clear
   - Fresh randomized spawn & patterns on every single journey
   ============================================================================ */
(function (root) {
  "use strict";

  const P = root.JCBPhysics;
  const L = root.JCBLevels;

  const VEHICLE_SPECS = {
    car: { len: 56, width: 28, speed: 128, accel: 115, colors: ["#3b82f6", "#ef4444", "#f8fafc", "#64748b", "#eab308", "#10b981"] },
    bike: { len: 30, width: 14, speed: 146, accel: 145, colors: ["#dc2626", "#1d4ed8", "#111827", "#059669", "#f97316"] },
    auto: { len: 42, width: 24, speed: 94, accel: 95, colors: ["#facc15", "#16a34a"] },
    bus: { len: 108, width: 38, speed: 84, accel: 62, colors: ["#e11d48", "#2563eb", "#ea580c", "#15803d"] },
    truck: { len: 96, width: 36, speed: 80, accel: 58, colors: ["#0284c7", "#b45309", "#d97706", "#4b5563"] },
    tractor: { len: 64, width: 32, speed: 68, accel: 55, colors: ["#dc2626", "#16a34a", "#2563eb", "#ea580c"], hasTrolley: true }
  };

  const TYPE_POOL = [
    "car", "car", "car",
    "bike", "bike", "bike",
    "auto", "auto",
    "bus",
    "truck",
    "tractor"
  ];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function isNearPoint(level, dist, laneOffset, px, py, minClear) {
    const s = L.samplePolyline(level.routePts, level.cumLen, dist);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const vx = s.x + nx * laneOffset;
    const vy = s.y + ny * laneOffset;
    return Math.hypot(vx - px, vy - py) < minClear;
  }

  function createTraffic(level, signals, avoidRig) {
    const vehicles = [];
    const pedestrians = [];
    const density = level.trafficDensity || 0.3;
    const roadHalf = level.roadWidth * 0.5;
    const laneOffset = Math.max(36, roadHalf * 0.48);
    const avoidX = avoidRig ? avoidRig.tx : (level.spawn ? level.spawn.x : 0);
    const avoidY = avoidRig ? avoidRig.ty : (level.spawn ? level.spawn.y : 0);

    // Main route traffic (both directions: +1 outbound, -1 oncoming)
    const countMain = Math.max(3, Math.round((level.totalRouteLength / 420) * (0.55 + density * 1.15)));
    for (let i = 0; i < countMain; i++) {
      const type = pick(TYPE_POOL);
      const spec = VEHICLE_SPECS[type];
      const dir = i % 2 === 0 ? -1 : 1;
      // Keep starting digging yard & player vicinity clear on spawn
      const minD = 340;
      const maxD = Math.max(minD + 220, level.totalRouteLength - 280);
      let dist = minD + ((i + rand(0.15, 0.85)) / countMain) * (maxD - minD);
      const lo = dir === 1 ? laneOffset : -laneOffset;
      for (let tries = 0; tries < 6; tries++) {
        const tooCloseToPlayer = isNearPoint(level, dist, lo, avoidX, avoidY, 340);
        const tooCloseToOther = vehicles.some((o) => !o.isCross && o.dir === dir && Math.abs(o.dist - dist) < 165);
        if (!tooCloseToPlayer && !tooCloseToOther) break;
        dist = rand(minD, maxD);
      }
      const color = pick(spec.colors);
      const baseSpeed = spec.speed * rand(0.86, 1.12);

      const v = {
        id: "tv_" + i,
        kind: type,
        isCross: false,
        dir,
        dist,
        laneOffset: lo,
        targetLaneOffset: lo,
        overtakeTimer: 0,
        len: spec.len,
        width: spec.width,
        maxSpeed: baseSpeed,
        speed: baseSpeed * rand(0.5, 0.9),
        accel: spec.accel,
        color,
        hasTrolley: Boolean(spec.hasTrolley),
        trolleyLoaded: Math.random() > 0.4,
        wheelSpin: 0,
        x: 0,
        y: 0,
        angle: 0,
        trAngle: 0,
        trX: 0,
        trY: 0,
        braking: false,
        signalState: "none",
        waitTimer: 0,
        hornCooldown: 0,
        bumpFreeze: 0,
        onPlayerBump: null
      };
      v.onPlayerBump = () => {
        v.speed = 0;
        v.bumpFreeze = 1.4;
      };
      placeMainVehicle(v, level);
      vehicles.push(v);
    }

    // Cross-street traffic at intersections
    for (let i = 0; i < signals.length; i++) {
      const ix = signals[i].ix;
      const crossCount = density >= 0.65 ? 3 : 2;
      for (let c = 0; c < crossCount; c++) {
        const type = pick(["car", "bike", "auto", "truck", "car", "bike"]);
        const spec = VEHICLE_SPECS[type];
        const dir = c % 2 === 0 ? 1 : -1;
        const pos = dir === 1 ? rand(-ix.crossLen * 0.85, -ix.stopOffset - 40) : rand(ix.stopOffset + 40, ix.crossLen * 0.85);
        const cv = {
          id: `cx_${i}_${c}`,
          kind: type,
          isCross: true,
          ixIdx: i,
          dir,
          crossPos: pos,
          crossLane: dir === 1 ? -ix.crossWidth * 0.24 : ix.crossWidth * 0.24,
          len: spec.len,
          width: spec.width,
          maxSpeed: spec.speed * rand(0.75, 0.98),
          speed: spec.speed * 0.4,
          accel: spec.accel,
          color: pick(spec.colors),
          hasTrolley: false,
          x: 0,
          y: 0,
          angle: 0,
          braking: false,
          bumpFreeze: 0,
          onPlayerBump: null
        };
        cv.onPlayerBump = () => {
          cv.speed = 0;
          cv.bumpFreeze = 1.4;
        };
        placeCrossVehicle(cv, ix);
        vehicles.push(cv);
      }

      // Pedestrians near crosswalks in town / village / highway zones
      if (i % 2 === 0 || level.env.id === "small_town" || level.env.id === "village") {
        const side = Math.random() > 0.5 ? 1 : -1;
        pedestrians.push({
          ixIdx: i,
          side,
          phase: rand(-1, 1),
          dir: Math.random() > 0.5 ? 1 : -1,
          speed: rand(26, 38),
          shirt: pick(["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899"]),
          walkAnim: rand(0, 6.28),
          x: 0,
          y: 0,
          angle: 0
        });
      }
    }

    // Extra roadside pedestrians along shoulders
    const roadPeds = Math.min(8, 2 + Math.floor(level.id / 8));
    for (let i = 0; i < roadPeds; i++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      pedestrians.push({
        isRoadside: true,
        dist: rand(350, Math.max(450, level.totalRouteLength - 350)),
        offset: side * (roadHalf + rand(16, 28)),
        dir: side,
        speed: rand(22, 32),
        shirt: pick(["#f97316", "#06b6d4", "#eab308", "#e11d48", "#6366f1"]),
        walkAnim: rand(0, 6.28),
        x: 0,
        y: 0,
        angle: 0
      });
    }

    return { vehicles, pedestrians };
  }

  function placeMainVehicle(v, level) {
    const s = L.samplePolyline(level.routePts, level.cumLen, v.dist);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    v.x = s.x + nx * v.laneOffset;
    v.y = s.y + ny * v.laneOffset;
    v.angle = v.dir === 1 ? s.angle : P.normalizeAngle(s.angle + Math.PI);

    if (v.hasTrolley) {
      // Sample trolley position behind tractor along route for smooth curved articulation
      const trDist = P.clamp(v.dist - v.dir * 72, 0, level.totalRouteLength);
      const ts = L.samplePolyline(level.routePts, level.cumLen, trDist);
      const tnx = -Math.sin(ts.angle);
      const tny = Math.cos(ts.angle);
      const tx = ts.x + tnx * v.laneOffset;
      const ty = ts.y + tny * v.laneOffset;
      v.trAngle = Math.atan2(v.y - ty, v.x - tx);
      v.trX = v.x - Math.cos(v.trAngle) * 68;
      v.trY = v.y - Math.sin(v.trAngle) * 68;
    }
  }

  function placeCrossVehicle(v, ix) {
    const crossDirX = -ix.mainDirY;
    const crossDirY = ix.mainDirX;
    const laneX = ix.mainDirX * v.crossLane;
    const laneY = ix.mainDirY * v.crossLane;
    v.x = ix.x + crossDirX * v.crossPos + laneX;
    v.y = ix.y + crossDirY * v.crossPos + laneY;
    v.angle = Math.atan2(crossDirY * v.dir, crossDirX * v.dir);
  }

  function stepTraffic(traffic, level, signals, rig, dt, callbacks, convoy) {
    const vehicles = traffic.vehicles;
    const cb = callbacks || {};
    const convoyList = convoy || [];
    const roadHalf = level.roadWidth * 0.5;
    const baseLane = Math.max(36, roadHalf * 0.48);

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.hornCooldown > 0) v.hornCooldown -= dt;
      if (v.bumpFreeze > 0) {
        v.bumpFreeze -= dt;
        v.speed = 0;
        v.braking = true;
        continue;
      }

      if (!v.isCross) {
        let mustStop = false;
        let targetSpeed = v.maxSpeed;
        let nearIntersection = false;
        v.signalState = "green";

        // 1. Obey traffic signals on main route (Red: Stop, Yellow: Slow & prepare to stop, Green: Move)
        for (let k = 0; k < signals.length; k++) {
          const s = signals[k];
          const ix = s.ix;
          const dx = v.x - ix.x;
          const dy = v.y - ix.y;
          const along = dx * ix.mainDirX + dy * ix.mainDirY;
          const perp = Math.abs(-dx * ix.mainDirY + dy * ix.mainDirX);
          if (perp > roadHalf + 26) continue;
          if (Math.abs(along) < ix.stopOffset + 185) nearIntersection = true;
          if (s.mainState === "green") continue;

          const sign = along * v.dir;
          if (sign < -ix.stopOffset + 12 && sign > -ix.stopOffset - 175) {
            const distToStop = (-ix.stopOffset) - sign;
            v.signalState = s.mainState;
            if (s.mainState === "red") {
              if (distToStop <= 26) mustStop = true;
              else targetSpeed = Math.min(targetSpeed, Math.max(0, (distToStop - 14) * 0.95));
            } else if (s.mainState === "yellow") {
              // Yellow: slow down & stop if still safely behind stop line
              if (distToStop > 18 && distToStop < 110) {
                targetSpeed = Math.min(targetSpeed, Math.max(0, (distToStop - 12) * 0.72));
                if (distToStop < 32 && v.speed < 75) mustStop = true;
              }
            }
            break;
          }
        }

        // 2. Yield to player tractor+trolley if directly ahead
        const pdx = rig.tractorCX - v.x;
        const pdy = rig.tractorCY - v.y;
        const pDist = Math.hypot(pdx, pdy);
        const fwdX = Math.cos(v.angle);
        const fwdY = Math.sin(v.angle);
        const pAhead = pdx * fwdX + pdy * fwdY;
        const pPerp = Math.abs(-pdx * fwdY + pdy * fwdX);
        if (pAhead > 0 && pAhead < v.len * 0.5 + 125 && pPerp < (v.width + 44) * 0.68) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, rig.speed * (v.dir === 1 ? 0.85 : 0)));
          if (pAhead < v.len * 0.5 + 82) {
            mustStop = true;
            if (pDist < 120 && v.hornCooldown <= 0 && Math.random() < dt * 0.45) {
              v.hornCooldown = 6.0;
              if (cb.onHorn) cb.onHorn(v.kind);
            }
          }
        }
        // Also yield to player trolley behind tractor
        const ptdx = rig.trolleyCX - v.x;
        const ptdy = rig.trolleyCY - v.y;
        const ptAhead = ptdx * fwdX + ptdy * fwdY;
        const ptPerp = Math.abs(-ptdx * fwdY + ptdy * fwdX);
        if (ptAhead > 0 && ptAhead < v.len * 0.5 + 82 && ptPerp < (v.width + 46) * 0.68) {
          mustStop = true;
        }

        // 3. Safe headway against other main vehicles + convoy tractors
        let blocker = null;
        let oncomingClear = true;
        for (let j = 0; j < vehicles.length; j++) {
          if (i === j) continue;
          const o = vehicles[j];
          const odx = o.x - v.x;
          const ody = o.y - v.y;
          const ahead = odx * fwdX + ody * fwdY;
          const perp = Math.abs(-odx * fwdY + ody * fwdX);
          if (!o.isCross && o.dir !== v.dir && ahead > -70 && ahead < 320) {
            oncomingClear = false;
          }
          const minBuf = (v.len + o.len) * 0.5 + 38;
          if (ahead > 0 && ahead < minBuf + 56 && perp < (v.width + o.width) * 0.60) {
            blocker = o;
            if (ahead < minBuf) mustStop = true;
            else targetSpeed = Math.min(targetSpeed, Math.max(0, o.speed * 0.90));
          }
        }
        for (let j = 0; j < convoyList.length; j++) {
          const npc = convoyList[j];
          const odx = npc.x - v.x;
          const ody = npc.y - v.y;
          const ahead = odx * fwdX + ody * fwdY;
          const perp = Math.abs(-odx * fwdY + ody * fwdX);
          if (npc.dir !== v.dir && ahead > -70 && ahead < 320) oncomingClear = false;
          if (ahead > 0 && ahead < (v.len + npc.len) * 0.5 + 62 && perp < (v.width + npc.width) * 0.65) {
            mustStop = true;
          }
        }

        // Safe overtaking only away from intersections, with clear oncoming lane & fast vehicle
        if (
          blocker &&
          !nearIntersection &&
          (v.kind === "car" || v.kind === "bike") &&
          oncomingClear &&
          blocker.speed < v.maxSpeed * 0.72 &&
          !mustStop &&
          v.overtakeTimer <= 0
        ) {
          v.targetLaneOffset = v.dir === 1 ? baseLane * 0.22 : -baseLane * 0.22;
          v.overtakeTimer = 2.8;
        } else if (v.overtakeTimer > 0) {
          v.overtakeTimer -= dt;
          if (v.overtakeTimer <= 0 || nearIntersection) {
            v.targetLaneOffset = v.dir === 1 ? baseLane : -baseLane;
          }
        } else {
          v.targetLaneOffset = v.dir === 1 ? baseLane : -baseLane;
        }

        // Smooth lateral lane transition
        v.laneOffset += (v.targetLaneOffset - v.laneOffset) * Math.min(1, dt * 3.2);

        if (mustStop) {
          v.speed = Math.max(0, v.speed - 220 * dt);
          v.braking = true;
          v.waitTimer += dt;
        } else if (v.speed < targetSpeed) {
          v.speed = Math.min(targetSpeed, v.speed + v.accel * dt);
          v.braking = false;
          v.waitTimer = 0;
        } else {
          v.speed = Math.max(targetSpeed, v.speed - 145 * dt);
          v.braking = v.speed > targetSpeed + 8;
        }

        v.dist += v.dir * v.speed * dt;
        v.wheelSpin += v.speed * dt * 0.08;
        // Wrap smoothly keeping ends outside digging/target yards AND never directly in front of player
        const minD = 240;
        const maxD = Math.max(minD + 220, level.totalRouteLength - 240);
        if (v.dir === 1 && v.dist > maxD) {
          const cand = minD;
          if (!isNearPoint(level, cand, v.laneOffset, rig.tx, rig.ty, 300)) {
            v.dist = cand;
            v.speed = v.maxSpeed * 0.65;
          } else {
            v.dist = maxD;
            v.speed = 0;
          }
        } else if (v.dir === -1 && v.dist < minD) {
          const cand = maxD;
          if (!isNearPoint(level, cand, v.laneOffset, rig.tx, rig.ty, 300)) {
            v.dist = cand;
            v.speed = v.maxSpeed * 0.65;
          } else {
            v.dist = minD;
            v.speed = 0;
          }
        }
        placeMainVehicle(v, level);
      } else {
        // Cross-street traffic obeying crossState (Red: Stop, Yellow: Slow/Stop, Green: Go)
        const s = signals[v.ixIdx];
        const ix = s.ix;
        let mustStop = false;
        let targetSpeed = v.maxSpeed;
        const posSigned = v.crossPos * v.dir;
        if (s.crossState !== "green" && posSigned < -ix.stopOffset + 12 && posSigned > -ix.stopOffset - 135) {
          const dStop = (-ix.stopOffset) - posSigned;
          if (s.crossState === "red" || (s.crossState === "yellow" && dStop > 18)) {
            if (dStop <= 24) mustStop = true;
            else targetSpeed = Math.min(targetSpeed, Math.max(0, (dStop - 10) * 0.85));
          }
        }
        // Yield if player or convoy tractor is inside intersection box
        const pInBox = Math.hypot(rig.tractorCX - ix.x, rig.tractorCY - ix.y) < ix.crossWidth * 0.95;
        const cInBox = convoyList.some((n) => Math.hypot(n.x - ix.x, n.y - ix.y) < ix.crossWidth * 0.95);
        if ((pInBox || cInBox) && posSigned < -ix.stopOffset + 18 && posSigned > -ix.stopOffset - 95) {
          mustStop = true;
        }
        // Headway with other cross vehicles
        for (let j = 0; j < vehicles.length; j++) {
          if (i === j) continue;
          const o = vehicles[j];
          if (!o.isCross || o.ixIdx !== v.ixIdx || o.dir !== v.dir) continue;
          const gap = (o.crossPos - v.crossPos) * v.dir;
          if (gap > 0 && gap < (v.len + o.len) * 0.5 + 48) {
            mustStop = true;
            break;
          }
        }
        if (mustStop) {
          v.speed = Math.max(0, v.speed - 200 * dt);
          v.braking = true;
        } else if (v.speed < targetSpeed) {
          v.speed = Math.min(targetSpeed, v.speed + v.accel * dt);
          v.braking = false;
        } else {
          v.speed = Math.max(targetSpeed, v.speed - 140 * dt);
          v.braking = v.speed > targetSpeed + 8;
        }
        v.crossPos += v.dir * v.speed * dt;
        if (Math.abs(v.crossPos) > ix.crossLen) {
          v.crossPos = -v.dir * ix.crossLen * 0.95;
          v.speed = v.maxSpeed * 0.65;
        }
        placeCrossVehicle(v, ix);
      }
    }

    // Update pedestrians
    const peds = traffic.pedestrians;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (p.isRoadside) {
        p.dist += p.dir * p.speed * dt;
        const minD = 300;
        const maxD = Math.max(400, level.totalRouteLength - 300);
        if (p.dist > maxD) p.dir = -1;
        if (p.dist < minD) p.dir = 1;
        p.walkAnim += dt * 7;
        const s = L.samplePolyline(level.routePts, level.cumLen, p.dist);
        const nx = -Math.sin(s.angle);
        const ny = Math.cos(s.angle);
        p.x = s.x + nx * p.offset;
        p.y = s.y + ny * p.offset;
        p.angle = p.dir > 0 ? s.angle : s.angle + Math.PI;
      } else {
        const s = signals[p.ixIdx];
        const ix = s.ix;
        const crossDirX = -ix.mainDirY;
        const crossDirY = ix.mainDirX;
        // Walk across crosswalk when main light is RED (safe for pedestrians)
        const canCross = s.mainState === "red" || Math.abs(p.phase) > 0.72;
        if (canCross) {
          p.phase += p.dir * (dt * 0.38);
          p.walkAnim += dt * 7.5;
          if (p.phase > 1) { p.phase = 1; p.dir = -1; }
          if (p.phase < -1) { p.phase = -1; p.dir = 1; }
        }
        const cwOffset = p.side * (ix.crossWidth * 0.5 + 16);
        const span = roadHalf + 24;
        p.x = ix.x + ix.mainDirX * cwOffset + crossDirX * (p.phase * span);
        p.y = ix.y + ix.mainDirY * cwOffset + crossDirY * (p.phase * span);
        p.angle = Math.atan2(crossDirY * p.dir, crossDirX * p.dir);
      }
    }
  }

  root.JCBTraffic = {
    VEHICLE_SPECS,
    createTraffic,
    stepTraffic
  };
})(window);
