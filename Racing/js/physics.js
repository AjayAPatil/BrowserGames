/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Vehicle Physics Engine
   Distinct handling per vehicle, long-press throttle, slope climbing torque,
   surface/weather grip, centrifugal cornering, 360° loop physics, and
   articulated trolley articulation.
   ============================================================================ */
(function (global) {
  "use strict";

  const GRAVITY = 9.81;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function createState(vehicle) {
    return {
      s: 4.0,                 // distance along track centerline (m)
      lat: 0.0,               // lateral offset from centerline (m, +right)
      latVel: 0.0,            // lateral drift velocity (m/s)
      speed: 0.0,             // longitudinal speed (m/s)
      throttle: 0.0,          // smoothed 0..1 throttle input
      steerInput: 0.0,        // smoothed -1..1 steering angle
      wheelSpin: 0.0,         // wheel rotation accumulator
      bounceY: 0.0,           // suspension vertical bounce (px equivalent)
      bounceVel: 0.0,
      trailerAngle: 0.0,      // articulation angle for Tractor with Trolley
      trailerAngVel: 0.0,
      hitFlash: 0.0,          // brief red flash / shake timer
      shakeAmp: 0.0,
      onBoost: false,
      offRoad: false,
      airborne: false,
      lastBumpSeg: -1,
      braking: false,
      handbraking: false,
      effectiveGrip: 1.0,
      vehicleId: vehicle ? vehicle.id : "car"
    };
  }

  function step(state, vehicle, road, level, input, dt) {
    if (dt <= 0) return null;
    const seg = global.RoadSystem.sampleAt(road, state.s);

    // 1. Compute effective grip from surface, weather, and vehicle capability
    const baseSurfaceGrip = global.RoadSystem.SURFACE_GRIP[seg.surface] || 1.0;
    const weatherMult =
      level.weather === "rain" ? 0.85 :
      level.weather === "snow" ? 0.80 :
      level.weather === "sandstorm" ? 0.88 :
      level.weather === "dust" ? 0.92 : 1.0;

    let vehGrip = 1.0;
    if (seg.surface === "dirt" || seg.surface === "sand" || seg.surface === "snow" || seg.surface === "rocky") {
      vehGrip = vehicle.offroadGrip;
    } else if (level.weather === "rain" || level.weather === "snow") {
      vehGrip = vehicle.wetGrip;
    }

    const grip = clamp(baseSurfaceGrip * weatherMult * vehGrip, 0.48, 1.25);
    state.effectiveGrip = grip;

    // 2. Smooth throttle input (long-press ramps smoothly, never auto-accelerates)
    const targetThrottle = input.accelerate ? 1 : 0;
    const throttleRate = targetThrottle > state.throttle ? 3.8 : 6.0;
    state.throttle += (targetThrottle - state.throttle) * Math.min(1, dt * throttleRate);
    if (state.throttle < 0.01) state.throttle = 0;

    // 3. Smooth steering input (sensitive for sports bike, deliberate for truck/bus/JCB)
    const rawSteer = clamp(input.steer || 0, -1, 1);
    const steerResp = (3.5 + vehicle.steeringSensitivity * 2.8) / Math.max(0.75, vehicle.turnRadiusFactor * 0.7);
    state.steerInput += (rawSteer - state.steerInput) * Math.min(1, dt * steerResp);

    // 4. Longitudinal acceleration, engine curve, slope gravity, drag, braking
    const speedRatio = Math.max(0, state.speed) / vehicle.maxSpeedMs;
    const torqueCurve = Math.max(0.45, 1 - Math.pow(Math.min(1.05, speedRatio), 2.1) * 0.55);

    let accel = 0;
    const wantBrake = Boolean(input.brake);
    const wantHandbrake = Boolean(input.handbrake);
    state.braking = (wantBrake && state.speed > 0.4) || wantHandbrake;
    state.handbraking = wantHandbrake;

    if (wantHandbrake) {
      if (state.speed > 0.2) {
        accel -= vehicle.handbrakeDecel * grip;
      } else if (state.speed < -0.2) {
        accel += vehicle.handbrakeDecel * grip;
      } else {
        state.speed = 0;
      }
    } else if (wantBrake) {
      if (state.speed > 0.35) {
        accel -= vehicle.brakeMs2 * (0.75 + 0.25 * grip);
      } else {
        // Reverse gently when stopped
        const revRatio = Math.abs(Math.min(0, state.speed)) / vehicle.maxReverseMs;
        accel -= vehicle.accelMs2 * 0.55 * Math.max(0.1, 1 - revRatio);
      }
    } else if (state.throttle > 0.01) {
      accel += vehicle.accelMs2 * state.throttle * torqueCurve * (0.8 + 0.2 * grip);
    }

    // Slope gravity effect with vehicle climbing torque!
    // Steep uphill hurts low-torque vehicles much more than Tractor/JCB.
    const slope = seg.slope || 0;
    if (seg.inLoop) {
      // Smooth loop momentum assist so slower vehicles can still enjoy 360° loops
      // when player actively holds throttle, while sports cars fly smoothly!
      if (state.throttle > 0.2) {
        const minLoopSpeed = Math.max(vehicle.maxSpeedMs * 0.92, 24.0);
        if (state.speed < minLoopSpeed) {
          accel += 16.5 * state.throttle;
        }
      } else {
        accel -= 3.5 * Math.sin(seg.loopAngle || 0);
      }
    } else if (slope > 0.01) {
      const climbMitigation = clamp(1.0 / vehicle.climbTorque, 0.32, 1.35);
      accel -= GRAVITY * slope * climbMitigation * 0.85;
      // Extra climbing push when holding throttle uphill
      if (state.throttle > 0.1) {
        accel += GRAVITY * slope * (vehicle.climbTorque - 0.85) * 0.45 * state.throttle;
      }
    } else if (slope < -0.01) {
      // Downhill acceleration boost (gentle so it stays controllable)
      accel -= GRAVITY * slope * 0.65;
    }

    // Boost pads (positioned before loops & stunt sections)
    state.onBoost = Boolean(seg.boostPad);
    if (state.onBoost && state.throttle > 0.05) {
      accel += 18.0;
      const boostCap = Math.max(vehicle.maxSpeedMs * 1.48, 34.0);
      if (state.speed < boostCap) {
        state.speed = Math.min(boostCap, state.speed + 11.0 * dt);
      }
    }

    // Natural rolling resistance + aerodynamic drag (never climbs on its own)
    const rollingDrag = state.offRoad ? 3.2 : 0.72;
    const aeroDrag = 0.0014 * state.speed * Math.abs(state.speed);
    if (Math.abs(state.speed) > 0.05) {
      accel -= Math.sign(state.speed) * rollingDrag + aeroDrag;
    }

    state.speed += accel * dt;

    // Gentle speed caps (allow slight overspeed downhill or on boost pad)
    const hardMax = state.onBoost || seg.inLoop
      ? Math.max(vehicle.maxSpeedMs * 1.5, 36.0)
      : slope < -0.05
        ? vehicle.maxSpeedMs * 1.18
        : vehicle.maxSpeedMs;
    if (state.speed > hardMax) {
      state.speed += (hardMax - state.speed) * Math.min(1, dt * 3.5);
    }
    if (state.speed < -vehicle.maxReverseMs) {
      state.speed = -vehicle.maxReverseMs;
    }
    // Snap tiny creeping drift to complete stop when no input
    if (!input.accelerate && !wantBrake && Math.abs(state.speed) < 0.25 && Math.abs(slope) < 0.03) {
      state.speed = 0;
    }

    // Off-road surface check
    const halfRoad = seg.width * 0.5;
    const halfVeh = vehicle.widthM * 0.5;
    const maxLat = halfRoad - halfVeh * 0.65;
    state.offRoad = Math.abs(state.lat) > maxLat + 0.15;
    if (state.offRoad && state.speed > 4) {
      // Shoulder rumble slows slightly
      state.speed *= Math.max(0.85, 1 - 1.35 * dt);
      state.bounceVel += (Math.random() - 0.5) * 40 * dt;
    }

    // 5. Lateral steering + centrifugal corner force
    // Responsive turning at all forward speeds, gentler when almost stopped
    const absSpd = Math.abs(state.speed);
    const speedSteerFactor = absSpd < 0.2 ? 0 : Math.min(1.0, Math.sqrt(absSpd / 12.0));
    const revSign = state.speed >= -0.05 ? 1 : -1;

    // Steer force depends on vehicle sensitivity, turning radius, grip & handbrake drift
    const hbTurnBonus = wantHandbrake ? 1.32 : 1.0;
    const steerAuthority =
      (10.8 * vehicle.steeringSensitivity * hbTurnBonus) /
      Math.max(0.8, vehicle.turnRadiusFactor);

    const desiredLatVel = state.steerInput * steerAuthority * speedSteerFactor * revSign;

    // Centrifugal force pushing outward on curves (less intense on low speed)
    const curveForce = seg.inLoop ? 0 : seg.curvature * state.speed * state.speed * 0.62;
    const driftFactor = clamp(grip * (wantHandbrake ? 0.68 : 1.0), 0.35, 1.15);

    const targetLatVel = desiredLatVel - curveForce / Math.max(0.55, driftFactor);
    const latResponsiveness = clamp(6.5 * driftFactor / Math.max(0.7, vehicle.turnRadiusFactor * 0.8), 2.8, 12.0);
    state.latVel += (targetLatVel - state.latVel) * Math.min(1, dt * latResponsiveness);

    // Zero lateral drift when stationary
    if (absSpd < 0.15) {
      state.latVel *= Math.max(0, 1 - dt * 10);
    }

    state.lat += state.latVel * dt;

    // 6. Soft guardrail / shoulder containment (never traps or lets car vanish)
    const wallLimit = halfRoad + (seg.structure === "bridge" || seg.structure === "tunnel" ? -halfVeh * 0.55 : 0.8);
    if (Math.abs(state.lat) > wallLimit) {
      state.lat = Math.sign(state.lat) * wallLimit;
      if (Math.sign(state.latVel) === Math.sign(state.lat)) {
        state.latVel *= -0.25;
      }
      if (state.speed > 5) {
        state.speed *= Math.max(0.78, 1 - 0.9 * dt);
        state.shakeAmp = Math.max(state.shakeAmp, 3.5);
      }
    }

    // 7. Advance along spline arc length
    state.s += state.speed * dt;
    if (state.s < 0) {
      state.s = 0;
      if (state.speed < 0) state.speed = 0;
    }

    // 8. Speed bump suspension jolt
    if (seg.speedBump && seg.index !== state.lastBumpSeg && absSpd > 3.0) {
      state.lastBumpSeg = seg.index;
      const bumpStrength = Math.min(1.5, absSpd / 22);
      state.bounceVel -= 62 * bumpStrength * (vehicle.bounceFactor || 0.8);
      state.shakeAmp = Math.max(state.shakeAmp, 4.5 * bumpStrength);
      // Slight gentle slowdown if hitting speed bump very fast
      if (absSpd > 18) {
        state.speed *= 0.89;
      }
      return { event: "speedBump", intensity: bumpStrength };
    }

    // 9. Spring-damper suspension bounce
    const springK = 110;
    const damp = 12;
    const bounceForce = -springK * state.bounceY - damp * state.bounceVel;
    state.bounceVel += bounceForce * dt;
    state.bounceY += state.bounceVel * dt;
    state.bounceY = clamp(state.bounceY, -14, 14);

    // 10. Wheel spin & trailer articulation (for Tractor with Trolley!)
    state.wheelSpin += state.speed * dt * 0.55;
    if (vehicle.hasTrailer) {
      const targetArt = clamp(-state.steerInput * 0.95 - (seg.curvature * state.speed * 0.25), -1.1, 1.1);
      state.trailerAngVel += (targetArt - state.trailerAngle) * 14 * dt;
      state.trailerAngVel *= Math.max(0, 1 - 6.5 * dt);
      state.trailerAngle = clamp(state.trailerAngle + state.trailerAngVel * dt, -1.0, 1.0);
    } else {
      state.trailerAngle = 0;
    }

    // Decay feedback timers
    if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt);
    if (state.shakeAmp > 0) state.shakeAmp = Math.max(0, state.shakeAmp - dt * 18);

    return null;
  }

  global.RacingPhysics = {
    createState,
    step,
    clamp
  };
})(window);
