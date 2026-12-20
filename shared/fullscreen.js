/* ============================================================================
   Graph Paper Games — Shared Fullscreen Manager
   Cross-browser enter/exit fullscreen with button state sync, error handling,
   and graceful fallback status when unsupported (e.g. iOS Safari).
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});

  function getElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function isSupported(target) {
    const el = target || document.documentElement;
    return Boolean(
      document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen
    );
  }

  function isActive() {
    return Boolean(getElement());
  }

  async function enter(target) {
    const el = target || document.documentElement;
    if (isActive()) return { ok: true, active: true };
    const req =
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen;
    if (!req) {
      return { ok: false, supported: false, active: false, reason: "unsupported" };
    }
    try {
      const result = req.call(el);
      if (result && typeof result.then === "function") await result;
      return { ok: true, supported: true, active: true };
    } catch (err) {
      console.warn("[GPG Fullscreen] Enter fullscreen failed:", err);
      return { ok: false, supported: true, active: false, error: err };
    }
  }

  async function exit() {
    if (!isActive()) return { ok: true, active: false };
    const ex =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (!ex) {
      return { ok: false, supported: false, active: isActive(), reason: "unsupported" };
    }
    try {
      const result = ex.call(document);
      if (result && typeof result.then === "function") await result;
      return { ok: true, supported: true, active: false };
    } catch (err) {
      console.warn("[GPG Fullscreen] Exit fullscreen failed:", err);
      return { ok: false, supported: true, active: isActive(), error: err };
    }
  }

  function toggle(target) {
    return isActive() ? exit() : enter(target);
  }

  function onChange(handler) {
    if (typeof handler !== "function") return () => {};
    const cb = () => handler(isActive(), getElement());
    const events = [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange"
    ];
    events.forEach((ev) => document.addEventListener(ev, cb));
    return () => events.forEach((ev) => document.removeEventListener(ev, cb));
  }

  function bindButton(button, options) {
    if (!button) return () => {};
    const opts = options || {};
    const target = opts.target || document.documentElement;
    const enterLabel = opts.enterLabel || "Enter fullscreen";
    const exitLabel = opts.exitLabel || "Exit fullscreen";

    if (!isSupported(target)) {
      if (opts.hideWhenUnsupported) {
        button.hidden = true;
      } else {
        button.disabled = true;
        button.setAttribute("aria-disabled", "true");
        button.title = opts.unsupportedTitle || "Fullscreen is not supported on this browser";
      }
      return () => {};
    }

    function sync(active) {
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("aria-label", active ? exitLabel : enterLabel);
      button.title = active ? exitLabel : enterLabel;
      if (typeof opts.onStateChange === "function") opts.onStateChange(active, button);
    }

    const onClick = () => {
      toggle(target).then((res) => {
        if (!res.ok && typeof opts.onError === "function") opts.onError(res);
        sync(isActive());
      });
    };

    button.addEventListener("click", onClick);
    const offChange = onChange((active) => sync(active));
    sync(isActive());

    return () => {
      button.removeEventListener("click", onClick);
      offChange();
    };
  }

  GPG.fullscreen = {
    getElement,
    isSupported,
    isActive,
    enter,
    exit,
    toggle,
    onChange,
    bindButton
  };
})(window);
