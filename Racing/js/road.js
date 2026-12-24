/* ============================================================================
   Racing – Ultimate Vehicle Adventure — 3D Spline Road Builder
   Supports straight, curves, hairpins, zigzag, S-curves, hills, slopes,
   circular tracks, figure-8 tracks, bridges, tunnels, and true 360° loops.
   ============================================================================ */
(function (global) {
  "use strict";

  const SEG_LEN = 5.0; // meters per segment for silky-smooth curves & loops

  function vCross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function vNormalize(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function createRng(seed) {
    let s = (seed >>> 0) || 1234567;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothStep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  const SURFACE_GRIP = {
    asphalt: 1.0,
    highway: 1.06,
    track: 1.10,
    dirt: 0.78,
    sand: 0.66,
    snow: 0.56,
    rocky: 0.72
  };

  const ENV_PALETTES = {
    countryside: {
      skyTop: "#1d4ed8", skyMid: "#60a5fa", skyBot: "#dbeafe",
      sunColor: "#fef08a", mountainFar: "#4d7c0f", mountainNear: "#15803d",
      groundA: "#22c55e", groundB: "#16a34a",
      roadA: "#475569", roadB: "#3e4c5e",
      curbA: "#ef4444", curbB: "#f8fafc",
      laneColor: "#fde047", fogColor: "rgba(219,234,254,0.32)"
    },
    village: {
      skyTop: "#2563eb", skyMid: "#7dd3fc", skyBot: "#fef3c7",
      sunColor: "#fde047", mountainFar: "#65a30d", mountainNear: "#16a34a",
      groundA: "#4ade80", groundB: "#22c55e",
      roadA: "#57534e", roadB: "#44403c",
      curbA: "#f59e0b", curbB: "#f8fafc",
      laneColor: "#fef08a", fogColor: "rgba(254,243,199,0.28)"
    },
    forest: {
      skyTop: "#0f766e", skyMid: "#38bdf8", skyBot: "#ccfbf1",
      sunColor: "#fef08a", mountainFar: "#14532d", mountainNear: "#166534",
      groundA: "#15803d", groundB: "#166534",
      roadA: "#475569", roadB: "#334155",
      curbA: "#f8fafc", curbB: "#22c55e",
      laneColor: "#fde047", fogColor: "rgba(204,251,241,0.34)"
    },
    mountain: {
      skyTop: "#1e3a8a", skyMid: "#3b82f6", skyBot: "#e0f2fe",
      sunColor: "#fef9c3", mountainFar: "#475569", mountainNear: "#334155",
      groundA: "#64748b", groundB: "#475569",
      roadA: "#3f3f46", roadB: "#323238",
      curbA: "#f59e0b", curbB: "#1e293b",
      laneColor: "#fde047", fogColor: "rgba(224,242,254,0.36)"
    },
    snow: {
      skyTop: "#334155", skyMid: "#94a3b8", skyBot: "#f1f5f9",
      sunColor: "#f8fafc", mountainFar: "#64748b", mountainNear: "#cbd5e1",
      groundA: "#f1f5f9", groundB: "#e2e8f0",
      roadA: "#475569", roadB: "#5b6a80",
      curbA: "#ef4444", curbB: "#ffffff",
      laneColor: "#e2e8f0", fogColor: "rgba(241,245,249,0.52)"
    },
    desert: {
      skyTop: "#c2410c", skyMid: "#f59e0b", skyBot: "#fef3c7",
      sunColor: "#fffbeb", mountainFar: "#b45309", mountainNear: "#d97706",
      groundA: "#f59e0b", groundB: "#eab308",
      roadA: "#52525b", roadB: "#44444d",
      curbA: "#ffffff", curbB: "#b45309",
      laneColor: "#fef08a", fogColor: "rgba(254,243,199,0.40)"
    },
    highway: {
      skyTop: "#1d4ed8", skyMid: "#38bdf8", skyBot: "#e0f2fe",
      sunColor: "#fde047", mountainFar: "#3b82f6", mountainNear: "#1e40af",
      groundA: "#4d7c0f", groundB: "#3f6212",
      roadA: "#334155", roadB: "#293548",
      curbA: "#f8fafc", curbB: "#94a3b8",
      laneColor: "#f8fafc", fogColor: "rgba(224,242,254,0.28)"
    },
    bridge: {
      skyTop: "#0284c7", skyMid: "#38bdf8", skyBot: "#e0f2fe",
      sunColor: "#fef08a", mountainFar: "#0369a1", mountainNear: "#0ea5e9",
      groundA: "#0284c7", groundB: "#0369a1",
      roadA: "#475569", roadB: "#3f4d61",
      curbA: "#f59e0b", curbB: "#f8fafc",
      laneColor: "#fde047", fogColor: "rgba(224,242,254,0.34)"
    },
    tunnel: {
      skyTop: "#0f172a", skyMid: "#1e293b", skyBot: "#334155",
      sunColor: "#fef08a", mountainFar: "#1e293b", mountainNear: "#334155",
      groundA: "#1e293b", groundB: "#0f172a",
      roadA: "#334155", roadB: "#273345",
      curbA: "#f59e0b", curbB: "#1e293b",
      laneColor: "#fde047", fogColor: "rgba(15,23,42,0.45)"
    },
    track: {
      skyTop: "#0369a1", skyMid: "#38bdf8", skyBot: "#bae6fd",
      sunColor: "#fde047", mountainFar: "#0284c7", mountainNear: "#15803d",
      groundA: "#16a34a", groundB: "#15803d",
      roadA: "#27272a", roadB: "#3f3f46",
      curbA: "#ef4444", curbB: "#ffffff",
      laneColor: "#f8fafc", fogColor: "rgba(186,230,253,0.22)"
    },
    construction: {
      skyTop: "#0369a1", skyMid: "#7dd3fc", skyBot: "#fde68a",
      sunColor: "#fef08a", mountainFar: "#78716c", mountainNear: "#57534e",
      groundA: "#a8a29e", groundB: "#78716c",
      roadA: "#57534e", roadB: "#44403c",
      curbA: "#f97316", curbB: "#f8fafc",
      laneColor: "#facc15", fogColor: "rgba(253,230,138,0.34)"
    },
    rocky: {
      skyTop: "#334155", skyMid: "#64748b", skyBot: "#e2e8f0",
      sunColor: "#fef3c7", mountainFar: "#57534e", mountainNear: "#44403c",
      groundA: "#78716c", groundB: "#57534e",
      roadA: "#52525b", roadB: "#44403c",
      curbA: "#f59e0b", curbB: "#44403c",
      laneColor: "#fbbf24", fogColor: "rgba(226,232,240,0.40)"
    }
  };

  function getEnvProps(env, rng) {
    const r = rng();
    switch (env) {
      case "countryside":
        return r < 0.5 ? "tree" : r < 0.78 ? "bush" : r < 0.92 ? "fence" : "flower";
      case "village":
        return r < 0.35 ? "house" : r < 0.65 ? "tree" : r < 0.85 ? "lamp" : "fence";
      case "forest":
        return r < 0.72 ? "pine" : r < 0.9 ? "tree" : "log";
      case "mountain":
        return r < 0.5 ? "boulder" : r < 0.8 ? "pine" : "sign";
      case "snow":
        return r < 0.55 ? "snowpine" : r < 0.82 ? "snowman" : "boulder";
      case "desert":
        return r < 0.5 ? "cactus" : r < 0.8 ? "duneRock" : "sign";
      case "highway":
        return r < 0.45 ? "lamp" : r < 0.78 ? "sign" : "tree";
      case "bridge":
        return "lamp";
      case "tunnel":
        return "tunnelLight";
      case "track":
        return r < 0.42 ? "grandstand" : r < 0.75 ? "banner" : "lamp";
      case "construction":
        return r < 0.4 ? "crane" : r < 0.75 ? "barrel" : "sign";
      case "rocky":
        return r < 0.6 ? "boulder" : r < 0.85 ? "cactus" : "sign";
      default:
        return "tree";
    }
  }

  /**
   * Build a complete 3D spline road from a level configuration.
   * Each section in levelConfig.sections can be:
   * - { len, curve, slope, width, lanes, env, surface, structure, speedBumps, boostPad }
   * - { type: "loop", radius, width, lanes, env, surface, side }
   */
  function buildRoad(levelConfig) {
    const rng = createRng((levelConfig.id || 1) * 7919 + 42);
    const segments = [];

    let pos = [0, 0, 0];
    let yaw = 0; // heading in radians (0 = +Z)
    let pitch = 0; // slope angle in radians
    let width = levelConfig.defaultWidth || 12;
    let lanes = levelConfig.defaultLanes || 2;
    let env = levelConfig.env || "countryside";
    let surface = levelConfig.surface || "asphalt";
    let totalDist = 0;
    let segIdx = 0;

    // Small straight launch pad at start
    const pushSegment = (p, f, r, u, opts) => {
      const seg = {
        index: segIdx++,
        s: totalDist,
        x: p[0], y: p[1], z: p[2],
        fx: f[0], fy: f[1], fz: f[2],
        rx: r[0], ry: r[1], rz: r[2],
        ux: u[0], uy: u[1], uz: u[2],
        width: opts.width,
        lanes: opts.lanes,
        curvature: opts.curvature || 0,
        slope: f[1],
        bank: opts.bank || 0,
        env: opts.env,
        surface: opts.surface,
        structure: opts.structure || "road",
        inLoop: Boolean(opts.inLoop),
        loopAngle: opts.loopAngle || 0,
        loopRadius: opts.loopRadius || 0,
        speedBump: Boolean(opts.speedBump),
        boostPad: Boolean(opts.boostPad),
        isStart: opts.isStart || false,
        isFinish: opts.isFinish || false,
        props: []
      };

      // Populate roadside scenery cleanly
      const sideSpace = seg.structure === "bridge" ? 0.6 : seg.structure === "tunnel" ? 0.2 : 1.0;
      if (segIdx % 3 === 0 && !opts.inLoop) {
        [-1, 1].forEach((side) => {
          if (seg.structure === "tunnel" && segIdx % 6 !== 0) return;
          if (rng() < 0.72 * sideSpace || seg.structure === "bridge" || seg.structure === "tunnel") {
            const pType = getEnvProps(seg.env, rng);
            const distOffset = seg.structure === "bridge"
              ? seg.width * 0.5 + 0.7
              : seg.width * 0.5 + 2.5 + rng() * 14;
            seg.props.push({
              side,
              dist: distOffset,
              type: pType,
              scale: 0.75 + rng() * 0.65,
              hueShift: rng()
            });
          }
        });
      }

      segments.push(seg);
      totalDist += SEG_LEN;
    };

    const getBasisFromAngles = (yAngle, pAngle) => {
      const cy = Math.cos(yAngle);
      const sy = Math.sin(yAngle);
      const cp = Math.cos(pAngle);
      const sp = Math.sin(pAngle);
      const forward = vNormalize([sy * cp, sp, cy * cp]);
      const worldUp = [0, 1, 0];
      const right = vNormalize(vCross(worldUp, forward));
      const up = vNormalize(vCross(forward, right));
      return { forward, right, up };
    };

    // Add initial flat starting straight (35m = 7 segments)
    for (let i = 0; i < 7; i++) {
      const b = getBasisFromAngles(yaw, pitch);
      pushSegment(pos, b.forward, b.right, b.up, {
        width: levelConfig.defaultWidth || 12,
        lanes: levelConfig.defaultLanes || 2,
        curvature: 0,
        env,
        surface,
        structure: "road",
        isStart: i === 2
      });
      pos = [pos[0] + b.forward[0] * SEG_LEN, pos[1] + b.forward[1] * SEG_LEN, pos[2] + b.forward[2] * SEG_LEN];
    }

    // Track current dynamic curve/pitch for smooth transitions
    let curCurve = 0;
    let curPitch = 0;

    for (let sIdx = 0; sIdx < levelConfig.sections.length; sIdx++) {
      const sec = levelConfig.sections[sIdx];
      const secEnv = sec.env || env;
      const secSurface = sec.surface || surface;
      const secWidth = sec.width || width;
      const secLanes = sec.lanes || lanes;
      const secStruct = sec.structure || "road";

      if (sec.type === "loop") {
        // Level out pitch smoothly first so loop attaches seamlessly
        const levelSteps = 8;
        for (let i = 0; i < levelSteps; i++) {
          const t = smoothStep((i + 1) / levelSteps);
          curPitch = lerp(curPitch, 0, t * 0.45);
          curCurve = lerp(curCurve, 0, t * 0.5);
          pitch = curPitch;
          yaw += curCurve * SEG_LEN;
          const b = getBasisFromAngles(yaw, pitch);
          pushSegment(pos, b.forward, b.right, b.up, {
            width: secWidth,
            lanes: secLanes,
            curvature: curCurve,
            env: secEnv,
            surface: "track",
            structure: "road",
            boostPad: i >= 2 && i <= 5 // helpful speed strip before entering loop!
          });
          pos = [pos[0] + b.forward[0] * SEG_LEN, pos[1] + b.forward[1] * SEG_LEN, pos[2] + b.forward[2] * SEG_LEN];
        }

        // True 360-degree vertical helix loop
        const R = sec.radius || 22;
        const loopCircumference = Math.PI * 2 * R;
        const loopSteps = Math.max(28, Math.round(loopCircumference / SEG_LEN));
        const loopSide = (sec.side || 1) * (secWidth + 4.5);

        const basePos = [pos[0], pos[1], pos[2]];
        const baseBasis = getBasisFromAngles(yaw, 0);
        const F0 = baseBasis.forward;
        const R0 = baseBasis.right;
        const U0 = [0, 1, 0];

        for (let i = 1; i <= loopSteps; i++) {
          const theta = (i / loopSteps) * Math.PI * 2;
          const st = Math.sin(theta);
          const ct = Math.cos(theta);
          // Smooth S-curve lateral helix offset so entry and exit tracks never overlap
          const latFrac = smoothStep(i / loopSteps);
          const latOffset = loopSide * latFrac;

          const p = [
            basePos[0] + F0[0] * (R * st) + U0[0] * (R * (1 - ct)) + R0[0] * latOffset,
            basePos[1] + F0[1] * (R * st) + U0[1] * (R * (1 - ct)) + R0[1] * latOffset,
            basePos[2] + F0[2] * (R * st) + U0[2] * (R * (1 - ct)) + R0[2] * latOffset
          ];

          // Exact loop tangent & inward up vector
          const dLat = (loopSide / (Math.PI * 2)) * 1.1;
          const F = vNormalize([
            F0[0] * (R * ct) + U0[0] * (R * st) + R0[0] * dLat * Math.sin(Math.min(Math.PI, theta * 0.5)),
            F0[1] * (R * ct) + U0[1] * (R * st) + R0[1] * dLat * Math.sin(Math.min(Math.PI, theta * 0.5)),
            F0[2] * (R * ct) + U0[2] * (R * st) + R0[2] * dLat * Math.sin(Math.min(Math.PI, theta * 0.5))
          ]);
          const U = vNormalize([
            -F0[0] * st + U0[0] * ct,
            -F0[1] * st + U0[1] * ct,
            -F0[2] * st + U0[2] * ct
          ]);
          const Rv = vNormalize(vCross(U, F));

          pushSegment(p, F, Rv, U, {
            width: secWidth,
            lanes: secLanes,
            curvature: 0,
            bank: 0,
            env: secEnv,
            surface: "track",
            structure: "loop",
            inLoop: true,
            loopAngle: theta,
            loopRadius: R
          });
          pos = p;
        }

        // Smooth exit runout after loop
        const exitBasis = getBasisFromAngles(yaw, 0);
        pos = [
          basePos[0] + R0[0] * loopSide + exitBasis.forward[0] * SEG_LEN,
          basePos[1] + R0[1] * loopSide + exitBasis.forward[1] * SEG_LEN,
          basePos[2] + R0[2] * loopSide + exitBasis.forward[2] * SEG_LEN
        ];
        curPitch = 0;
        pitch = 0;
        env = secEnv;
        surface = secSurface;
        width = secWidth;
        lanes = secLanes;
        continue;
      }

      // Standard curved / sloped / bridge / tunnel section
      const steps = Math.max(4, Math.round((sec.len || 120) / SEG_LEN));
      const targetCurve = sec.curve || 0;
      const targetPitch = sec.slope || 0;
      const prevWidth = width;
      const bumpCount = sec.speedBumps || 0;

      for (let i = 0; i < steps; i++) {
        const u = i / steps;
        // Blend smoothly at entry & exit so there are zero harsh kinks
        const blendIn = smoothStep(Math.min(1, i / Math.min(8, steps * 0.35)));
        curCurve = lerp(curCurve, targetCurve, i < 8 ? blendIn * 0.35 : 0.16);
        curPitch = lerp(curPitch, targetPitch, i < 8 ? blendIn * 0.30 : 0.14);

        const segW = lerp(prevWidth, secWidth, smoothStep(Math.min(1, u * 3)));
        yaw += curCurve * SEG_LEN;
        pitch = Math.max(-0.34, Math.min(0.36, curPitch));

        const b = getBasisFromAngles(yaw, pitch);
        const bank = Math.max(-0.14, Math.min(0.14, curCurve * 6.0));
        const isSpeedBump = bumpCount > 0 && i > 4 && i < steps - 4 &&
          Math.floor((i - 4) / Math.max(4, Math.floor((steps - 8) / bumpCount))) !==
          Math.floor((i - 5) / Math.max(4, Math.floor((steps - 8) / bumpCount)));

        pushSegment(pos, b.forward, b.right, b.up, {
          width: segW,
          lanes: secLanes,
          curvature: curCurve,
          bank,
          env: secEnv,
          surface: secSurface,
          structure: secStruct,
          speedBump: isSpeedBump,
          boostPad: Boolean(sec.boostPad && i >= 2 && i <= 6)
        });

        pos = [
          pos[0] + b.forward[0] * SEG_LEN,
          pos[1] + b.forward[1] * SEG_LEN,
          pos[2] + b.forward[2] * SEG_LEN
        ];
      }

      env = secEnv;
      surface = secSurface;
      width = secWidth;
      lanes = secLanes;
    }

    // Add straight finish runout (70m = 14 segments) so finish line looks grand
    const finishIdx = segIdx + 3;
    for (let i = 0; i < 14; i++) {
      curCurve = lerp(curCurve, 0, 0.35);
      curPitch = lerp(curPitch, 0, 0.35);
      yaw += curCurve * SEG_LEN;
      pitch = curPitch;
      const b = getBasisFromAngles(yaw, pitch);
      pushSegment(pos, b.forward, b.right, b.up, {
        width,
        lanes,
        curvature: curCurve,
        env,
        surface,
        structure: "road",
        isFinish: segIdx === finishIdx
      });
      pos = [
        pos[0] + b.forward[0] * SEG_LEN,
        pos[1] + b.forward[1] * SEG_LEN,
        pos[2] + b.forward[2] * SEG_LEN
      ];
    }

    const finishDistance = segments[Math.min(segments.length - 1, finishIdx)].s;

    // Precompute normalized 2D minimap bounds (XZ plane)
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < segments.length; i++) {
      const sg = segments[i];
      if (sg.x < minX) minX = sg.x;
      if (sg.x > maxX) maxX = sg.x;
      if (sg.z < minZ) minZ = sg.z;
      if (sg.z > maxZ) maxZ = sg.z;
    }

    return {
      segments,
      segLen: SEG_LEN,
      totalLength: totalDist,
      finishDistance,
      finishIndex: Math.min(segments.length - 1, finishIdx),
      bounds: { minX, maxX, minZ, maxZ }
    };
  }

  /**
   * Sample interpolated road frame at arc length s (meters).
   */
  function sampleAt(road, s) {
    const segs = road.segments;
    const maxS = (segs.length - 1) * road.segLen;
    const cs = Math.max(0, Math.min(maxS, s));
    const fIdx = cs / road.segLen;
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(segs.length - 1, i0 + 1);
    const t = fIdx - i0;
    const a = segs[i0];
    const b = segs[i1];

    const f = vNormalize([lerp(a.fx, b.fx, t), lerp(a.fy, b.fy, t), lerp(a.fz, b.fz, t)]);
    const u = vNormalize([lerp(a.ux, b.ux, t), lerp(a.uy, b.uy, t), lerp(a.uz, b.uz, t)]);
    const r = vNormalize(vCross(u, f));

    return {
      index: i0,
      s: cs,
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      z: lerp(a.z, b.z, t),
      fx: f[0], fy: f[1], fz: f[2],
      rx: r[0], ry: r[1], rz: r[2],
      ux: u[0], uy: u[1], uz: u[2],
      width: lerp(a.width, b.width, t),
      lanes: a.lanes,
      curvature: lerp(a.curvature, b.curvature, t),
      slope: lerp(a.slope, b.slope, t),
      bank: lerp(a.bank, b.bank, t),
      env: a.env,
      surface: a.surface,
      structure: a.structure,
      inLoop: a.inLoop || b.inLoop,
      loopAngle: lerp(a.loopAngle, b.loopAngle, t),
      loopRadius: a.loopRadius || b.loopRadius,
      speedBump: a.speedBump,
      boostPad: a.boostPad || b.boostPad
    };
  }

  global.RoadSystem = {
    SEG_LEN,
    SURFACE_GRIP,
    ENV_PALETTES,
    buildRoad,
    sampleAt
  };
})(window);
