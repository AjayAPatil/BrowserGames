/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Motion Sensor Steering
   Uses DeviceOrientationEvent (tilt/gyroscope) where supported.
   Handles:
   - Explicit user-gesture DeviceOrientationEvent.requestPermission()
   - Permission granted, denied, API unavailable, unsupported, insecure origin,
     and available-but-no-readings states
   - Duplicate/repeated request guards & safe error handling
   - Proper listener registration/unregistration & visibility cleanup
   - Guided center calibration, configurable sensitivity & deadzone, and
     smoothed exponential low-pass filtering for steady steering
   - Graceful automatic fallback recommendation to touch buttons
   ============================================================================ */
(function (global) {
  "use strict";

  const NO_READINGS_TIMEOUT_MS = 1800;

  const isSupported = typeof global.DeviceOrientationEvent !== "undefined";
  const hasPermissionApi = isSupported &&
    typeof global.DeviceOrientationEvent.requestPermission === "function";

  const state = {
    supported: isSupported,
    needsPermission: hasPermissionApi,
    secureContext: global.isSecureContext !== false,
    enabled: false,
    permissionState: isSupported ? (hasPermissionApi ? "unknown" : "unavailable") : "unsupported",
    permissionGranted: false,
    permissionDenied: false,
    hasReading: false,
    fallbackRecommended: false,
    rawTiltDeg: 0,
    smoothedTiltDeg: 0,
    calibratedOffset: 0,
    sensitivity: 1.2,
    deadzoneDeg: 3.0,
    smoothing: 0.25,
    steerValue: 0,
    statusText: "Off — touch controls ready.",
    onStatusChange: null
  };

  let listening = false;
  let requestInFlight = false;
  let noReadingsTimer = null;
  let lastAngle = null;
  let listenersBound = false;

  function getScreenAngle() {
    if (global.screen && global.screen.orientation && typeof global.screen.orientation.angle === "number") {
      return ((global.screen.orientation.angle % 360) + 360) % 360;
    }
    if (typeof global.orientation === "number") {
      return ((global.orientation % 360) + 360) % 360;
    }
    return 0;
  }

  function clearNoReadingsTimer() {
    if (noReadingsTimer !== null) {
      global.clearTimeout(noReadingsTimer);
      noReadingsTimer = null;
    }
  }

  function scheduleNoReadingsCheck() {
    clearNoReadingsTimer();
    noReadingsTimer = global.setTimeout(() => {
      noReadingsTimer = null;
      if (!state.enabled || state.hasReading) return;
      state.enabled = false;
      state.steerValue = 0;
      state.permissionState = "no-readings";
      state.fallbackRecommended = true;
      state.statusText = "Tilt sensor available, but no readings received — touch buttons enabled.";
      stopListening();
      notify();
    }, NO_READINGS_TIMEOUT_MS);
  }

  function computeSteerFromTilt(tiltDeg) {
    const adjusted = tiltDeg - state.calibratedOffset;
    const absAdj = Math.abs(adjusted);

    if (absAdj <= state.deadzoneDeg) {
      return 0;
    }
    const sign = Math.sign(adjusted);
    // Smooth curve past dead zone; full lock around ~28° at 1.0x sensitivity
    const effective = (absAdj - state.deadzoneDeg) / 26;
    return Math.max(-1, Math.min(1, sign * effective * state.sensitivity));
  }

  function handleOrientation(event) {
    if (!state.enabled || !event) return;
    const gamma = typeof event.gamma === "number" && Number.isFinite(event.gamma) ? event.gamma : null;
    const beta = typeof event.beta === "number" && Number.isFinite(event.beta) ? event.beta : null;
    if (gamma === null && beta === null) return;

    const angle = getScreenAngle();
    let tilt = 0;
    if (angle === 90) {
      // Landscape left (top of phone points left)
      tilt = beta !== null ? beta : 0;
    } else if (angle === 270) {
      // Landscape right (top of phone points right)
      tilt = beta !== null ? -beta : 0;
    } else if (angle === 180) {
      tilt = gamma !== null ? -gamma : 0;
    } else {
      // Portrait default
      tilt = gamma !== null ? gamma : 0;
    }

    // Clamp extreme flip angles
    tilt = Math.max(-85, Math.min(85, tilt));

    const firstReading = !state.hasReading;
    const angleChanged = lastAngle !== null && lastAngle !== angle;
    lastAngle = angle;

    state.rawTiltDeg = tilt;

    if (firstReading || angleChanged) {
      state.hasReading = true;
      clearNoReadingsTimer();
      state.smoothedTiltDeg = tilt;
      if (state.permissionState === "unavailable" || state.permissionState === "requesting" || state.permissionState === "unknown") {
        state.permissionState = "granted";
        state.permissionGranted = true;
        state.permissionDenied = false;
      }
      state.fallbackRecommended = false;
      state.statusText = "Tilt steering active. Tap Calibrate while holding straight if needed.";
      notify();
    } else {
      // Low-pass exponential smoothing to prevent jittery steering
      state.smoothedTiltDeg = state.smoothedTiltDeg + (tilt - state.smoothedTiltDeg) * state.smoothing;
    }

    state.steerValue = computeSteerFromTilt(state.smoothedTiltDeg);
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      state.steerValue = 0;
      clearNoReadingsTimer();
      stopListening();
    } else if (state.enabled) {
      startListening();
      if (!state.hasReading) scheduleNoReadingsCheck();
    }
  }

  function handleOrientationReset() {
    if (!state.enabled) return;
    lastAngle = null;
    state.steerValue = 0;
  }

  function bindGlobalListeners() {
    if (listenersBound) return;
    if (global.document && global.document.addEventListener) {
      global.document.addEventListener("visibilitychange", handleVisibilityChange);
    }
    global.addEventListener("orientationchange", handleOrientationReset);
    listenersBound = true;
  }

  function unbindGlobalListeners() {
    if (!listenersBound) return;
    if (global.document && global.document.removeEventListener) {
      global.document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    global.removeEventListener("orientationchange", handleOrientationReset);
    listenersBound = false;
  }

  function notify() {
    if (typeof state.onStatusChange === "function") {
      try {
        state.onStatusChange(getStatus());
      } catch (_err) {
        // Never crash game loop due to status UI listeners
      }
    }
  }

  function startListening() {
    if (listening || !state.supported) return;
    try {
      global.addEventListener("deviceorientation", handleOrientation, { passive: true });
      listening = true;
      bindGlobalListeners();
    } catch (_err) {
      listening = false;
      state.enabled = false;
      state.permissionState = "unsupported";
      state.fallbackRecommended = true;
      state.statusText = "Unable to start tilt sensor — touch buttons enabled.";
      notify();
    }
  }

  function stopListening() {
    clearNoReadingsTimer();
    if (!listening) return;
    try {
      global.removeEventListener("deviceorientation", handleOrientation);
    } catch (_err) {
      // Ignore cleanup errors
    }
    listening = false;
    state.steerValue = 0;
  }

  function failWith(permState, message) {
    state.enabled = false;
    state.steerValue = 0;
    state.permissionState = permState;
    state.permissionDenied = permState === "denied";
    state.fallbackRecommended = true;
    state.statusText = message;
    stopListening();
    notify();
    return { ok: false, state: permState, message, fallbackMode: "buttons" };
  }

  /**
   * Must be called from an explicit user interaction (click/tap) so browsers
   * that implement DeviceOrientationEvent.requestPermission() allow the prompt.
   * Never crashes the game on error or denial.
   */
  async function enable(opts) {
    const isRetry = Boolean(opts && opts.isRetry);

    // Re-check dynamically in case tests or polyfills inject/remove API
    state.supported = typeof global.DeviceOrientationEvent !== "undefined";
    state.needsPermission = state.supported &&
      typeof global.DeviceOrientationEvent.requestPermission === "function";
    state.secureContext = global.isSecureContext !== false;

    if (!state.supported) {
      return failWith("unsupported", "Tilt sensor is not supported on this device — touch buttons enabled.");
    }

    if (!state.secureContext) {
      return failWith("insecure", "Tilt sensor requires HTTPS — touch buttons enabled.");
    }

    if (requestInFlight) {
      return { ok: false, state: "requesting", message: "Permission request already in progress…", fallbackMode: "buttons" };
    }

    // Avoid repeatedly re-requesting after a denial unless user explicitly clicks Retry
    if (state.permissionDenied && !isRetry && state.needsPermission) {
      return failWith("denied", "Tilt permission denied — touch buttons enabled. Tap Retry Permission to try again.");
    }

    if (state.needsPermission && (!state.permissionGranted || isRetry)) {
      requestInFlight = true;
      state.permissionState = "requesting";
      state.statusText = "Requesting motion sensor permission…";
      notify();

      try {
        const res = await global.DeviceOrientationEvent.requestPermission();
        if (res === "granted") {
          state.permissionGranted = true;
          state.permissionDenied = false;
          state.permissionState = "granted";
          state.fallbackRecommended = false;
        } else {
          return failWith("denied", "Tilt permission denied — touch buttons enabled. You can continue playing or retry.");
        }
      } catch (_err) {
        return failWith("denied", "Tilt permission blocked or denied — touch buttons enabled.");
      } finally {
        requestInFlight = false;
      }
    } else if (!state.needsPermission) {
      // Browsers like Android Chrome don't expose requestPermission()
      state.permissionState = "unavailable";
      state.permissionDenied = false;
      state.fallbackRecommended = false;
    }

    state.hasReading = false;
    state.steerValue = 0;
    lastAngle = null;
    state.enabled = true;
    state.statusText = state.needsPermission
      ? "Permission granted — waiting for sensor readings…"
      : "Permission API unavailable — listening for tilt readings…";
    startListening();
    notify();
    scheduleNoReadingsCheck();

    return {
      ok: true,
      state: state.permissionState,
      message: state.statusText
    };
  }

  function retryPermission() {
    state.permissionDenied = false;
    state.hasReading = false;
    return enable({ isRetry: true });
  }

  function disable(reasonText) {
    state.enabled = false;
    state.steerValue = 0;
    state.fallbackRecommended = false;
    stopListening();
    state.statusText = reasonText || "Off — touch controls active.";
    notify();
  }

  function destroy() {
    disable();
    unbindGlobalListeners();
  }

  function calibrate() {
    if (!state.supported) {
      return { ok: false, offset: state.calibratedOffset, message: "Tilt sensor is not supported on this device." };
    }
    if (!state.hasReading) {
      state.statusText = state.enabled
        ? "Hold your phone straight — waiting for a tilt reading before calibrating."
        : "Enable Tilt Steering first, hold your phone straight, then tap Calibrate.";
      notify();
      return { ok: false, offset: state.calibratedOffset, message: state.statusText };
    }
    state.calibratedOffset = Math.max(-45, Math.min(45, state.smoothedTiltDeg));
    state.steerValue = 0;
    state.statusText = "Calibrated! Straight position saved.";
    notify();
    return { ok: true, offset: state.calibratedOffset, message: state.statusText };
  }

  function setSensitivity(val) {
    const n = Number(val);
    if (Number.isFinite(n)) {
      state.sensitivity = Math.max(0.5, Math.min(2.5, n));
    }
  }

  function setDeadzone(val) {
    const n = Number(val);
    if (Number.isFinite(n)) {
      state.deadzoneDeg = Math.max(0.5, Math.min(10, n));
    }
  }

  function setSmoothing(val) {
    const n = Number(val);
    if (Number.isFinite(n)) {
      state.smoothing = Math.max(0.08, Math.min(1.0, n));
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
      secureContext: state.secureContext,
      enabled: state.enabled,
      permissionState: state.permissionState,
      permissionGranted: state.permissionGranted,
      permissionDenied: state.permissionDenied,
      hasReading: state.hasReading,
      fallbackRecommended: state.fallbackRecommended,
      sensitivity: state.sensitivity,
      deadzoneDeg: state.deadzoneDeg,
      smoothing: state.smoothing,
      calibratedOffset: state.calibratedOffset,
      rawTiltDeg: state.rawTiltDeg,
      smoothedTiltDeg: state.smoothedTiltDeg,
      steerValue: state.steerValue,
      statusText: state.statusText
    };
  }

  global.SensorControls = {
    enable,
    retryPermission,
    disable,
    destroy,
    calibrate,
    setSensitivity,
    setDeadzone,
    setSmoothing,
    setOffset,
    getValue,
    getStatus,
    setStatusListener(fn) { state.onStatusChange = fn; }
  };
})(window);
