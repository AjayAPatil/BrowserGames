/* ============================================================================
   Fruit Slice — Storage Module
   Persists best score and audio preferences safely via GPG.storage (with
   resilient JSON validation and in-memory fallback when storage is blocked).
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});
  const STORAGE_KEY = "gpg_fruit_slice_v1";

  function defaultState() {
    return {
      bestScore: 0,
      totalSliced: 0,
      bestCombo: 0,
      soundEnabled: true,
      musicEnabled: false
    };
  }

  function sanitize(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;

    const bestScore = Number(raw.bestScore);
    const totalSliced = Number(raw.totalSliced);
    const bestCombo = Number(raw.bestCombo);

    base.bestScore = Number.isFinite(bestScore) && bestScore > 0 ? Math.floor(bestScore) : 0;
    base.totalSliced = Number.isFinite(totalSliced) && totalSliced > 0 ? Math.floor(totalSliced) : 0;
    base.bestCombo = Number.isFinite(bestCombo) && bestCombo >= 2 ? Math.floor(bestCombo) : 0;
    if (typeof raw.soundEnabled === "boolean") base.soundEnabled = raw.soundEnabled;
    if (typeof raw.musicEnabled === "boolean") base.musicEnabled = raw.musicEnabled;
    return base;
  }

  function load() {
    const store = root.GPG && root.GPG.storage;
    if (store && typeof store.getJSON === "function") {
      return store.getJSON(STORAGE_KEY, defaultState, {
        validate: (v) => store.isPlainObject(v),
        sanitize
      });
    }
    try {
      const raw = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return defaultState();
      return sanitize(JSON.parse(raw));
    } catch (err) {
      return defaultState();
    }
  }

  function save(state) {
    const clean = sanitize(state);
    const store = root.GPG && root.GPG.storage;
    if (store && typeof store.setJSON === "function") {
      store.setJSON(STORAGE_KEY, clean);
      return clean;
    }
    try {
      if (root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (err) {
      // Ignore quota or privacy mode errors cleanly
    }
    return clean;
  }

  NS.storage = {
    STORAGE_KEY,
    defaultState,
    load,
    save
  };
})(window);
