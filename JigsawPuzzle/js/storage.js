/* ============================================================================
   Jigsaw Puzzle — Hybrid Storage Manager
   - Lightweight settings, stats, best times & daily status -> window.GPG.storage
   - Uploaded/AI image blobs & thumbnails -> IndexedDB (no Base64 in localStorage)
   - In-progress puzzle state -> IndexedDB (with localStorage fallback pointer)
   Exposed on window.JigsawStorage.
   ============================================================================ */
(function (root) {
  "use strict";

  const META_KEY = "gpg_jigsaw_puzzle_meta_v1";
  const DB_NAME = "gpg_jigsaw_puzzle_db";
  const DB_VERSION = 1;
  const STORE_IMAGES = "images";
  const STORE_PROGRESS = "progress";
  const PROGRESS_ID = "active_puzzle";
  const SCHEMA_VERSION = 1;

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function safeInt(val, fallback, min, max) {
    if (root.GPG && root.GPG.storage && root.GPG.storage.safeInt) {
      return root.GPG.storage.safeInt(val, fallback, min, max);
    }
    const n = Math.floor(Number(val));
    if (!Number.isFinite(n)) return fallback;
    let out = n;
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function safeNum(val, fallback, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    let out = n;
    if (typeof min === "number" && out < min) out = min;
    if (typeof max === "number" && out > max) out = max;
    return out;
  }

  function createDefaults() {
    return {
      version: SCHEMA_VERSION,
      settings: {
        difficulty: 16,
        mode: "relax",
        countdown: true,
        rotatePieces: false,
        showOverlay: true,
        soundEnabled: true,
        volume: 0.65,
        snapTolerance: 0.38,
        maxUploadMB: 15,
        aiEndpoint: ""
      },
      stats: {
        totalCompleted: 0,
        bestTimes: {},        // { "imageId::pieces::mode": { timeSec, moves, date } }
        completedBuiltIn: {}, // { "nature-01": true }
        completedDaily: {},   // { "YYYY-MM-DD": { imageId, timeSec, moves, pieces } }
        history: [],          // recent completion records (max 50)
        recentlyPlayed: []    // [{ id, source, name, thumb, ts }] (max 8)
      }
    };
  }

  const VALID_PIECES = [4, 9, 16, 25, 36, 64, 100];

  function sanitizeMeta(raw) {
    const def = createDefaults();
    if (!isPlainObject(raw)) return def;

    const rs = isPlainObject(raw.settings) ? raw.settings : {};
    const diff = VALID_PIECES.indexOf(Number(rs.difficulty)) !== -1 ? Number(rs.difficulty) : 16;
    const mode = rs.mode === "challenge" ? "challenge" : "relax";
    const endpoint = typeof rs.aiEndpoint === "string" ? rs.aiEndpoint.trim().slice(0, 512) : "";

    const st = isPlainObject(raw.stats) ? raw.stats : {};
    const bestTimes = {};
    if (isPlainObject(st.bestTimes)) {
      Object.keys(st.bestTimes).slice(0, 400).forEach((k) => {
        const item = st.bestTimes[k];
        if (isPlainObject(item) && Number.isFinite(Number(item.timeSec)) && Number(item.timeSec) >= 0) {
          bestTimes[k] = {
            timeSec: safeInt(item.timeSec, 0, 0, 864000),
            moves: safeInt(item.moves, 0, 0, 100000),
            date: typeof item.date === "string" ? item.date.slice(0, 32) : ""
          };
        }
      });
    }

    const completedBuiltIn = {};
    if (isPlainObject(st.completedBuiltIn)) {
      Object.keys(st.completedBuiltIn).slice(0, 100).forEach((k) => {
        if (st.completedBuiltIn[k] === true) completedBuiltIn[k] = true;
      });
    }

    const completedDaily = {};
    if (isPlainObject(st.completedDaily)) {
      Object.keys(st.completedDaily).slice(-120).forEach((k) => {
        const item = st.completedDaily[k];
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isPlainObject(item)) {
          completedDaily[k] = {
            imageId: typeof item.imageId === "string" ? item.imageId : "",
            timeSec: safeInt(item.timeSec, 0, 0, 864000),
            moves: safeInt(item.moves, 0, 0, 100000),
            pieces: VALID_PIECES.indexOf(Number(item.pieces)) !== -1 ? Number(item.pieces) : 16
          };
        }
      });
    }

    const history = Array.isArray(st.history)
      ? st.history
          .filter((h) => isPlainObject(h) && typeof h.imageId === "string")
          .slice(0, 50)
          .map((h) => ({
            imageId: String(h.imageId).slice(0, 80),
            source: h.source === "upload" || h.source === "ai" ? h.source : "builtin",
            name: typeof h.name === "string" ? h.name.slice(0, 60) : "Puzzle",
            thumb: typeof h.thumb === "string" && !h.thumb.startsWith("data:") ? h.thumb.slice(0, 200) : "",
            pieces: VALID_PIECES.indexOf(Number(h.pieces)) !== -1 ? Number(h.pieces) : 16,
            mode: h.mode === "challenge" ? "challenge" : h.mode === "daily" ? "daily" : "relax",
            timeSec: safeInt(h.timeSec, 0, 0, 864000),
            moves: safeInt(h.moves, 0, 0, 100000),
            date: typeof h.date === "string" ? h.date.slice(0, 32) : ""
          }))
      : [];

    const recentlyPlayed = Array.isArray(st.recentlyPlayed)
      ? st.recentlyPlayed
          .filter((r) => isPlainObject(r) && typeof r.id === "string")
          .slice(0, 8)
          .map((r) => ({
            id: String(r.id).slice(0, 80),
            source: r.source === "upload" || r.source === "ai" ? r.source : "builtin",
            name: typeof r.name === "string" ? r.name.slice(0, 60) : "Puzzle",
            thumb: typeof r.thumb === "string" && !r.thumb.startsWith("data:") ? r.thumb.slice(0, 200) : "",
            ts: safeInt(r.ts, 0, 0)
          }))
      : [];

    return {
      version: SCHEMA_VERSION,
      settings: {
        difficulty: diff,
        mode,
        countdown: typeof rs.countdown === "boolean" ? rs.countdown : true,
        rotatePieces: typeof rs.rotatePieces === "boolean" ? rs.rotatePieces : false,
        showOverlay: typeof rs.showOverlay === "boolean" ? rs.showOverlay : true,
        soundEnabled: typeof rs.soundEnabled === "boolean" ? rs.soundEnabled : true,
        volume: safeNum(rs.volume, 0.65, 0, 1),
        snapTolerance: safeNum(rs.snapTolerance, 0.38, 0.2, 0.65),
        maxUploadMB: safeInt(rs.maxUploadMB, 15, 1, 50),
        aiEndpoint: endpoint
      },
      stats: {
        totalCompleted: safeInt(st.totalCompleted, 0, 0, 1000000),
        bestTimes,
        completedBuiltIn,
        completedDaily,
        history,
        recentlyPlayed
      }
    };
  }

  let meta = loadMeta();

  function loadMeta() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.getJSON) {
      return root.GPG.storage.getJSON(META_KEY, createDefaults, {
        validate: isPlainObject,
        sanitize: sanitizeMeta
      });
    }
    try {
      const raw = root.localStorage.getItem(META_KEY);
      if (!raw) return createDefaults();
      return sanitizeMeta(JSON.parse(raw));
    } catch (err) {
      return createDefaults();
    }
  }

  function saveMeta() {
    if (root.GPG && root.GPG.storage && root.GPG.storage.setJSON) {
      root.GPG.storage.setJSON(META_KEY, meta);
      return;
    }
    try {
      root.localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (err) {
      console.warn("[JigsawStorage] Failed to save meta:", err);
    }
  }

  function getMeta() { return meta; }

  function updateSettings(patch) {
    if (!isPlainObject(patch)) return meta.settings;
    meta = sanitizeMeta({ ...meta, settings: { ...meta.settings, ...patch } });
    saveMeta();
    return meta.settings;
  }

  function recordRecent(item) {
    if (!item || !item.id) return;
    const entry = {
      id: item.id,
      source: item.source || "builtin",
      name: item.name || "Puzzle",
      thumb: item.source === "builtin" ? item.thumb || "" : "",
      ts: Date.now()
    };
    meta.stats.recentlyPlayed = [entry]
      .concat(meta.stats.recentlyPlayed.filter((r) => !(r.id === entry.id && r.source === entry.source)))
      .slice(0, 8);
    saveMeta();
  }

  function recordCompletion(rec) {
    const key = `${rec.imageId}::${rec.pieces}::${rec.mode}`;
    const prev = meta.stats.bestTimes[key];
    let isNewBest = false;
    const today = new Date().toISOString().slice(0, 10);

    if (!prev || rec.timeSec < prev.timeSec || (rec.timeSec === prev.timeSec && rec.moves < prev.moves)) {
      meta.stats.bestTimes[key] = { timeSec: rec.timeSec, moves: rec.moves, date: today };
      isNewBest = true;
    }

    meta.stats.totalCompleted += 1;
    if (rec.source === "builtin") {
      meta.stats.completedBuiltIn[rec.imageId] = true;
    }
    if (rec.dailyDate && /^\d{4}-\d{2}-\d{2}$/.test(rec.dailyDate)) {
      meta.stats.completedDaily[rec.dailyDate] = {
        imageId: rec.imageId,
        timeSec: rec.timeSec,
        moves: rec.moves,
        pieces: rec.pieces
      };
    }

    meta.stats.history = [
      {
        imageId: rec.imageId,
        source: rec.source || "builtin",
        name: rec.name || "Puzzle",
        thumb: rec.source === "builtin" ? rec.thumb || "" : "",
        pieces: rec.pieces,
        mode: rec.mode || "relax",
        timeSec: rec.timeSec,
        moves: rec.moves,
        date: today
      }
    ].concat(meta.stats.history).slice(0, 50);

    saveMeta();
    return { isNewBest, best: meta.stats.bestTimes[key] };
  }

  function resetStatsAndSettings(keepEndpoint) {
    const ep = keepEndpoint ? meta.settings.aiEndpoint : "";
    meta = createDefaults();
    meta.settings.aiEndpoint = ep;
    saveMeta();
  }

  // ---------------- IndexedDB Layer ----------------
  let dbPromise = null;
  const memImages = new Map();
  let memProgress = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      if (!root.indexedDB) {
        console.warn("[JigsawStorage] IndexedDB unavailable; using in-memory fallback.");
        resolve(null);
        return;
      }
      try {
        const req = root.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_IMAGES)) {
            db.createObjectStore(STORE_IMAGES, { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
            db.createObjectStore(STORE_PROGRESS, { keyPath: "id" });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => {
          console.warn("[JigsawStorage] IndexedDB open failed; using memory fallback.");
          resolve(null);
        };
      } catch (err) {
        console.warn("[JigsawStorage] IndexedDB blocked:", err);
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function saveImageRecord(record) {
    // record: { id, name, category, source ('upload'|'ai'), width, height, blob, thumbBlob, createdAt }
    memImages.set(record.id, record);
    const db = await openDB();
    if (!db) return record;
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_IMAGES, "readwrite");
        tx.objectStore(STORE_IMAGES).put(record);
        tx.oncomplete = () => resolve(record);
        tx.onerror = () => reject(tx.error || new Error("Failed to save image in IndexedDB"));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function getAllImageRecords() {
    const db = await openDB();
    if (!db) return Array.from(memImages.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, "readonly");
        const req = tx.objectStore(STORE_IMAGES).getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(list);
        };
        req.onerror = () => resolve(Array.from(memImages.values()));
      } catch (err) {
        resolve(Array.from(memImages.values()));
      }
    });
  }

  async function getImageRecord(id) {
    const db = await openDB();
    if (!db) return memImages.get(id) || null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, "readonly");
        const req = tx.objectStore(STORE_IMAGES).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(memImages.get(id) || null);
      } catch (err) {
        resolve(memImages.get(id) || null);
      }
    });
  }

  async function deleteImageRecord(id) {
    memImages.delete(id);
    const db = await openDB();
    if (!db) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, "readwrite");
        tx.objectStore(STORE_IMAGES).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  }

  async function clearAllImageRecords() {
    memImages.clear();
    const db = await openDB();
    if (!db) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, "readwrite");
        tx.objectStore(STORE_IMAGES).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  }

  async function saveProgress(progressObj) {
    if (!progressObj) return clearProgress();
    const record = { ...progressObj, id: PROGRESS_ID, savedAt: Date.now() };
    memProgress = record;
    const db = await openDB();
    if (!db) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_PROGRESS, "readwrite");
        tx.objectStore(STORE_PROGRESS).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  }

  async function loadProgress() {
    const db = await openDB();
    if (!db) return memProgress;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_PROGRESS, "readonly");
        const req = tx.objectStore(STORE_PROGRESS).get(PROGRESS_ID);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(memProgress);
      } catch (err) {
        resolve(memProgress);
      }
    });
  }

  async function clearProgress() {
    memProgress = null;
    const db = await openDB();
    if (!db) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_PROGRESS, "readwrite");
        tx.objectStore(STORE_PROGRESS).delete(PROGRESS_ID);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  }

  root.JigsawStorage = {
    getMeta,
    updateSettings,
    recordRecent,
    recordCompletion,
    resetStatsAndSettings,
    saveImageRecord,
    getAllImageRecords,
    getImageRecord,
    deleteImageRecord,
    clearAllImageRecords,
    saveProgress,
    loadProgress,
    clearProgress
  };
})(window);
