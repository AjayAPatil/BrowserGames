/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Collision, Obstacles & Traffic
   Object-pooled road obstacles and moving highway traffic following the spline.
   Accurate collision detection with fair, obstacle-specific penalties.
   ============================================================================ */
(function (global) {
  "use strict";

  const OBSTACLE_SPECS = {
    cone: { widthM: 0.7, heightM: 0.85, lenM: 0.8, speedMult: 0.88, shake: 3.5, countAsCollision: true, label: "Cone" },
    pothole: { widthM: 1.8, heightM: 0.1, lenM: 2.0, speedMult: 0.82, shake: 7.0, countAsCollision: true, label: "Pothole" },
    rock: { widthM: 1.45, heightM: 1.15, lenM: 1.5, speedMult: 0.50, shake: 10.0, countAsCollision: true, label: "Rock" },
    barrier: { widthM: 2.2, heightM: 1.1, lenM: 1.2, speedMult: 0.45, shake: 11.5, countAsCollision: true, label: "Barrier" },
    tree: { widthM: 2.8, heightM: 1.0, lenM: 1.6, speedMult: 0.42, shake: 12.0, countAsCollision: true, label: "Fallen Tree" },
    construction: { widthM: 2.3, heightM: 1.2, lenM: 1.6, speedMult: 0.48, shake: 10.5, countAsCollision: true, label: "Work Zone" }
  };

  const TRAFFIC_COLORS = [
    { primary: "#e11d48", roof: "#fda4af", kind: "sedan" },
    { primary: "#0ea5e9", roof: "#bae6fd", kind: "sedan" },
    { primary: "#f59e0b", roof: "#fde68a", kind: "suv" },
    { primary: "#6366f1", roof: "#c7d2fe", kind: "sedan" },
    { primary: "#14b8a6", roof: "#99f6e4", kind: "van" },
    { primary: "#64748b", roof: "#e2e8f0", kind: "truck" }
  ];

  function createRng(seed) {
    let s = (seed >>> 0) || 98765;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Populate obstacles and moving traffic along the generated road.
   */
  function populateEntities(road, level) {
    const rng = createRng((level.id || 1) * 4099 + 17);
    const obstacles = [];
    const traffic = [];

    const finishS = road.finishDistance;
    const density = level.obstacleDensity || 0;
    const types = level.obstacleTypes && level.obstacleTypes.length > 0 ? level.obstacleTypes : ["cone"];

    // Place static obstacles cleanly so there is ALWAYS a passable gap!
    if (density > 0) {
      const startS = 75;
      const endS = Math.max(startS + 40, finishS - 60);
      const spacing = Math.max(38, 105 - density * 95);

      let lastSide = 1;
      for (let s = startS; s < endS; s += spacing + rng() * 32) {
        const seg = global.RoadSystem.sampleAt(road, s);
        if (seg.inLoop || seg.boostPad || seg.speedBump) continue;

        const type = types[Math.floor(rng() * types.length)];
        const spec = OBSTACLE_SPECS[type] || OBSTACLE_SPECS.cone;
        const halfW = seg.width * 0.5;

        // Alternate sides so player always has a clear lane
        const side = rng() < 0.7 ? -lastSide : lastSide;
        lastSide = side;
        const maxOffset = Math.max(0.8, halfW - spec.widthM * 0.65 - 0.6);
        const lat = side * (maxOffset * (0.28 + rng() * 0.55));

        obstacles.push({
          id: obstacles.length,
          type,
          s,
          lat,
          widthM: spec.widthM,
          heightM: spec.heightM,
          lenM: spec.lenM,
          hitCooldown: 0,
          knocked: false,
          knockVel: 0,
          knockY: 0,
          knockRot: 0
        });
      }
    }

    // Populate moving highway traffic across lanes
    const trafficCount = level.trafficCount || 0;
    if (trafficCount > 0) {
      const startS = 95;
      const endS = Math.max(startS + 80, finishS - 75);
      const span = endS - startS;

      for (let i = 0; i < trafficCount; i++) {
        const baseS = startS + (span / trafficCount) * i + (rng() - 0.5) * 28;
        const seg = global.RoadSystem.sampleAt(road, baseS);
        if (seg.inLoop) continue;

        const lanes = Math.max(2, seg.lanes || 3);
        const laneIdx = i % lanes;
        const laneW = seg.width / lanes;
        const lat = -seg.width * 0.5 + laneW * (laneIdx + 0.5);
        const style = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
        const isTruck = style.kind === "truck";

        traffic.push({
          id: i,
          s: Math.min(endS, Math.max(startS, baseS)),
          lat,
          laneIdx,
          targetLat: lat,
          speed: (isTruck ? 12 : 16) + rng() * 11, // slower than player's highway pace
          widthM: isTruck ? 2.4 : style.kind === "van" ? 2.1 : 1.9,
          heightM: isTruck ? 2.8 : style.kind === "suv" ? 1.85 : 1.45,
          lenM: isTruck ? 6.5 : 4.2,
          color: style.primary,
          roof: style.roof,
          kind: style.kind,
          hitCooldown: 0,
          minS: 50,
          maxS: finishS - 30
        });
      }
    }

    return { obstacles, traffic };
  }

  function updateTraffic(traffic, road, dt) {
    for (let i = 0; i < traffic.length; i++) {
      const t = traffic[i];
      if (t.hitCooldown > 0) t.hitCooldown = Math.max(0, t.hitCooldown - dt);

      const seg = global.RoadSystem.sampleAt(road, t.s);
      // Skip loop segments smoothly
      const spd = seg.inLoop ? t.speed * 1.6 : t.speed;
      t.s += spd * dt;
      if (t.s > t.maxS) {
        t.s = t.minS;
      }

      // Gently keep traffic centered in its lane proportional to current road width
      const lanes = Math.max(2, seg.lanes || 3);
      const laneW = seg.width / lanes;
      const desiredLat = -seg.width * 0.5 + laneW * ((t.laneIdx % lanes) + 0.5);
      t.lat += (desiredLat - t.lat) * Math.min(1, dt * 3);
    }
  }

  function updateObstacles(obstacles, dt) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.hitCooldown > 0) o.hitCooldown = Math.max(0, o.hitCooldown - dt);
      if (o.knocked) {
        o.lat += o.knockVel * dt;
        o.knockY += Math.max(-18, o.knockY * -2.2 + 4) * dt;
        o.knockRot += dt * 7;
      }
    }
  }

  /**
   * Check collisions between player vehicle and all obstacles & traffic.
   * Returns collision event details if hit occurred.
   */
  function checkCollisions(state, vehicle, entities) {
    const pHalfW = vehicle.widthM * 0.46;
    const pHalfL = vehicle.lengthM * 0.42;
    let collisionEvent = null;

    // Static obstacles
    for (let i = 0; i < entities.obstacles.length; i++) {
      const o = entities.obstacles[i];
      if (o.hitCooldown > 0 || o.knocked) continue;

      const ds = Math.abs(state.s - o.s);
      if (ds > pHalfL + o.lenM * 0.5) continue;

      const dl = Math.abs(state.lat - o.lat);
      if (dl > pHalfW + o.widthM * 0.46) continue;

      const spec = OBSTACLE_SPECS[o.type] || OBSTACLE_SPECS.cone;
      o.hitCooldown = 1.25;

      // Heavier vehicles (Truck, JCB, Tractor, Bus) resist collisions better!
      const resist = vehicle.collisionResistance || 0.8;
      const penaltyMult = Math.min(0.95, spec.speedMult + (resist - 0.7) * 0.16);

      if (o.type === "cone") {
        o.knocked = true;
        o.knockVel = (o.lat >= state.lat ? 1 : -1) * 9.5;
        o.knockY = 3.0;
      }

      if (o.type === "pothole") {
        state.bounceVel -= 58;
        state.speed *= Math.max(0.5, penaltyMult);
      } else {
        state.speed *= Math.max(0.28, penaltyMult);
        // Push player slightly away sideways so they never clip through!
        const pushDir = state.lat >= o.lat ? 1 : -1;
        state.lat += pushDir * (pHalfW + o.widthM * 0.5 - dl + 0.18);
        state.latVel = pushDir * 3.5;
        state.bounceVel -= 35;
      }

      state.hitFlash = 0.35;
      state.shakeAmp = Math.max(state.shakeAmp, spec.shake);
      collisionEvent = {
        type: o.type,
        label: spec.label,
        count: spec.countAsCollision ? 1 : 0,
        severity: o.type === "cone" || o.type === "pothole" ? "light" : "heavy"
      };
    }

    // Moving traffic vehicles
    for (let i = 0; i < entities.traffic.length; i++) {
      const t = entities.traffic[i];
      if (t.hitCooldown > 0) continue;

      const ds = Math.abs(state.s - t.s);
      if (ds > pHalfL + t.lenM * 0.44) continue;

      const dl = Math.abs(state.lat - t.lat);
      if (dl > pHalfW + t.widthM * 0.44) continue;

      t.hitCooldown = 1.1;
      const relSpeed = Math.max(2, state.speed - t.speed);
      state.speed = Math.max(t.speed * 0.55, state.speed * 0.52);

      // Push player gently into open side of lane so they never get stuck inside traffic
      const pushDir = state.lat >= t.lat ? 1 : -1;
      state.lat += pushDir * Math.max(0.45, pHalfW + t.widthM * 0.5 - dl + 0.25);
      state.latVel = pushDir * 4.2;

      // Also nudge player slightly behind if head-on rear-ending
      if (state.s < t.s && relSpeed > 4) {
        state.s = Math.max(0, t.s - (pHalfL + t.lenM * 0.48));
      }

      state.hitFlash = 0.42;
      state.shakeAmp = Math.max(state.shakeAmp, 12.0);
      collisionEvent = {
        type: "traffic",
        label: "Traffic",
        count: 1,
        severity: "heavy"
      };
    }

    return collisionEvent;
  }

  global.CollisionSystem = {
    OBSTACLE_SPECS,
    populateEntities,
    updateTraffic,
    updateObstacles,
    checkCollisions
  };
})(window);
