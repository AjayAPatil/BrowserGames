/* ============================================================================
   Graph Paper Games — Root Hub Service Worker
   GitHub Pages subpath-safe: all URLs resolved relative to registration scope.
   Each game directory owns its own manifest, icons, service worker, and cache
   so every game can be installed separately without conflicts.
   ============================================================================ */

const CACHE_VERSION = "gpg-v2.0.0";
const CACHE_NAME = "graph-paper-games-" + CACHE_VERSION;

const GAME_SCOPE_PREFIXES = [
  "./Snake/",
  "./kids-academy/",
  "./memory-match/",
  "./paper-plane-adventure/",
  "./dots-and-boxes/",
  "./vehicle-parking/"
].map((rel) => new URL(rel, self.registration.scope).pathname);

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "./Snake/icons/icon-192.png",
  "./kids-academy/icons/icon-192.png",
  "./memory-match/icons/icon-192.png",
  "./paper-plane-adventure/icons/icon-192.png",
  "./dots-and-boxes/icons/icon-192.png",
  "./vehicle-parking/icons/icon-192.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((relUrl) =>
          cache.add(new Request(relUrl, { cache: "reload" })).catch(() => {})
        )
      )
    ).then(() => self.skipWaiting())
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

  // Let each individually installable game handle its own service worker & cache
  // (Still allow root hub to cache the small 192px launcher icons for offline hub display.)
  const isGameIcon = url.pathname.endsWith("/icons/icon-192.png");
  if (!isGameIcon && GAME_SCOPE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() =>
          caches.match("./index.html").then((r) => r || caches.match("./") || new Response("Offline", { status: 503 }))
        )
    );
    return;
  }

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
