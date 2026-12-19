/* ============================================================================
   Graph Paper Kids Academy — Offline Service Worker
   GitHub Pages subpath-safe: all URLs resolved relative to registration scope.
   Bump CACHE_VERSION whenever deploying updated assets.
   ============================================================================ */

const CACHE_VERSION = "gpka-v1.4.0";
const CACHE_NAME = "graph-paper-kids-academy-" + CACHE_VERSION;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./css/animations.css",
  "./css/responsive.css",
  "./js/data/i18n-data.js",
  "./js/data/illustrations.js",
  "./js/data/alphabet-data.js",
  "./js/data/number-data.js",
  "./js/data/stages-data.js",
  "./js/progress-manager.js",
  "./js/language-manager.js",
  "./js/audio-manager.js",
  "./js/confetti.js",
  "./js/tracing-game.js",
  "./js/navigation.js",
  "./js/apple-garden.js",
  "./js/alphabet-game.js",
  "./js/number-game.js",
  "./js/counting-game.js",
  "./js/stages-game.js",
  "./js/app.js",
  "./assets/icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "./assets/audio/effects/tap.wav",
  "./assets/audio/effects/pop.wav",
  "./assets/audio/effects/correct.wav",
  "./assets/audio/effects/wrong.wav",
  "./assets/audio/effects/star.wav",
  "./assets/audio/effects/win.wav"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache each asset individually so a single missing optional asset never breaks install
      await Promise.all(
        CORE_ASSETS.map((relUrl) =>
          cache.add(new Request(relUrl, { cache: "reload" })).catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("graph-paper-kids-academy-") && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Only handle same-origin requests within this app's scope
  if (url.origin !== self.location.origin) return;

  // Navigation requests: serve cached index.html offline cleanly
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // Static assets: cache-first, then network with runtime cache update
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => new Response("", { status: 404, statusText: "Offline" }));
    })
  );
});
