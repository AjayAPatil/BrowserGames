/* ============================================================================
   Graph Paper Games — Shared Common Utilities
   Zero-dependency helpers exposed on window.GPG.
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});
  const RECENT_KEY = "gpg-recent-games-v1";
  const MAX_RECENT = 6;

  GPG.isStandalone = function isStandalone() {
    try {
      return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: minimal-ui)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches ||
        window.navigator.standalone === true
      );
    } catch (err) {
      return false;
    }
  };

  GPG.isLocalSecureOrigin = function isLocalSecureOrigin() {
    return (
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    );
  };

  GPG.registerSW = function registerSW(swUrl, scope) {
    if (!("serviceWorker" in navigator) || !GPG.isLocalSecureOrigin()) {
      return Promise.resolve(null);
    }
    return navigator.serviceWorker
      .register(swUrl || "./service-worker.js", { scope: scope || "./" })
      .catch((err) => {
        console.warn("[GPG] Service worker registration failed:", swUrl, err);
        return null;
      });
  };

  GPG.escapeHtml = function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  GPG.debounce = function debounce(fn, waitMs) {
    let timer = null;
    return function debounced() {
      const args = arguments;
      const ctx = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn.apply(ctx, args);
      }, waitMs);
    };
  };

  GPG.createCleanupBag = function createCleanupBag() {
    const cleanups = [];
    return {
      add(fn) {
        if (typeof fn === "function") cleanups.push(fn);
      },
      listen(target, type, handler, options) {
        if (!target || !target.addEventListener) return;
        target.addEventListener(type, handler, options);
        cleanups.push(() => target.removeEventListener(type, handler, options));
      },
      clearAll() {
        while (cleanups.length) {
          const fn = cleanups.pop();
          try {
            fn();
          } catch (err) {
            console.warn("[GPG] Cleanup error:", err);
          }
        }
      }
    };
  };

  GPG.recordRecentGame = function recordRecentGame(gameId) {
    if (!gameId || typeof gameId !== "string") return [];
    const storage = GPG.storage;
    const current = storage
      ? storage.getJSON(RECENT_KEY, [], {
          validate: (v) => Array.isArray(v)
        })
      : [];
    const next = [gameId].concat(current.filter((id) => typeof id === "string" && id !== gameId)).slice(0, MAX_RECENT);
    if (storage) {
      storage.setJSON(RECENT_KEY, next);
    } else {
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch (err) {
        console.warn("[GPG] Unable to persist recent game:", err);
      }
    }
    return next;
  };

  GPG.getRecentGames = function getRecentGames() {
    const storage = GPG.storage;
    if (storage) {
      const list = storage.getJSON(RECENT_KEY, [], { validate: (v) => Array.isArray(v) });
      return list.filter((id) => typeof id === "string");
    }
    try {
      const raw = window.localStorage.getItem(RECENT_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
    } catch (err) {
      return [];
    }
  };
})(window);
