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

  /* --------------------------------------------------------------------------
     Shared Android PWA & Mobile Viewport Sync Helper
     Tracks real visible viewport height using visualViewport + innerHeight,
     exposes --gpg-vh and --app-height on :root, and handles orientation changes
     and bfcache restores cleanly.
     -------------------------------------------------------------------------- */
  const viewportListeners = new Set();
  let vpRafId = 0;
  let lastVpW = 0;
  let lastVpH = 0;

  function isAndroidStandalone() {
    try {
      const ua = navigator.userAgent || "";
      return /Android/i.test(ua) && GPG.isStandalone();
    } catch (err) {
      return false;
    }
  }

  function getViewportSize() {
    const vv = window.visualViewport;
    const rawW = window.innerWidth || document.documentElement.clientWidth || 0;
    const rawH = window.innerHeight || document.documentElement.clientHeight || 0;
    const w = vv && vv.width > 0 ? Math.min(rawW || vv.width, vv.width) : rawW;
    const h = vv && vv.height > 0 ? Math.min(rawH || vv.height, vv.height) : rawH;
    return {
      width: Math.max(0, Math.round(w)),
      height: Math.max(0, Math.round(h))
    };
  }

  function syncViewport(forceNotify) {
    const size = getViewportSize();
    const docEl = document.documentElement;
    if (size.height > 0 && docEl && docEl.style) {
      const px = size.height + "px";
      docEl.style.setProperty("--gpg-vh", px);
      docEl.style.setProperty("--app-height", px);
    }
    if (docEl && docEl.classList) {
      docEl.classList.toggle("android-standalone", isAndroidStandalone());
      docEl.classList.toggle("gpg-standalone", GPG.isStandalone());
    }
    if (forceNotify || size.width !== lastVpW || size.height !== lastVpH) {
      lastVpW = size.width;
      lastVpH = size.height;
      viewportListeners.forEach((fn) => {
        try {
          fn(size);
        } catch (err) {
          console.warn("[GPG] Viewport listener error:", err);
        }
      });
    }
    return size;
  }

  function scheduleViewportSync() {
    if (vpRafId) return;
    const raf = window.requestAnimationFrame || ((cb) => setTimeout(cb, 16));
    vpRafId = raf(() => {
      vpRafId = 0;
      syncViewport(false);
    });
  }

  function initViewportSync() {
    syncViewport(false);
    window.addEventListener("resize", scheduleViewportSync, { passive: true });
    window.addEventListener("orientationchange", () => {
      scheduleViewportSync();
      setTimeout(() => syncViewport(false), 120);
      setTimeout(() => syncViewport(false), 320);
    }, { passive: true });
    window.addEventListener("pageshow", () => syncViewport(false), { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", scheduleViewportSync, { passive: true });
      window.visualViewport.addEventListener("scroll", scheduleViewportSync, { passive: true });
    }
  }

  GPG.viewport = {
    sync: () => syncViewport(true),
    getWidth: () => getViewportSize().width,
    getHeight: () => getViewportSize().height,
    isAndroidStandalone,
    onResize(fn) {
      if (typeof fn !== "function") return () => {};
      viewportListeners.add(fn);
      return () => viewportListeners.delete(fn);
    }
  };

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    initViewportSync();
  }
})(window);
