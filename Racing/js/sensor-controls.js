/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Motion Sensor Steering
   Uses DeviceOrientationEvent (gyroscope/tilt) where supported.
   Handles iOS permission prompt via explicit user gesture, calibration,
   sensitivity scaling, deadzone, landscape/portrait orientation mapping,
   and graceful fallback to virtual steering wheel.
   ============================================================================ */
(function (global) {
  "use strict";

  const state = {
    supported: typeof global.DeviceOrientationEvent !== "undefined",
    needsPermission: typeof global.DeviceOrientationEvent !== "undefined" &&
      typeof global.DeviceOrientationEvent.requestPermission === "function",
    enabled: false,
    permissionGranted: false,
    permissionDenied: false,
    rawTiltDeg: 0,
    calibratedOffset: 0,
    sensitivity: 1.2,
    deadzoneDeg: 2.2,
    steerValue: 0,
    statusText: "Off",
    onStatusChange: null
  };

  let listening = false;

  function getScreenAngle() {
    if (global.screen && global.screen.orientation && typeof global.screen.orientation.angle === "number") {
      return global.screen.orientation.angle;
    }
    if (typeof global.orientation === "number") {
      return global.orientation;
    }
    return 0;
  }

  function handleOrientation(event) {
    if (!state.enabled) return;
    const gamma = typeof event.gamma === "number" ? event.gamma : null;
    const beta = typeof event.beta === "number" ? event.beta : null;
    if (gamma === null && beta === null) return;

    const angle = ((getScreenAngle() % 360) + 360) % 360;
    let tilt = 0;
    if (angle === 90) {
      // Landscape left (phone rotated counter-clockwise)
      tilt = beta !== null ? beta : 0;
    } else if (angle === 270) {
      // Landscape right (phone rotated clockwise)
      tilt = beta !== null ? -beta : 0;
    } else if (angle === 180) {
      tilt = gamma !== null ? -gamma : 0;
    } else {
      // Portrait default
      tilt = gamma !== null ? gamma : 0;
    }

    state.rawTiltDeg = tilt;
    const adjusted = tilt - state.calibratedOffset;
    const absAdj = Math.abs(adjusted);

    if (absAdj < state.deadzoneDeg) {
      state.steerValue = 0;
    } else {
      const sign = Math.sign(adjusted);
      const effective = (absAdj - state.deadzoneDeg) / 26; // full lock ~28 deg at 1.0x
      state.steerValue = Math.max(-1, Math.min(1, sign * effective * state.sensitivity));
    }
  }

  function notify() {
    if (typeof state.onStatusChange === "function") {
      state.onStatusChange({
        supported: state.supported,
        enabled: state.enabled,
        permissionDenied: state.permissionDenied,
        statusText: state.statusText
      });
    }
  }

  function startListening() {
    if (listening) return;
    global.addEventListener("deviceorientation", handleOrientation, { passive: true });
    listening = true;
  }

  function stopListening() {
    if (!listening) return;
    global.removeEventListener("deviceorientation", handleOrientation);
    listening = false;
    state.steerValue = 0;
  }

  /**
   * Must be called from a user click/tap gesture so iOS/browsers allow prompt.
   * Resolves to { ok: boolean, message: string }.
   */
  async function enable() {
    if (!state.supported) {
      state.enabled = false;
      state.statusText = "Not supported — using virtual steering";
      notify();
      return { ok: false, message: state.statusText };
    }

    if (state.needsPermission && !state.permissionGranted) {
      try {
        const res = await global.DeviceOrientationEvent.requestPermission();
        if (res === "granted") {
          state.permissionGranted = true;
          state.permissionDenied = false;
        } else {
          state.permissionDenied = true;
          state.enabled = false;
          state.statusText = "Permission denied — fallback to wheel";
          notify();
          return { ok: false, message: state.statusText };
        }
      } catch (_err) {
        state.permissionDenied = true;
        state.enabled = false;
        state.statusText = "Sensor blocked — fallback to wheel";
        notify();
        return { ok: false, message: state.statusText };
      }
    }

    state.enabled = true;
    state.permissionDenied = false;
    state.statusText = "Active";
    startListening();
    notify();
    return { ok: true, message: "Tilt steering active" };
  }

  function disable() {
    state.enabled = false;
    state.steerValue = 0;
    stopListening();
    state.statusText = "Off";
    notify();
  }

  function calibrate() {
    state.calibratedOffset = state.rawTiltDeg;
    state.steerValue = 0;
    state.statusText = state.enabled ? "Calibrated!" : state.statusText;
    notify();
    return state.calibratedOffset;
  }

  function setSensitivity(val) {
    const n = Number(val);
    if (Number.isFinite(n)) {
      state.sensitivity = Math.max(0.5, Math.min(2.5, n));
    }
  }

  function setOffset(val) {
    const n = Number(val);
    if (Number.isFinite(n)) {
      state.calibratedOffset = Math.max(-45, Math.min(45, n));
    }
  }

  function getValue() {
    return state.enabled ? state.steerValue : 0;
  }

  function getStatus() {
    return {
      supported: state.supported,
      needsPermission: state.needsPermission,
      enabled: state.enabled,
      permissionDenied: state.permissionDenied,
      sensitivity: state.sensitivity,
      calibratedOffset: state.calibratedOffset,
      rawTiltDeg: state.rawTiltDeg,
      steerValue: state.steerValue,
      statusText: state.statusText
    };
  }

  global.SensorControls = {
    enable,
    disable,
    calibrate,
    setSensitivity,
    setOffset,
    getValue,
    getStatus,
    setStatusListener(fn) { state.onStatusChange = fn; }
  };
})(window);
