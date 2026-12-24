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

  const NO_READINGS_TIMEOUT_MS = 3500;
  const MOTION_GRACE_MS = 400;
  const RAD_TO_DEG = 180 / Math.PI;

  function checkSecureContext() {
    if (global.isSecureContext === false) return false;
    if (typeof global.isSecureContext === "boolean") return global.isSecureContext;
    const loc = global.location;
    if (!loc || !loc.protocol) return true;
    if (loc.protocol === "https:") return true;
    const host = loc.hostname || "";
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  }

  function currentOriginHint() {
    const loc = global.location;
    if (loc && loc.protocol) {
      return `current: ${loc.protocol}//${loc.host || ""}`;
    }
    return "open via https://";
  }

  const isSecure = checkSecureContext();
  const isSupported = typeof global.DeviceOrientationEvent !== "undefined";
  const hasPermissionApi = isSupported &&
    typeof global.DeviceOrientationEvent.requestPermission === "function";

  const state = {
    supported: isSupported,
    needsPermission: hasPermissionApi,
    secureContext: isSecure,
    enabled: false,
    permissionState: !isSecure
      ? "insecure"
      : isSupported
        ? (hasPermissionApi ? "unknown" : "unavailable")
        : "unsupported",
    permissionGranted: false,
    permissionDenied: false,
    hasReading: false,
    fallbackRecommended: false,
    activeSource: null, // "orientation" | "orientation-absolute" | "motion" | null
    readingCount: 0,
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
  let motionGraceTimer = null;
  let motionFallbackAllowed = false;
  let motionPolarity = 0; // +1 Android/W3C, -1 inverted (iOS Safari), 0 undetected
  let lastAngle = null;
  let orientationChangedPending = false;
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

  function clearNoReadingsTimer() {
    if (noReadingsTimer !== null) {
      global.clearTimeout(noReadingsTimer);
      noReadingsTimer = null;
    }
  }

  function clearMotionGraceTimer() {
    if (motionGraceTimer !== null) {
      global.clearTimeout(motionGraceTimer);
      motionGraceTimer = null;
    }
  }

  function scheduleMotionGrace() {
    clearMotionGraceTimer();
    motionFallbackAllowed = false;
    motionGraceTimer = global.setTimeout(() => {
      motionGraceTimer = null;
      if (state.enabled && !state.hasReading) {
        motionFallbackAllowed = true;
      }
    }, MOTION_GRACE_MS);
  }

  function scheduleNoReadingsCheck() {
    clearNoReadingsTimer();
    noReadingsTimer = global.setTimeout(() => {
      noReadingsTimer = null;
      if (!state.enabled || state.hasReading) return;
      state.enabled = false;
      state.steerValue = 0;
      state.activeSource = null;
      state.permissionState = "no-readings";
      state.fallbackRecommended = true;
      state.statusText = "No tilt readings received — touch buttons enabled. Check motion sensor permissions or try Retry.";
      stopListening();
      notify();
    }, NO_READINGS_TIMEOUT_MS);
  }

  function sourceLabel(src) {
    if (src === "motion") return "accelerometer";
    if (src === "orientation-absolute") return "orientation (absolute)";
    return "gyroscope";
  }

  function applyTiltReading(rawTilt, source) {
    if (!state.enabled || !Number.isFinite(rawTilt)) return;

    const angle = getScreenAngle();
    // Clamp extreme flip angles
    const tilt = Math.max(-85, Math.min(85, rawTilt));

    const firstReading = !state.hasReading;
    const angleChanged = orientationChangedPending || (lastAngle !== null && lastAngle !== angle);
    const sourceChanged = state.activeSource !== source;
    lastAngle = angle;
    orientationChangedPending = false;

    state.rawTiltDeg = tilt;
    state.readingCount += 1;

    if (angleChanged && !firstReading) {
      // Orientation axis changed (e.g. portrait <-> landscape): clear previous axis offset
      state.calibratedOffset = 0;
    }

    if (firstReading || angleChanged || sourceChanged) {
      state.hasReading = true;
      state.activeSource = source;
      clearNoReadingsTimer();
      clearMotionGraceTimer();
      state.smoothedTiltDeg = tilt;
      if (state.permissionState === "unavailable" || state.permissionState === "requesting" || state.permissionState === "unknown") {
        state.permissionState = "granted";
        state.permissionGranted = true;
        state.permissionDenied = false;
      }
      state.fallbackRecommended = false;
      state.statusText = angleChanged && !firstReading
        ? `Orientation changed — tilt steering re-centered (${sourceLabel(source)}).`
        : `Tilt steering active (${sourceLabel(source)}). Hold straight & tap Calibrate if needed.`;
      notify();
    } else {
      // Low-pass exponential smoothing to prevent jittery steering
      state.smoothedTiltDeg = state.smoothedTiltDeg + (tilt - state.smoothedTiltDeg) * state.smoothing;
    }

    state.steerValue = computeSteerFromTilt(state.smoothedTiltDeg);
  }

  function extractOrientationTilt(event) {
    const gamma = typeof event.gamma === "number" && Number.isFinite(event.gamma) ? event.gamma : null;
    const beta = typeof event.beta === "number" && Number.isFinite(event.beta) ? event.beta : null;
    if (gamma === null && beta === null) return null;

    const angle = getScreenAngle();
    if (angle === 90) {
      // Landscape left (top of phone points left)
      return beta !== null ? beta : 0;
    }
    if (angle === 270) {
      // Landscape right (top of phone points right)
      return beta !== null ? -beta : 0;
    }
    if (angle === 180) {
      return gamma !== null ? -gamma : 0;
    }
    // Portrait default
    return gamma !== null ? gamma : 0;
  }

  function handleOrientation(event) {
    if (!state.enabled || !event) return;
    const tilt = extractOrientationTilt(event);
    if (tilt === null) return;
    applyTiltReading(tilt, "orientation");
  }

  function handleOrientationAbsolute(event) {
    if (!state.enabled || !event) return;
    // Prefer standard deviceorientation once it is actively providing readings
    if (state.activeSource === "orientation") return;
    const tilt = extractOrientationTilt(event);
    if (tilt === null) return;
    applyTiltReading(tilt, "orientation-absolute");
  }

  function handleMotion(event) {
    if (!state.enabled || !event) return;
    // Only use accelerometer fallback when orientation events haven't produced data
    if (state.activeSource === "orientation" || state.activeSource === "orientation-absolute") return;
    if (!state.hasReading && !motionFallbackAllowed) return;

    const acc = event.accelerationIncludingGravity;
    if (!acc) return;
    const ax = typeof acc.x === "number" && Number.isFinite(acc.x) ? acc.x : null;
    const ay = typeof acc.y === "number" && Number.isFinite(acc.y) ? acc.y : null;
    const az = typeof acc.z === "number" && Number.isFinite(acc.z) ? acc.z : null;
    if (ax === null || ay === null) return;
    const zVal = az !== null ? az : 0;

    const angle = getScreenAngle();
    if (motionPolarity === 0) {
      let dot = ay + zVal;
      if (angle === 180) dot = -ay + zVal;
      else if (angle === 90) dot = -ax + zVal;
      else if (angle === 270) dot = ax + zVal;
      if (Math.abs(dot) > 3.0) {
        motionPolarity = dot >= 0 ? 1 : -1;
      } else {
        motionPolarity = 1;
      }
    }

    const gx = ax * motionPolarity;
    const gy = ay * motionPolarity;
    const gz = zVal * motionPolarity;
    const inPlaneMag = Math.hypot(gx, gy);

    let tilt = 0;
    if (inPlaneMag < 1.5) {
      // Phone lying nearly flat face-up: measure tilt against vertical gravity axis
      const denom = Math.max(0.5, Math.abs(gz));
      if (angle === 90) tilt = Math.atan2(gy, denom) * RAD_TO_DEG;
      else if (angle === 270) tilt = Math.atan2(-gy, denom) * RAD_TO_DEG;
      else if (angle === 180) tilt = Math.atan2(gx, denom) * RAD_TO_DEG;
      else tilt = Math.atan2(-gx, denom) * RAD_TO_DEG;
    } else if (angle === 90) {
      tilt = Math.atan2(gy, -gx) * RAD_TO_DEG;
    } else if (angle === 270) {
      tilt = Math.atan2(-gy, gx) * RAD_TO_DEG;
    } else if (angle === 180) {
      tilt = Math.atan2(gx, -gy) * RAD_TO_DEG;
    } else {
      tilt = Math.atan2(-gx, gy) * RAD_TO_DEG;
    }

    applyTiltReading(tilt, "motion");
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      state.steerValue = 0;
      clearNoReadingsTimer();
      clearMotionGraceTimer();
      stopListening();
    } else if (state.enabled) {
      startListening();
      if (!state.hasReading) {
        scheduleMotionGrace();
        scheduleNoReadingsCheck();
      }
    }
  }

  function handleOrientationReset() {
    if (!state.enabled) return;
    orientationChangedPending = true;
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
      if ("ondeviceorientationabsolute" in global) {
        global.addEventListener("deviceorientationabsolute", handleOrientationAbsolute, { passive: true });
      }
      if (typeof global.DeviceMotionEvent !== "undefined") {
        global.addEventListener("devicemotion", handleMotion, { passive: true });
      }
      listening = true;
      bindGlobalListeners();
    } catch (_err) {
      listening = false;
      state.enabled = false;
      state.activeSource = null;
      state.permissionState = "unsupported";
      state.fallbackRecommended = true;
      state.statusText = "Unable to start tilt sensor — touch buttons enabled.";
      notify();
    }
  }

  function stopListening() {
    clearNoReadingsTimer();
    clearMotionGraceTimer();
    if (!listening) return;
    try {
      global.removeEventListener("deviceorientation", handleOrientation);
      global.removeEventListener("deviceorientationabsolute", handleOrientationAbsolute);
      global.removeEventListener("devicemotion", handleMotion);
    } catch (_err) {
      // Ignore cleanup errors
    }
    listening = false;
    state.steerValue = 0;
  }

  function failWith(permState, message) {
    state.enabled = false;
    state.steerValue = 0;
    state.activeSource = null;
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
    state.secureContext = checkSecureContext();
    state.supported = typeof global.DeviceOrientationEvent !== "undefined";
    state.needsPermission = state.supported &&
      typeof global.DeviceOrientationEvent.requestPermission === "function";

    // Check HTTPS first: mobile browsers (Chrome/Edge/Samsung) hide
    // DeviceOrientationEvent completely on insecure http:// origins.
    if (!state.secureContext) {
      return failWith(
        "insecure",
        `Tilt sensor requires HTTPS (${currentOriginHint()}) — touch buttons enabled.`
      );
    }

    if (!state.supported) {
      return failWith(
        "unsupported",
        "Tilt sensor is not supported in this browser/context — touch buttons enabled."
      );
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
          // Best-effort permission for accelerometer fallback (iOS 13+)
          if (global.DeviceMotionEvent && typeof global.DeviceMotionEvent.requestPermission === "function") {
            global.DeviceMotionEvent.requestPermission().catch(() => {});
          }
        } else {
          return failWith("denied", "Tilt permission denied — touch buttons enabled. Tap Retry Permission (button) to try again.");
        }
      } catch (_err) {
        return failWith("denied", "Tilt permission blocked — tap Enable Tilt or Retry Permission button to allow motion access.");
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
    state.activeSource = null;
    state.readingCount = 0;
    state.steerValue = 0;
    motionPolarity = 0;
    lastAngle = null;
    orientationChangedPending = false;
    state.enabled = true;
    state.statusText = state.needsPermission
      ? "Permission granted — waiting for sensor readings…"
      : "Listening for tilt sensor readings…";
    startListening();
    notify();
    scheduleMotionGrace();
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
    state.activeSource = null;
    state.fallbackRecommended = false;
    motionFallbackAllowed = false;
    stopListening();
    state.statusText = reasonText || "Off — touch controls active.";
    notify();
  }

  function destroy() {
    disable();
    unbindGlobalListeners();
  }

  function calibrate() {
    if (!state.secureContext) {
      return {
        ok: false,
        offset: state.calibratedOffset,
        message: `Tilt sensor requires HTTPS (${currentOriginHint()}).`
      };
    }
    if (!state.supported) {
      return {
        ok: false,
        offset: state.calibratedOffset,
        message: "Tilt sensor is not supported in this browser/context."
      };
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
      activeSource: state.activeSource,
      readingCount: state.readingCount,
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
