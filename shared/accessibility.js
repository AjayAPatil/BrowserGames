/* ============================================================================
   Graph Paper Games — Shared Accessibility Manager
   Provides modal focus trapping/restoration, roving tabindex for radiogroups
   and tablists, safe live-region announcing, and reduced-motion observation.
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});
  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let activeTrapCleanup = null;
  let lastFocused = null;
  let announceTimer = null;

  function getFocusable(container) {
    if (!container) return [];
    return Array.prototype.filter.call(
      container.querySelectorAll(FOCUSABLE_SELECTOR),
      (el) => !el.hidden && el.offsetParent !== null && el.getAttribute("aria-hidden") !== "true"
    );
  }

  function trapFocus(container, options) {
    releaseFocus();
    if (!container) return () => {};
    const opts = options || {};
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = getFocusable(container);
    const initial =
      (opts.initialFocus && !opts.initialFocus.disabled ? opts.initialFocus : null) || focusables[0] || container;
    if (initial && typeof initial.focus === "function") {
      try {
        initial.focus({ preventScroll: true });
      } catch (err) {
        initial.focus();
      }
    }

    const onKeyDown = (e) => {
      if (e.key === "Escape" && typeof opts.onEscape === "function") {
        e.preventDefault();
        opts.onEscape();
        return;
      }
      if (e.key !== "Tab") return;
      const items = getFocusable(container);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    activeTrapCleanup = () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const restore = opts.restoreFocus !== undefined ? opts.restoreFocus : lastFocused;
      lastFocused = null;
      activeTrapCleanup = null;
      if (restore && restore.isConnected && typeof restore.focus === "function") {
        try {
          restore.focus({ preventScroll: true });
        } catch (err) {
          restore.focus();
        }
      }
    };
    return activeTrapCleanup;
  }

  function releaseFocus() {
    if (activeTrapCleanup) {
      const fn = activeTrapCleanup;
      activeTrapCleanup = null;
      fn();
    }
  }

  function setupRovingGroup(container, itemSelector, options) {
    if (!container) return () => {};
    const opts = options || {};
    const activeAttr = opts.activeAttr || "aria-checked";

    function syncTabIndexes() {
      const items = Array.prototype.slice.call(container.querySelectorAll(itemSelector));
      if (!items.length) return;
      let activeIdx = items.findIndex((el) => el.getAttribute(activeAttr) === "true");
      if (activeIdx < 0) activeIdx = 0;
      items.forEach((el, idx) => {
        el.setAttribute("tabindex", idx === activeIdx ? "0" : "-1");
      });
    }

    const onKeyDown = (e) => {
      const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
      if (keys.indexOf(e.key) === -1) return;
      const items = Array.prototype.slice.call(container.querySelectorAll(itemSelector)).filter((el) => !el.disabled);
      if (!items.length) return;
      const curIdx = items.indexOf(document.activeElement);
      if (curIdx === -1) return;
      e.preventDefault();
      let nextIdx = curIdx;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (curIdx + 1) % items.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (curIdx - 1 + items.length) % items.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = items.length - 1;
      items.forEach((el, idx) => el.setAttribute("tabindex", idx === nextIdx ? "0" : "-1"));
      const target = items[nextIdx];
      target.focus();
      if (opts.activateOnMove !== false) target.click();
    };

    const onClick = () => {
      requestAnimationFrame(syncTabIndexes);
    };

    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("click", onClick);
    syncTabIndexes();

    return () => {
      container.removeEventListener("keydown", onKeyDown);
      container.removeEventListener("click", onClick);
    };
  }

  function announce(el, message) {
    if (!el) return;
    if (announceTimer) {
      clearTimeout(announceTimer);
      announceTimer = null;
    }
    el.textContent = "";
    announceTimer = setTimeout(() => {
      announceTimer = null;
      el.textContent = String(message || "");
    }, 30);
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (err) {
      return false;
    }
  }

  function onReducedMotionChange(handler) {
    if (typeof handler !== "function" || !window.matchMedia) return () => {};
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cb = (e) => handler(Boolean(e.matches));
    if (mq.addEventListener) mq.addEventListener("change", cb);
    else if (mq.addListener) mq.addListener(cb);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", cb);
      else if (mq.removeListener) mq.removeListener(cb);
    };
  }

  GPG.a11y = {
    trapFocus,
    releaseFocus,
    setupRovingGroup,
    announce,
    prefersReducedMotion,
    onReducedMotionChange
  };
})(window);
