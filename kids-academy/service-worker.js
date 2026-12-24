/* ============================================================================
   Graph Paper Kids Academy — Offline Service Worker
   GitHub Pages subpath-safe: all URLs resolved relative to registration scope.
   Bump CACHE_VERSION whenever deploying updated assets.
   ============================================================================ */

const CACHE_VERSION = "gpka-v3.1.0";
const CACHE_PREFIX = "graph-paper-kids-academy-";
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const ESSENTIAL_ASSETS = [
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
  "./js/data/marathi-data.js",
  "./js/data/memory-match-data.js",
  "./js/data/stages-data.js",
  "./js/progress-manager.js",
  "./js/language-manager.js",
  "./js/audio-manager.js",
  "./js/confetti.js",
  "./js/tracing-game.js",
  "./js/navigation.js",
  "./js/apple-garden.js",
  "./js/alphabet-game.js",
  "./js/marathi-alphabet-game.js",
  "./js/number-game.js",
  "./js/counting-game.js",
  "./js/fruit-basket-game.js",
  "./js/alphabet-balloons-game.js",
  "./js/number-match-game.js",
  "./js/animal-friends-game.js",
  "./js/shape-world-game.js",
  "./js/memory-match-game.js",
  "./js/stages-game.js",
  "./js/app.js",
  "./assets/icons/icon.svg",
  "./icons/icon-192.png"
];

const OPTIONAL_ASSETS = [
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon-180.png",
  "./assets/audio/effects/tap.wav",
  "./assets/audio/effects/pop.wav",
  "./assets/audio/effects/correct.wav",
  "./assets/audio/effects/wrong.wav",
  "./assets/audio/effects/star.wav",
  "./assets/audio/effects/win.wav",
  "../shared/common.css",
  "../shared/common.js",
  "../shared/storage-manager.js",
  "../shared/accessibility.js"
];

function createOfflineResponse() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Offline — Kids Academy</title>
<style>
  body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Trebuchet MS",system-ui,sans-serif;background:#f4f8fc;color:#1d2b53;text-align:center}
  .card{max-width:400px;background:#fff;border:2.5px solid #1d2b53;border-radius:14px;padding:24px;box-shadow:0 6px 0 rgba(29,43,83,.12)}
  h1{margin:0 0 10px;font-size:1.4rem}
  p{margin:0 0 18px;color:#3c5178;line-height:1.45}
  button{padding:10px 20px;border:2px solid #1d2b53;border-radius:8px;background:#1d2b53;color:#fff;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="card">
    <h1>Kids Academy is offline</h1>
    <p>Reconnect once to finish caching the lessons for offline play.</p>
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
    console.warn("[Kids Academy SW] Cache put failed:", key, err);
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
        console.error("[Kids Academy SW] Essential asset caching failed:", failures);
        throw new Error("Essential assets failed to cache: " + failures.join("; "));
      }

      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (relUrl) => {
          try {
            const res = await fetch(new Request(relUrl, { cache: "reload" }));
            if (res && res.ok) await safeCachePut(cache, relUrl, res.clone());
            else console.warn("[Kids Academy SW] Optional asset unavailable:", relUrl, res && res.status);
          } catch (err) {
            console.warn("[Kids Academy SW] Optional asset failed:", relUrl, err);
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
            cache.match(req, { ignoreSearch: true }).then((r) => r || new Response("Offline", { status: 503, statusText: "Offline" }))
          )
        )
    );
    return;
  }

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
