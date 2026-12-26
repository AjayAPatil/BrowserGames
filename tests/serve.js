/* ============================================================================
   Zero-dependency static HTTP server for local testing & Playwright CI.
   Serves the repository under BOTH "/" and "/BrowserGames/" to simulate
   GitHub Pages repository subpath hosting accurately.
   ============================================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 4173);
const SUBPATH = "/BrowserGames";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function resolveFilePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch (err) {
    return null;
  }

  // Strip simulated GitHub Pages subpath if present
  if (decoded === SUBPATH) {
    return { redirect: SUBPATH + "/" };
  }
  if (decoded.startsWith(SUBPATH + "/")) {
    decoded = decoded.slice(SUBPATH.length);
  }

  if (decoded.endsWith("/")) decoded += "index.html";
  const rel = decoded.replace(/^\/+/, "");
  const full = path.resolve(ROOT_DIR, rel);
  if (!full.startsWith(ROOT_DIR)) return null;
  return { filePath: full };
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain" });
    res.end("Method Not Allowed");
    return;
  }

  const resolved = resolveFilePath(req.url || "/");
  if (!resolved) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Bad Request");
    return;
  }

  if (resolved.redirect) {
    res.writeHead(302, { Location: resolved.redirect });
    res.end();
    return;
  }

  const filePath = resolved.filePath;
  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      // Handle directory without trailing slash
      if (!statErr && stats.isDirectory()) {
        const cleanUrl = (req.url || "/").split("?")[0] + "/";
        res.writeHead(302, { Location: cleanUrl });
        res.end();
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found: " + req.url);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache"
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`BrowserGames test server running at http://127.0.0.1:${PORT}${SUBPATH}/`);
});
