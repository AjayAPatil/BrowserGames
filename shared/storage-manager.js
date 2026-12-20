/* ============================================================================
   Graph Paper Games — Shared Storage Manager
   Safe LocalStorage read/write with JSON validation, plain-object checks,
   versioned schema migrations (non-destructive), quota handling, and an
   in-memory fallback when storage is blocked or unavailable.
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});
  const memoryFallback = new Map();
  let storageAvailable = null;

  function checkAvailable() {
    if (storageAvailable !== null) return storageAvailable;
    try {
      const probeKey = "__gpg_storage_probe__";
      window.localStorage.setItem(probeKey, "1");
      window.localStorage.removeItem(probeKey);
      storageAvailable = true;
    } catch (err) {
      console.warn("[GPG Storage] LocalStorage unavailable; using in-memory fallback:", err);
      storageAvailable = false;
    }
    return storageAvailable;
  }

  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function safeNumber(val, fallback, min, max) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    let out = num;
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function safeInt(val, fallback, min, max) {
    const num = safeNumber(val, NaN);
    if (!Number.isFinite(num)) return fallback;
    let out = Math.floor(num);
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function getItem(key) {
    if (checkAvailable()) {
      try {
        return window.localStorage.getItem(key);
      } catch (err) {
        console.warn("[GPG Storage] Read failed for key:", key, err);
      }
    }
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }

  function setItem(key, value) {
    const str = String(value);
    if (checkAvailable()) {
      try {
        window.localStorage.setItem(key, str);
        memoryFallback.set(key, str);
        return { ok: true, quotaExceeded: false };
      } catch (err) {
        const isQuota =
          err &&
          (err.name === "QuotaExceededError" ||
            err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
            err.code === 22 ||
            err.code === 1014);
        console.warn(
          isQuota ? "[GPG Storage] Storage quota exceeded for key:" : "[GPG Storage] Write failed for key:",
          key,
          err
        );
        memoryFallback.set(key, str);
        return { ok: false, quotaExceeded: Boolean(isQuota), error: err };
      }
    }
    memoryFallback.set(key, str);
    return { ok: false, quotaExceeded: false };
  }

  function removeItem(key) {
    memoryFallback.delete(key);
    if (checkAvailable()) {
      try {
        window.localStorage.removeItem(key);
        return true;
      } catch (err) {
        console.warn("[GPG Storage] Remove failed for key:", key, err);
        return false;
      }
    }
    return true;
  }

  function getJSON(key, fallback, options) {
    const opts = options || {};
    const raw = getItem(key);
    if (raw === null || raw === "") return typeof fallback === "function" ? fallback() : fallback;
    try {
      const parsed = JSON.parse(raw);
      if (typeof opts.validate === "function" && !opts.validate(parsed)) {
        console.warn("[GPG Storage] Validation failed for key; using defaults:", key);
        return typeof fallback === "function" ? fallback() : fallback;
      }
      if (typeof opts.sanitize === "function") {
        return opts.sanitize(parsed);
      }
      return parsed;
    } catch (err) {
      console.warn("[GPG Storage] Invalid JSON for key; preserving raw data and using defaults:", key, err);
      return typeof fallback === "function" ? fallback() : fallback;
    }
  }

  function setJSON(key, value) {
    try {
      const serialized = JSON.stringify(value);
      return setItem(key, serialized);
    } catch (err) {
      console.warn("[GPG Storage] JSON serialization failed for key:", key, err);
      return { ok: false, quotaExceeded: false, error: err };
    }
  }

  function loadVersioned(key, currentVersion, defaultFactory, migrateFn) {
    const raw = getItem(key);
    if (raw === null || raw === "") {
      return { version: currentVersion, data: defaultFactory() };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed)) {
        console.warn("[GPG Storage] Non-object versioned data for key; using defaults:", key);
        return { version: currentVersion, data: defaultFactory() };
      }
      const fromVersion = safeInt(parsed.version, 0, 0);
      const data = typeof migrateFn === "function" ? migrateFn(parsed, fromVersion, defaultFactory) : parsed;
      return { version: currentVersion, data };
    } catch (err) {
      console.warn("[GPG Storage] Corrupted versioned JSON for key; preserving raw value:", key, err);
      return { version: currentVersion, data: defaultFactory() };
    }
  }

  GPG.storage = {
    isAvailable: checkAvailable,
    isPlainObject,
    safeNumber,
    safeInt,
    getItem,
    setItem,
    removeItem,
    getJSON,
    setJSON,
    loadVersioned
  };
})(window);
