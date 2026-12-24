/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Offline Service Worker (subpath-safe)
   ============================================================================ */

const CACHE_VERSION = "v1.1.0";
const CACHE_PREFIX = "gpg-racing-";
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const ESSENTIAL_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./css/responsive.css",
  "./js/storage.js",
  "./js/vehicle-config.js",
  "./js/vehicle.js",
  "./js/road.js",
  "./js/levels.js",
  "./js/physics.js",
  "./js/collision.js",
  "./js/camera.js",
  "./js/controls.js",
  "./js/sensor-controls.js",
  "./js/audio.js",
  "./js/game-engine.js",
  "./js/ui.js",
  "./js/main.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png"
];

const OPTIONAL_ASSETS = [
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "../shared/common.css",
  "../shared/common.js",
  "../shared/storage-manager.js",
  "../shared/fullscreen.js",
  "../shared/orientation.js",
  "../shared/accessibility.js"
];

function createOfflineResponse() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline — Racing</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Trebuchet MS",system-ui,sans-serif;background:#0f172a;color:#f8fafc;text-align:center}
  .card{max-width:400px;background:#1e293b;border:2px solid #38bdf8;border-radius:16px;padding:24px;box-shadow:0 12px 32px rgba(0,0,0,.4)}
  h1{margin:0 0 10px;font-size:1.4rem}
  p{margin:0 0 18px;color:#cbd5e1;line-height:1.45}
  button{padding:10px 20px;border:none;border-radius:10px;background:#ef4444;color:#fff;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="card">
    <h1>Racing is offline</h1>
    <p>Reconnect once to finish caching the game files for offline play.</p>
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
    console.warn("[Racing SW] Cache put failed:", key, err);
  });
}

function isMutableAsset(pathname) {
  return /\.(?:html|js|mjs|css|webmanifest)$/i.test(pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const results = await Promise.allSettled(
        ESSENTIAL_ASSETS.map(async (relUrl) => {
          const res = await fetch(new Request(relUrl, { cache: "reload" }));
          if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : "ERR"} for ${relUrl}`);
          await cache.put(relUrl, res.clone());
        })
      );
      const failures = results
        .filter((r) => r.status === "rejected")
        .map((r) => (r.reason && r.reason.message) || String(r.reason));
      if (failures.length > 0) {
        console.error("[Racing SW] Essential asset caching failed:", failures);
        throw new Error("Essential assets failed to cache: " + failures.join("; "));
      }

      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (relUrl) => {
          try {
            const res = await fetch(new Request(relUrl, { cache: "reload" }));
            if (res && res.ok) await safeCachePut(cache, relUrl, res.clone());
          } catch (err) {
            console.warn("[Racing SW] Optional asset failed:", relUrl, err);
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => safeCachePut(c, "./index.html", copy));
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((c) =>
            c.match("./index.html").then((r) => r || c.match("./") || createOfflineResponse())
          )
        )
    );
    return;
  }

  if (isMutableAsset(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => safeCachePut(c, req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((c) =>
            c.match(req, { ignoreSearch: true }).then((r) => r || new Response("Offline", { status: 503, statusText: "Offline" }))
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then((c) =>
      c.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              const copy = res.clone();
              safeCachePut(c, req, copy);
            }
            return res;
          })
          .catch(() => new Response("", { status: 503, statusText: "Offline" }));
      })
    )
  );
});
