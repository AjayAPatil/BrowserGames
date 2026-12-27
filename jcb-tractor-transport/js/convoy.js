/* ============================================================================
   JCB Tractor Transport — NPC Tractor Convoy AI
   - 1 to 5 NPC tractors with articulated trolleys following the EXACT route
   - Maintains safe spacing from player and each other
   - Obeys traffic signals, brakes smoothly, avoids unnecessary collisions
   - Shows visible soil loads on outbound trips and empty trolleys on return
   ============================================================================ */
(function (root) {
  "use strict";

  const P = root.JCBPhysics;
  const L = root.JCBLevels;

  const CONVOY_COLORS = [
    { body: "#16a34a", roof: "#facc15", name: "Green Farm" },
    { body: "#2563eb", roof: "#f8fafc", name: "Blue Hauler" },
    { body: "#d97706", roof: "#fde68a", name: "Amber Rig" },
    { body: "#7c3aed", roof: "#e9d5ff", name: "Field Express" },
    { body: "#0d9488", roof: "#ccfbf1", name: "Canal Crew" }
  ];

  const BEHAVIORS = [
    { id: "normal", label: "FOLLOW", speed: 92, safeGap: 175, stopChance: false },
    { id: "slow", label: "SLOW", speed: 68, safeGap: 185, stopChance: false },
    { id: "fast", label: "FAST", speed: 112, safeGap: 165, stopChance: false },
    { id: "occasional_stop", label: "STOP-GO", speed: 84, safeGap: 180, stopChance: true },
    { id: "long_distance", label: "WIDE GAP", speed: 88, safeGap: 270, stopChance: false }
  ];

  function createConvoy(level) {
    const count = Math.max(2, Math.min(5, level.convoyCount || 2));
    const convoy = [];
    const totalLen = level.totalRouteLength;
    const roadHalf = level.roadWidth * 0.5;
    const laneOffset = Math.max(36, roadHalf * 0.44);

    for (let i = 0; i < count; i++) {
      const palette = CONVOY_COLORS[i % CONVOY_COLORS.length];
      const beh = BEHAVIORS[i % BEHAVIORS.length];
      // Guarantee non-overlapping spacing >= 230px along route in same direction
      const usableSpan = Math.max(240, totalLen - 580);
      const step = count > 1 ? Math.max(230, usableSpan / count) : 0;
      const startDist = Math.min(totalLen - 240, 340 + i * step);
      const goingOut = i % 2 === 0 || i < 2;
      const npc = {
        id: "npc_" + (i + 1),
        kind: "convoy",
        behavior: beh.id,
        behaviorLabel: beh.label,
        label: `Convoy #${i + 1}`,
        color: palette.body,
        roofColor: palette.roof,
        dist: startDist,
        dir: goingOut ? 1 : -1,
        laneOffset: goingOut ? laneOffset : -laneOffset,
        len: 68,
        width: 34,
        maxSpeed: beh.speed,
        safeGap: beh.safeGap,
        speed: 0,
        steerAngle: 0,
        loaded: goingOut,
        loadAmount: goingOut ? 100 : 0,
        x: 0,
        y: 0,
        angle: 0,
        trX: 0,
        trY: 0,
        trAngle: 0,
        braking: false,
        wheelSpin: 0,
        trolleyWheelSpin: 0,
        stopTimer: 0,
        pauseCooldown: beh.stopChance ? 10 + i * 3 : 999,
        stuckTimer: 0,
        hazardBlink: false,
        onPlayerBump: null
      };
      npc.onPlayerBump = () => {
        npc.speed = 0;
        npc.stopTimer = 1.2;
      };
      placeConvoyTractor(npc, level);
      convoy.push(npc);
    }
    return convoy;
  }

  function placeConvoyTractor(npc, level) {
    const s = L.samplePolyline(level.routePts, level.cumLen, npc.dist);
    const sAhead = L.samplePolyline(level.routePts, level.cumLen, P.clamp(npc.dist + npc.dir * 55, 0, level.totalRouteLength));
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    npc.x = s.x + nx * npc.laneOffset;
    npc.y = s.y + ny * npc.laneOffset;
    npc.angle = npc.dir === 1 ? s.angle : P.normalizeAngle(s.angle + Math.PI);
    const angAhead = npc.dir === 1 ? sAhead.angle : P.normalizeAngle(sAhead.angle + Math.PI);
    npc.steerAngle = P.clamp(P.normalizeAngle(angAhead - npc.angle) * 1.4, -0.45, 0.45);

    // Exact trailer position trailing along the route behind the NPC tractor
    const trDist = P.clamp(npc.dist - npc.dir * 74, 0, level.totalRouteLength);
    const ts = L.samplePolyline(level.routePts, level.cumLen, trDist);
    const tnx = -Math.sin(ts.angle);
    const tny = Math.cos(ts.angle);
    const rearX = ts.x + tnx * npc.laneOffset;
    const rearY = ts.y + tny * npc.laneOffset;
    npc.trAngle = Math.atan2(npc.y - rearY, npc.x - rearX);
    npc.trX = npc.x - Math.cos(npc.trAngle) * 70;
    npc.trY = npc.y - Math.sin(npc.trAngle) * 70;
  }

  function stepConvoy(convoy, level, signals, rig, trafficVehicles, stage, dt) {
    const totalLen = level.totalRouteLength;
    const roadHalf = level.roadWidth * 0.5;
    const laneOffset = Math.max(36, roadHalf * 0.44);
    const playerFollowDir = stage === "return_to_dig" ? -1 : 1;

    for (let i = 0; i < convoy.length; i++) {
      const npc = convoy[i];
      if (npc.stopTimer > 0) {
        npc.stopTimer -= dt;
        npc.speed = 0;
        npc.braking = true;
        npc.hazardBlink = true;
        continue;
      }
      npc.hazardBlink = false;

      // Occasional stop behavior
      if (npc.behavior === "occasional_stop") {
        npc.pauseCooldown -= dt;
        if (npc.pauseCooldown <= 0 && npc.speed > 20) {
          npc.pauseCooldown = 16 + Math.random() * 10;
          npc.stopTimer = 2.6 + Math.random() * 1.4;
          npc.speed = 0;
          npc.braking = true;
          npc.hazardBlink = true;
          continue;
        }
      }

      let mustStop = false;
      let atRedLight = false;
      let targetSpeed = npc.maxSpeed;

      // Convoy escort behaviour: NPC #1 matches player's stage direction during driving stages
      if (i === 0 && (stage === "drive_to_site" || stage === "return_to_dig")) {
        const playerProj = P.projectOntoRoute(rig.tractorCX, rig.tractorCY, level.routePts, level.cumLen);
        const gapToPlayer = (playerProj.distAlong - npc.dist) * npc.dir;
        if (npc.dir === playerFollowDir) {
          if (gapToPlayer > 240 && gapToPlayer < 720) {
            targetSpeed = Math.min(npc.maxSpeed + 26, Math.max(70, Math.abs(rig.speed) * 1.08));
          } else if (gapToPlayer > 0 && gapToPlayer < npc.safeGap) {
            targetSpeed = Math.max(0, Math.abs(rig.speed) * 0.72);
            if (gapToPlayer < 126) mustStop = true;
          }
        }
      }

      // Obey traffic lights (Red: stop, Yellow: slow down & stop before line)
      for (let k = 0; k < signals.length; k++) {
        const s = signals[k];
        if (s.mainState === "green") continue;
        const ix = s.ix;
        const dx = npc.x - ix.x;
        const dy = npc.y - ix.y;
        const along = dx * ix.mainDirX + dy * ix.mainDirY;
        const perp = Math.abs(-dx * ix.mainDirY + dy * ix.mainDirX);
        if (perp > roadHalf + 24) continue;
        const sign = along * npc.dir;
        if (sign < -ix.stopOffset + 12 && sign > -ix.stopOffset - 155) {
          const distStop = (-ix.stopOffset) - sign;
          if (s.mainState === "red") {
            atRedLight = true;
            if (distStop <= 26) mustStop = true;
            else targetSpeed = Math.min(targetSpeed, Math.max(0, (distStop - 12) * 0.9));
          } else if (s.mainState === "yellow" && distStop > 20) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (distStop - 12) * 0.7));
          }
          break;
        }
      }

      const fwdX = Math.cos(npc.angle);
      const fwdY = Math.sin(npc.angle);

      // Avoid colliding with player tractor or trolley
      const pGap = (rig.tractorCX - npc.x) * fwdX + (rig.tractorCY - npc.y) * fwdY;
      const pPerp = Math.abs(-(rig.tractorCX - npc.x) * fwdY + (rig.tractorCY - npc.y) * fwdX);
      if (pGap > 0 && pGap < npc.safeGap - 12 && pPerp < 58) {
        if (pGap < 130) mustStop = true;
        else targetSpeed = Math.min(targetSpeed, Math.max(0, Math.abs(rig.speed) * 0.7));
      }
      const trGap = (rig.trolleyCX - npc.x) * fwdX + (rig.trolleyCY - npc.y) * fwdY;
      const trPerp = Math.abs(-(rig.trolleyCX - npc.x) * fwdY + (rig.trolleyCY - npc.y) * fwdX);
      if (trGap > 0 && trGap < npc.safeGap - 18 && trPerp < 58) {
        mustStop = true;
      }

      // Safe convoy spacing against other NPC tractors (strictly avoid overlap)
      let blockedByNpc = false;
      for (let j = 0; j < convoy.length; j++) {
        if (i === j) continue;
        const o = convoy[j];
        const gap = (o.x - npc.x) * fwdX + (o.y - npc.y) * fwdY;
        const perp = Math.abs(-(o.x - npc.x) * fwdY + (o.y - npc.y) * fwdX);
        if (gap > 0 && gap < npc.safeGap + 24 && perp < 48) {
          if (gap < 148 || (gap < 185 && o.speed < 8)) {
            mustStop = true;
            blockedByNpc = true;
          } else {
            targetSpeed = Math.min(targetSpeed, Math.max(o.speed * 0.95, 22));
          }
          break;
        }
      }

      // Avoid colliding with traffic vehicles ahead
      for (let j = 0; j < trafficVehicles.length; j++) {
        const o = trafficVehicles[j];
        const gap = (o.x - npc.x) * fwdX + (o.y - npc.y) * fwdY;
        const perp = Math.abs(-(o.x - npc.x) * fwdY + (o.y - npc.y) * fwdX);
        if (gap > 0 && gap < o.len * 0.5 + 106 && perp < (npc.width + o.width) * 0.60) {
          mustStop = true;
          break;
        }
      }

      // Hold back gracefully before digging site bay during excavation stage
      if (stage === "excavate" && npc.dist < 360 && npc.dir === -1) {
        mustStop = true;
      }

      // Recovery logic if temporarily blocked off a red light (never deadlocks permanently)
      if (mustStop && !atRedLight && !blockedByNpc && pGap < 0) {
        npc.stuckTimer += dt;
        if (npc.stuckTimer > 4.5) {
          mustStop = false;
          targetSpeed = Math.min(48, npc.maxSpeed * 0.6);
          npc.stuckTimer = 0;
        }
      } else {
        npc.stuckTimer = 0;
      }

      if (mustStop) {
        npc.speed = Math.max(0, npc.speed - 175 * dt);
        npc.braking = true;
      } else if (npc.speed < targetSpeed) {
        npc.speed = Math.min(targetSpeed, npc.speed + 92 * dt);
        npc.braking = false;
      } else {
        npc.speed = Math.max(targetSpeed, npc.speed - 120 * dt);
        npc.braking = false;
      }

      npc.dist += npc.dir * npc.speed * dt;
      npc.wheelSpin += npc.speed * dt * 0.09;
      npc.trolleyWheelSpin += npc.speed * dt * 0.088;

      // Turn around seamlessly at route ends, toggling loaded <-> unloaded trolley
      const minEnd = 195;
      const maxEnd = Math.max(minEnd + 220, totalLen - 195);
      if (npc.dir === 1 && npc.dist >= maxEnd) {
        npc.dist = maxEnd;
        npc.dir = -1;
        npc.loaded = false;
        npc.loadAmount = 0;
        npc.stopTimer = 1.8; // brief unloading pause
      } else if (npc.dir === -1 && npc.dist <= minEnd) {
        npc.dist = minEnd;
        npc.dir = 1;
        npc.loaded = true;
        npc.loadAmount = 100;
        npc.stopTimer = 1.8; // brief loading pause
      }

      const targetLane = npc.dir === 1 ? laneOffset : -laneOffset;
      npc.laneOffset += (targetLane - npc.laneOffset) * Math.min(1, dt * 3.0);
      placeConvoyTractor(npc, level);
    }
  }

  root.JCBConvoy = {
    BEHAVIORS,
    createConvoy,
    stepConvoy
  };
})(window);
