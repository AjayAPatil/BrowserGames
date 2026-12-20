/* ============================================================================
   Graph Paper Games — Shared Orientation Manager
   Detects orientation, listens to orientation changes safely, and attempts
   optional orientation locking without ever trapping or breaking gameplay.
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});

  function getOrientation() {
    if (window.screen && window.screen.orientation && window.screen.orientation.type) {
      return window.screen.orientation.type.startsWith("landscape") ? "landscape" : "portrait";
    }
    if (window.matchMedia) {
      if (window.matchMedia("(orientation: landscape)").matches) return "landscape";
      if (window.matchMedia("(orientation: portrait)").matches) return "portrait";
    }
    return window.innerWidth >= window.innerHeight ? "landscape" : "portrait";
  }

  function isLandscape() {
    return getOrientation() === "landscape";
  }

  function isPortrait() {
    return getOrientation() === "portrait";
  }

  function canLock() {
    return Boolean(window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function");
  }

  async function lock(mode) {
    if (!canLock()) {
      return { ok: false, supported: false, reason: "unsupported" };
    }
    try {
      await window.screen.orientation.lock(mode || "landscape");
      return { ok: true, supported: true };
    } catch (err) {
      console.warn("[GPG Orientation] Orientation lock unavailable:", mode, err);
      return { ok: false, supported: true, error: err };
    }
  }

  function unlock() {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.unlock === "function") {
      try {
        window.screen.orientation.unlock();
      } catch (err) {
        // Ignore unlock errors on unsupported browsers
      }
    }
  }

  function onChange(handler) {
    if (typeof handler !== "function") return () => {};
    let last = getOrientation();
    const notify = () => {
      const next = getOrientation();
      if (next !== last) {
        last = next;
        handler(next);
      } else {
        handler(next);
      }
    };
    window.addEventListener("orientationchange", notify);
    window.addEventListener("resize", notify);
    const mq = window.matchMedia ? window.matchMedia("(orientation: landscape)") : null;
    if (mq) {
      if (mq.addEventListener) mq.addEventListener("change", notify);
      else if (mq.addListener) mq.addListener(notify);
    }
    return () => {
      window.removeEventListener("orientationchange", notify);
      window.removeEventListener("resize", notify);
      if (mq) {
        if (mq.removeEventListener) mq.removeEventListener("change", notify);
        else if (mq.removeListener) mq.removeListener(notify);
      }
    };
  }

  GPG.orientation = {
    getOrientation,
    isLandscape,
    isPortrait,
    canLock,
    lock,
    unlock,
    onChange
  };
})(window);
