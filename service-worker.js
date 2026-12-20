/* ============================================================================
   Graph Paper Games — Root Offline Service Worker
   GitHub Pages subpath-safe: all URLs resolved relative to registration scope.
   Leaves ./kids-academy/ to its own dedicated service worker.
   Bump CACHE_VERSION whenever deploying updated assets.
   ============================================================================ */

const CACHE_VERSION = "gpg-v1.0.6";
const CACHE_NAME = "graph-paper-games-" + CACHE_VERSION;

const KIDS_ACADEMY_PREFIX = new URL("./kids-academy/", self.registration.scope).pathname;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "./Snake/snake-v9.html",
  "./memory-match/",
  "./memory-match/index.html",
  "./memory-match/style.css",
  "./memory-match/script.js",
  "./memory-match/gods-art.js",
  "./memory-match/assets/icons/favicon.svg",
  "./memory-match/assets/images/card-back-pattern.svg",
  "./paper-plane-adventure/",
  "./paper-plane-adventure/index.html",
  "./paper-plane-adventure/style.css",
  "./paper-plane-adventure/script.js",
  "./paper-plane-adventure/assets/icons/favicon.svg",
  "./paper-plane-adventure/assets/images/paper-plane-hero.svg",
  "./dots-and-boxes/",
  "./dots-and-boxes/index.html",
  "./dots-and-boxes/style.css",
  "./dots-and-boxes/script.js",
  "./dots-and-boxes/assets/icons/favicon.svg",
  "./dots-and-boxes/assets/images/dots-hero.svg",
  "./vehicle-parking/",
  "./vehicle-parking/index.html",
  "./vehicle-parking/style.css",
  "./vehicle-parking/script.js",
  "./vehicle-parking/assets/icons/favicon.svg",
  "./vehicle-parking/assets/images/parking-hero.svg",
  "./vehicle-parking/assets/images/rotate-device.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache each asset individually so one missing/redirected asset never blocks install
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
          .filter((key) => key.startsWith("graph-paper-games-") && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Do not interfere with Kids Academy's own service worker and cache
  if (url.pathname.startsWith(KIDS_ACADEMY_PREFIX)) return;

  // Navigation requests: network-first, falling back to exact cached page offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { ignoreSearch: true });
          if (cached) return cached;
          if (url.pathname.endsWith("/")) {
            const dirIndex = await caches.match(url.pathname + "index.html", { ignoreSearch: true });
            if (dirIndex) return dirIndex;
          }
          return (
            (await caches.match("./index.html")) ||
            (await caches.match("./")) ||
            new Response("Offline", { status: 503, statusText: "Offline" })
          );
        })
    );
    return;
  }

  // Static assets: cache-first, then network with runtime caching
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
        .catch(() => new Response("", { status: 503, statusText: "Offline" }));
    })
  );
});
