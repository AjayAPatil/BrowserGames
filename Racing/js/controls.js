/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Input Controls Manager
   Combines Keyboard (Arrows + WASD + Space + P/Esc + R), rotatable multi-touch
   virtual steering wheel, optional arrow buttons, long-press accelerator/brake/
   handbrake pedals, and gyroscope motion sensor steering.
   ============================================================================ */
(function (global) {
  "use strict";

  const keys = new Set();
  const touch = {
    gas: false,
    brake: false,
    handbrake: false,
    left: false,
    right: false
  };

  let wheelEl = null;
  let wheelActiveId = null;
  let wheelPrevAngle = 0;
  let wheelAngleDeg = 0; // -120..120 visual rotation
  const WHEEL_MAX_DEG = 115;

  let steerMode = "wheel"; // "wheel" | "buttons" | "sensor"
  let steerSensitivity = 1.0;
  let keySteerVal = 0;
  let active = false;
  let callbacks = {};
  let boundCleanups = [];

  function preventGameKey(code) {
    return (
      code === "ArrowUp" || code === "ArrowDown" ||
      code === "ArrowLeft" || code === "ArrowRight" ||
      code === "Space"
    );
  }

  function bindEvent(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    boundCleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  function updateWheelVisual() {
    if (!wheelEl) return;
    wheelEl.style.transform = `rotate(${wheelAngleDeg.toFixed(1)}deg)`;
  }

  function resetAllInputs() {
    keys.clear();
    touch.gas = false;
    touch.brake = false;
    touch.handbrake = false;
    touch.left = false;
    touch.right = false;
    wheelActiveId = null;
    wheelAngleDeg = 0;
    keySteerVal = 0;
    updateWheelVisual();
    document.querySelectorAll(".pedal-btn.pressed, .steer-btn.pressed").forEach((el) => {
      el.classList.remove("pressed");
    });
  }

  function init(elements, cbs) {
    destroy();
    callbacks = cbs || {};
    wheelEl = elements.wheel || null;

    // Keyboard listeners
    bindEvent(global, "keydown", (e) => {
      if (preventGameKey(e.code) && active) {
        e.preventDefault();
      }
      if (e.repeat && (e.code === "KeyP" || e.code === "Escape" || e.code === "KeyR")) {
        return;
      }
      if (e.code === "KeyP" || e.code === "Escape") {
        if (callbacks.onTogglePause) callbacks.onTogglePause();
        return;
      }
      if (e.code === "KeyR" && active) {
        if (callbacks.onRestart) callbacks.onRestart();
        return;
      }
      keys.add(e.code);
      if (active && global.RacingAudio) global.RacingAudio.unlock();
    }, { passive: false });

    bindEvent(global, "keyup", (e) => {
      keys.delete(e.code);
    });

    bindEvent(global, "blur", resetAllInputs);
    bindEvent(global, "pagehide", resetAllInputs);
    if (document && document.addEventListener) {
      bindEvent(document, "visibilitychange", () => {
        if (document.hidden) resetAllInputs();
      });
    }

    // Virtual steering wheel multi-touch pointer drag
    if (wheelEl) {
      const getAngle = (clientX, clientY) => {
        const rect = wheelEl.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
      };

      bindEvent(wheelEl, "pointerdown", (e) => {
        if (wheelActiveId !== null) return;
        e.preventDefault();
        if (global.RacingAudio) global.RacingAudio.unlock();
        wheelActiveId = e.pointerId;
        try { wheelEl.setPointerCapture(e.pointerId); } catch (_err) { /* ignore */ }
        wheelPrevAngle = getAngle(e.clientX, e.clientY);
        wheelEl.classList.add("dragging");
      }, { passive: false });

      bindEvent(wheelEl, "pointermove", (e) => {
        if (e.pointerId !== wheelActiveId) return;
        e.preventDefault();
        const ang = getAngle(e.clientX, e.clientY);
        let delta = ang - wheelPrevAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        wheelPrevAngle = ang;
        wheelAngleDeg = Math.max(-WHEEL_MAX_DEG, Math.min(WHEEL_MAX_DEG, wheelAngleDeg + delta));
        updateWheelVisual();
      }, { passive: false });

      const endWheel = (e) => {
        if (e.pointerId !== wheelActiveId) return;
        wheelActiveId = null;
        wheelEl.classList.remove("dragging");
        try { wheelEl.releasePointerCapture(e.pointerId); } catch (_err) { /* ignore */ }
      };
      bindEvent(wheelEl, "pointerup", endWheel);
      bindEvent(wheelEl, "pointercancel", endWheel);
      bindEvent(wheelEl, "lostpointercapture", endWheel);
    }

    // Helper for hold-to-activate touch/mouse buttons (multi-touch safe!)
    const bindHold = (el, keyName) => {
      if (!el) return;
      const activeIds = new Set();
      const setOn = () => {
        touch[keyName] = activeIds.size > 0;
        el.classList.toggle("pressed", touch[keyName]);
      };

      bindEvent(el, "pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        if (global.RacingAudio) global.RacingAudio.unlock();
        activeIds.add(e.pointerId);
        try { el.setPointerCapture(e.pointerId); } catch (_err) { /* ignore */ }
        setOn();
      }, { passive: false });

      const release = (e) => {
        activeIds.delete(e.pointerId);
        setOn();
      };
      bindEvent(el, "pointerup", release);
      bindEvent(el, "pointercancel", release);
      bindEvent(el, "lostpointercapture", (e) => {
        if (e && typeof e.pointerId === "number") activeIds.delete(e.pointerId);
        else activeIds.clear();
        setOn();
      });
      bindEvent(el, "contextmenu", (e) => e.preventDefault());
    };

    bindHold(elements.gasBtn, "gas");
    bindHold(elements.brakeBtn, "brake");
    bindHold(elements.handbrakeBtn, "handbrake");
    bindHold(elements.leftBtn, "left");
    bindHold(elements.rightBtn, "right");
  }

  function destroy() {
    boundCleanups.forEach((fn) => fn());
    boundCleanups = [];
    wheelEl = null;
    resetAllInputs();
  }

  function setActive(flag) {
    active = Boolean(flag);
    if (!active) resetAllInputs();
  }

  function setSteerMode(mode) {
    if (mode === "wheel" || mode === "buttons" || mode === "sensor") {
      steerMode = mode;
    }
  }

  function setSensitivity(val) {
    const n = Number(val);
    if (Number.isFinite(n)) steerSensitivity = Math.max(0.4, Math.min(2.0, n));
  }

  /**
   * Sample combined input frame for physics engine.
   */
  function sample(dt) {
    const kGas = keys.has("ArrowUp") || keys.has("KeyW");
    const kBrake = keys.has("ArrowDown") || keys.has("KeyS");
    const kLeft = keys.has("ArrowLeft") || keys.has("KeyA");
    const kRight = keys.has("ArrowRight") || keys.has("KeyD");
    const kHand = keys.has("Space");

    // Keyboard smooth ramping for natural feel
    const kTarget = (kRight ? 1 : 0) - (kLeft ? 1 : 0);
    const kRate = kTarget !== 0 ? 7.5 : 9.0;
    keySteerVal += (kTarget - keySteerVal) * Math.min(1, dt * kRate);
    if (kTarget === 0 && Math.abs(keySteerVal) < 0.01) keySteerVal = 0;

    // Self-center virtual steering wheel smoothly when not held
    if (wheelActiveId === null && wheelAngleDeg !== 0) {
      if (kTarget !== 0) {
        wheelAngleDeg += (kTarget * 78 - wheelAngleDeg) * Math.min(1, dt * 8);
      } else {
        wheelAngleDeg *= Math.max(0, 1 - dt * 9.5);
        if (Math.abs(wheelAngleDeg) < 0.5) wheelAngleDeg = 0;
      }
      updateWheelVisual();
    } else if (wheelActiveId === null && kTarget !== 0) {
      wheelAngleDeg = kTarget * 62;
      updateWheelVisual();
    }

    const wheelSteer = (wheelActiveId !== null ? wheelAngleDeg / WHEEL_MAX_DEG : 0) * steerSensitivity;
    const btnSteer = ((touch.right ? 1 : 0) - (touch.left ? 1 : 0)) * steerSensitivity;
    const sensorSteer = steerMode === "sensor" && global.SensorControls
      ? global.SensorControls.getValue()
      : 0;

    // Rotate wheel gently to echo tilt steering when sensor is active
    if (steerMode === "sensor" && wheelActiveId === null && Math.abs(sensorSteer) > 0.01) {
      wheelAngleDeg = sensorSteer * WHEEL_MAX_DEG * 0.85;
      updateWheelVisual();
    }

    let steer = 0;
    if (Math.abs(wheelSteer) > 0.02) steer = wheelSteer;
    else if (Math.abs(btnSteer) > 0.02) steer = btnSteer;
    else if (Math.abs(kTarget) > 0 || Math.abs(keySteerVal) > 0.01) steer = keySteerVal * steerSensitivity;
    else if (steerMode === "sensor") steer = sensorSteer;

    steer = Math.max(-1, Math.min(1, steer));

    return {
      accelerate: kGas || touch.gas,
      brake: kBrake || touch.brake,
      handbrake: kHand || touch.handbrake,
      steer,
      wheelValue: wheelAngleDeg / WHEEL_MAX_DEG
    };
  }

  function getDebugState() {
    return {
      steerMode,
      steerSensitivity,
      wheelValue: wheelAngleDeg / WHEEL_MAX_DEG,
      touchGas: touch.gas,
      touchBrake: touch.brake,
      touchHandbrake: touch.handbrake,
      touchLeft: touch.left,
      touchRight: touch.right
    };
  }

  global.RacingControls = {
    init,
    destroy,
    resetAllInputs,
    setActive,
    setSteerMode,
    setSensitivity,
    sample,
    getDebugState
  };
})(window);
