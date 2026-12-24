/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Third-Person Chase Camera
   Follows the 3D road spline frame smoothly through hills, corners, and 360° loops.
   ============================================================================ */
(function (global) {
  "use strict";

  function vNorm(x, y, z) {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }

  function vCross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function createCamera() {
    return {
      x: 0, y: 3.4, z: -9,
      fx: 0, fy: 0, fz: 1,
      rx: 1, ry: 0, rz: 0,
      ux: 0, uy: 1, uz: 0,
      fov: 0.92,
      roll: 0,
      shakeX: 0,
      shakeY: 0,
      inLoopBlend: 0
    };
  }

  function snapToPlayer(cam, state, road, vehicle) {
    const seg = global.RoadSystem.sampleAt(road, state.s);
    const height = Math.max(2.9, (vehicle.heightM || 1.5) * 1.45 + 1.0);
    const dist = Math.max(7.2, (vehicle.lengthM || 4.0) * 1.15 + 3.2);

    cam.x = seg.x + seg.rx * (state.lat * 0.72) + seg.ux * height - seg.fx * dist;
    cam.y = seg.y + seg.ry * (state.lat * 0.72) + seg.uy * height - seg.fy * dist;
    cam.z = seg.z + seg.rz * (state.lat * 0.72) + seg.uz * height - seg.fz * dist;
    cam.fx = seg.fx; cam.fy = seg.fy; cam.fz = seg.fz;
    cam.rx = seg.rx; cam.ry = seg.ry; cam.rz = seg.rz;
    cam.ux = seg.ux; cam.uy = seg.uy; cam.uz = seg.uz;
    cam.roll = 0;
    cam.fov = 0.92;
  }

  function updateCamera(cam, state, road, vehicle, dt, time) {
    const seg = global.RoadSystem.sampleAt(road, state.s);
    // Look ahead slightly further at higher speed for great visibility
    const lookAheadM = 12 + Math.min(24, Math.max(0, state.speed) * 0.45);
    const aheadSeg = global.RoadSystem.sampleAt(road, state.s + lookAheadM);

    const speedRatio = Math.min(1.2, Math.abs(state.speed) / Math.max(15, vehicle.maxSpeedMs));
    const targetFov = 0.90 + speedRatio * 0.14 + (state.onBoost ? 0.08 : 0);
    cam.fov = lerp(cam.fov, targetFov, Math.min(1, dt * 4.5));

    const height = Math.max(3.1, (vehicle.heightM || 1.5) * 1.38 + 1.15);
    const dist = Math.max(7.6, (vehicle.lengthM || 4.0) * 1.05 + 4.1) + speedRatio * 1.6;

    // Smooth camera position slightly trailing behind & elevated above the vehicle
    const targetX = seg.x + seg.rx * (state.lat * 0.76) + seg.ux * height - seg.fx * dist;
    const targetY = seg.y + seg.ry * (state.lat * 0.76) + seg.uy * height - seg.fy * dist;
    const targetZ = seg.z + seg.rz * (state.lat * 0.76) + seg.uz * height - seg.fz * dist;

    const posRate = seg.inLoop ? 18 : 11;
    cam.x = lerp(cam.x, targetX, Math.min(1, dt * posRate));
    cam.y = lerp(cam.y, targetY, Math.min(1, dt * posRate));
    cam.z = lerp(cam.z, targetZ, Math.min(1, dt * posRate));

    // Aim smoothly toward the road ahead (slight downward pitch so road + horizon both show nicely)
    const aimHeight = seg.inLoop ? 1.8 : 1.05;
    const aimX = aheadSeg.x + aheadSeg.rx * (state.lat * 0.42) + aheadSeg.ux * aimHeight;
    const aimY = aheadSeg.y + aheadSeg.ry * (state.lat * 0.42) + aheadSeg.uy * aimHeight;
    const aimZ = aheadSeg.z + aheadSeg.rz * (state.lat * 0.42) + aheadSeg.uz * aimHeight;

    const fTarget = vNorm(aimX - cam.x, aimY - cam.y, aimZ - cam.z);
    const uTarget = vNorm(
      lerp(seg.ux, aheadSeg.ux, 0.35),
      lerp(seg.uy, aheadSeg.uy, 0.35),
      lerp(seg.uz, aheadSeg.uz, 0.35)
    );

    const basisRate = seg.inLoop ? 12 : 7.5;
    const f = vNorm(
      lerp(cam.fx, fTarget[0], Math.min(1, dt * basisRate)),
      lerp(cam.fy, fTarget[1], Math.min(1, dt * basisRate)),
      lerp(cam.fz, fTarget[2], Math.min(1, dt * basisRate))
    );
    const uRough = vNorm(
      lerp(cam.ux, uTarget[0], Math.min(1, dt * basisRate)),
      lerp(cam.uy, uTarget[1], Math.min(1, dt * basisRate)),
      lerp(cam.uz, uTarget[2], Math.min(1, dt * basisRate))
    );
    const r = vNorm(...vCross(uRough, f));
    const u = vNorm(...vCross(f, r));

    cam.fx = f[0]; cam.fy = f[1]; cam.fz = f[2];
    cam.rx = r[0]; cam.ry = r[1]; cam.rz = r[2];
    cam.ux = u[0]; cam.uy = u[1]; cam.uz = u[2];

    // Dynamic subtle banking on corners
    const targetRoll = seg.inLoop ? 0 : Math.max(-0.08, Math.min(0.08, -seg.curvature * state.speed * 0.16));
    cam.roll = lerp(cam.roll, targetRoll, Math.min(1, dt * 5));

    // Collision / pothole shake
    if (state.shakeAmp > 0.05) {
      cam.shakeX = Math.sin(time * 58) * state.shakeAmp;
      cam.shakeY = Math.cos(time * 67) * state.shakeAmp * 0.7;
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
    }
  }

  /**
   * Project a 3D world point (wx, wy, wz) to 2D canvas coordinates.
   * Returns null if point is behind the near plane.
   */
  function projectPoint(cam, wx, wy, wz, viewW, viewH) {
    const dx = wx - cam.x;
    const dy = wy - cam.y;
    const dz = wz - cam.z;

    const cz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (cz <= 0.65) return null;

    const cx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    const cy = dx * cam.ux + dy * cam.uy + dz * cam.uz;

    const scale = (viewH * cam.fov) / cz;
    const sx = viewW * 0.5 + cx * scale + cam.shakeX;
    const sy = viewH * 0.52 - cy * scale + cam.shakeY;

    return { x: sx, y: sy, z: cz, scale };
  }

  global.RacingCamera = {
    createCamera,
    snapToPlayer,
    updateCamera,
    projectPoint
  };
})(window);
