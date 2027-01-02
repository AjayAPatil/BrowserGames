/* ============================================================================
   Graph Paper Games — Root Hub Service Worker
   GitHub Pages subpath-safe: all URLs resolved relative to registration scope.
   Each game directory owns its own manifest, icons, service worker, and cache
   prefix so every game can be installed separately without conflicts.
   ============================================================================ */

const CACHE_VERSION = "gpg-v2.20.0";
const CACHE_NAME = "graph-paper-games-" + CACHE_VERSION;
const CACHE_PREFIX = "graph-paper-games-";

const GAME_SCOPE_PREFIXES = [
  "./snake/",
  "./kids-academy/",
  "./memory-match/",
  "./paper-plane-adventure/",
  "./dots-and-boxes/",
  "./vehicle-parking/",
  "./Tractor-Trolley-Parking/",
  "./solitaire/",
  "./TypingMaster/",
  "./Racing/",
  "./Fruit-Slice/",
  "./connect-four/",
  "./JigsawPuzzle/",
  "./connect-pipe/",
  "./jcb-tractor-transport/",
  "./balloon-rise/",
  "./BridgeConstructor/",
  "./music-chair/",
  "./dice-roll/",
  "./mendikot/",
  "./teen-patti/",
  "./pyramid-solitaire/",
  "./gaayicha-khel/",
  "./pallanguzhi/",
  "./chowka-bara/"
].map((rel) => new URL(rel, self.registration.scope).pathname);

// Essential assets: install fails if any of these cannot be cached.
const ESSENTIAL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./shared/common.css",
  "./shared/common.js",
  "./shared/storage-manager.js",
  "./shared/accessibility.js",
  "./shared/audio-manager.js",
  "./shared/fullscreen.js",
  "./shared/orientation.js",
  "./icons/icon.svg",
  "./icons/icon-192.png"
];

// Optional assets: cached best-effort with warnings if unavailable.
const OPTIONAL_ASSETS = [
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "./snake/icons/icon-192.png",
  "./kids-academy/icons/icon-192.png",
  "./memory-match/icons/icon-192.png",
  "./paper-plane-adventure/icons/icon-192.png",
  "./dots-and-boxes/icons/icon-192.png",
  "./vehicle-parking/icons/icon-192.png",
  "./Tractor-Trolley-Parking/icons/icon-192.png",
  "./solitaire/icons/icon-192.png",
  "./TypingMaster/assets/images/logo.svg",
  "./Racing/icons/icon.svg",
  "./Racing/icons/icon-192.png",
  "./Fruit-Slice/icons/icon-192.png",
  "./connect-four/icons/icon-192.png",
  "./JigsawPuzzle/icons/icon-192.png",
  "./connect-pipe/icons/icon-192.png",
  "./jcb-tractor-transport/icons/icon-192.png",
  "./balloon-rise/icons/icon-192.png",
  "./BridgeConstructor/icons/icon-192.png",
  "./music-chair/icons/icon-192.png",
  "./dice-roll/icons/icon-192.png",
  "./mendikot/icons/icon-192.png",
  "./teen-patti/icons/icon-192.png",
  "./pyramid-solitaire/icons/icon-192.png",
  "./gaayicha-khel/icons/icon-192.png",
  "./pallanguzhi/icons/icon-192.png",
  "./chowka-bara/icons/icon-192.png"
];

function createOfflineResponse() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline — Graph Paper Games</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Trebuchet MS",system-ui,sans-serif;background:#f4f8fc;color:#1d2b53;text-align:center}
  .card{max-width:420px;background:#fff;border:2.5px solid #1d2b53;border-radius:14px;padding:24px;box-shadow:0 6px 0 rgba(29,43,83,.12)}
  h1{margin:0 0 10px;font-size:1.5rem}
  p{margin:0 0 18px;color:#3c5178;line-height:1.45}
  button{padding:10px 20px;border:2px solid #1d2b53;border-radius:8px;background:#1d2b53;color:#fff;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="card">
    <h1>You are offline</h1>
    <p>Graph Paper Games could not load this page from the network or local cache yet. Reconnect once to finish caching it for offline play.</p>
    <button type="button" onclick="location.reload()">Try Again</button>
  </div>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    statusText: "Offline",
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

function safeCachePut(cache, key, response) {
  return cache.put(key, response).catch((err) => {
    console.warn("[Hub SW] Failed to store cache entry:", key, err);
  });
}

function isMutableAsset(pathname) {
  return /\.(?:html|js|mjs|css|webmanifest)$/i.test(pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Strictly cache essential assets; throw if any fails so install reports error
      const essentialResults = await Promise.allSettled(
        ESSENTIAL_ASSETS.map(async (relUrl) => {
          const req = new Request(relUrl, { cache: "reload" });
          const res = await fetch(req);
          if (!res || !res.ok) {
            throw new Error(`HTTP ${res ? res.status : "ERR"} for ${relUrl}`);
          }
          await cache.put(relUrl, res.clone());
        })
      );
      const failures = essentialResults
        .filter((r) => r.status === "rejected")
        .map((r) => r.reason && r.reason.message ? r.reason.message : String(r.reason));
      if (failures.length > 0) {
        console.error("[Hub SW] Essential asset caching failed:", failures);
        throw new Error("Essential assets failed to cache: " + failures.join("; "));
      }

      // Cache optional assets best-effort
      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (relUrl) => {
          try {
            const req = new Request(relUrl, { cache: "reload" });
            const res = await fetch(req);
            if (!res || !res.ok) {
              console.warn(`[Hub SW] Optional asset unavailable (${res ? res.status : "ERR"}):`, relUrl);
              return;
            }
            await safeCachePut(cache, relUrl, res.clone());
          } catch (err) {
            console.warn("[Hub SW] Optional asset failed to cache:", relUrl, err);
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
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

  // Let each individually installable game handle its own service worker & cache.
  // Allow root hub to serve the small 192px launcher icons for offline hub display.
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
            caches.open(CACHE_NAME).then((cache) => safeCachePut(cache, "./index.html", copy));
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((cache) =>
            cache.match("./index.html").then((r) => r || cache.match("./") || createOfflineResponse())
          )
        )
    );
    return;
  }

  // Network-first for mutable code/style/manifest files to avoid stale HTML/JS mismatches
  if (isMutableAsset(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => safeCachePut(cache, req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((cache) =>
            cache.match(req, { ignoreSearch: true }).then((cached) =>
              cached || new Response("Offline", { status: 503, statusText: "Offline" })
            )
          )
        )
    );
    return;
  }

  // Cache-first for static media & icons
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              const copy = res.clone();
              safeCachePut(cache, req, copy);
            }
            return res;
          })
          .catch(() => new Response("", { status: 503, statusText: "Offline" }));
      })
    )
  );
});
