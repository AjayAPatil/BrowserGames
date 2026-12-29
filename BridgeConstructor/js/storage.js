/* ============================================================================
   Bridge Constructor — Resilient LocalStorage Persistence
   Stores unlocked levels, stars, best scores, best budgets, endless records,
   sound & display settings, and optional per-level blueprint autosave.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});
  const STORAGE_KEY = "gpg_bridge_constructor_v1";
  const SCHEMA_VERSION = 1;

  function defaultState() {
    return {
      version: SCHEMA_VERSION,
      unlockedLevel: 1,
      completedLevels: {}, // { [levelId]: true }
      levelStars: {}, // { [levelId]: 1..3 }
      levelBestScore: {}, // { [levelId]: number }
      levelBestBudget: {}, // { [levelId]: number (lowest cost spent) }
      levelBestStability: {}, // { [levelId]: 0..100 }
      endless: {
        bestScore: 0,
        bestBridges: 0,
        bestStreak: 0,
        totalVehicles: 0,
        totalBridgesCompleted: 0,
        bestEfficiency: 0
      },
      savedBlueprints: {}, // { [levelId]: { nodes, members } }
      settings: {
        soundEnabled: true,
        showGrid: true,
        showStressNumbers: true,
        showGuideHint: false
      }
    };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  }

  function sanitizeMap(obj, valueFn) {
    const out = {};
    if (!isPlainObject(obj)) return out;
    Object.keys(obj).forEach((k) => {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= 999) {
        const clean = valueFn(obj[k]);
        if (clean !== undefined) out[id] = clean;
      }
    });
    return out;
  }

  function sanitizeBlueprint(bp) {
    if (!isPlainObject(bp)) return null;
    if (!Array.isArray(bp.nodes) || !Array.isArray(bp.members)) return null;
    if (bp.nodes.length > 260 || bp.members.length > 600) return null;
    return {
      nodes: bp.nodes
        .filter((n) => isPlainObject(n) && Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y)))
        .map((n) => ({
          id: String(n.id),
          x: Number(n.x),
          y: Number(n.y),
          type: typeof n.type === "string" ? n.type : "support",
          fixed: Boolean(n.fixed),
          isStart: Boolean(n.isStart),
          isEnd: Boolean(n.isEnd)
        })),
      members: bp.members
        .filter((m) => isPlainObject(m) && m.a !== undefined && m.b !== undefined && typeof m.material === "string")
        .map((m) => ({
          id: String(m.id),
          a: String(m.a),
          b: String(m.b),
          material: BC.MATERIALS && BC.MATERIALS[m.material] ? m.material : "wood",
          reinforcedBy: m.reinforcedBy === "steel" || m.reinforcedBy === "concrete" ? m.reinforcedBy : null
        }))
    };
  }

  function sanitizeState(raw) {
    const def = defaultState();
    if (!isPlainObject(raw)) return def;

    const completedLevels = sanitizeMap(raw.completedLevels, (v) => (v ? true : undefined));
    const levelStars = sanitizeMap(raw.levelStars, (v) => {
      const s = clampInt(v, 0, 3, 0);
      return s > 0 ? s : undefined;
    });
    const levelBestScore = sanitizeMap(raw.levelBestScore, (v) => {
      const s = clampInt(v, 0, 10000000, 0);
      return s > 0 ? s : undefined;
    });
    const levelBestBudget = sanitizeMap(raw.levelBestBudget, (v) => {
      const s = clampInt(v, 1, 10000000, 0);
      return s > 0 ? s : undefined;
    });
    const levelBestStability = sanitizeMap(raw.levelBestStability, (v) => {
      const s = clampInt(v, 0, 100, -1);
      return s >= 0 ? s : undefined;
    });

    const maxCompleted = Object.keys(completedLevels).reduce((m, k) => Math.max(m, Number(k)), 0);
    const unlockedLevel = Math.max(
      1,
      Math.min(50, clampInt(raw.unlockedLevel, 1, 50, 1), Math.max(1, maxCompleted + 1))
    );

    const endRaw = isPlainObject(raw.endless) ? raw.endless : {};
    const endless = {
      bestScore: clampInt(endRaw.bestScore, 0, 100000000, 0),
      bestBridges: clampInt(endRaw.bestBridges, 0, 100000, 0),
      bestStreak: clampInt(endRaw.bestStreak, 0, 100000, 0),
      totalVehicles: clampInt(endRaw.totalVehicles, 0, 1000000, 0),
      totalBridgesCompleted: clampInt(endRaw.totalBridgesCompleted, 0, 1000000, 0),
      bestEfficiency: clampInt(endRaw.bestEfficiency, 0, 100, 0)
    };

    const savedBlueprints = {};
    if (isPlainObject(raw.savedBlueprints)) {
      Object.keys(raw.savedBlueprints).forEach((k) => {
        const id = Number(k);
        if (Number.isInteger(id) && id >= 1 && id <= 50) {
          const clean = sanitizeBlueprint(raw.savedBlueprints[k]);
          if (clean) savedBlueprints[id] = clean;
        }
      });
    }

    const setRaw = isPlainObject(raw.settings) ? raw.settings : {};
    const settings = {
      soundEnabled: setRaw.soundEnabled !== false,
      showGrid: setRaw.showGrid !== false,
      showStressNumbers: setRaw.showStressNumbers !== false,
      showGuideHint: Boolean(setRaw.showGuideHint)
    };

    return {
      version: SCHEMA_VERSION,
      unlockedLevel,
      completedLevels,
      levelStars,
      levelBestScore,
      levelBestBudget,
      levelBestStability,
      endless,
      savedBlueprints,
      settings
    };
  }

  let memState = defaultState();

  function load() {
    const gpgStorage = root.GPG && root.GPG.storage;
    if (gpgStorage) {
      memState = gpgStorage.getJSON(STORAGE_KEY, defaultState, {
        validate: isPlainObject,
        sanitize: sanitizeState
      });
      return memState;
    }
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        memState = defaultState();
        return memState;
      }
      memState = sanitizeState(JSON.parse(raw));
    } catch (err) {
      console.warn("[Bridge Constructor Storage] Load failed; using defaults:", err);
      memState = defaultState();
    }
    return memState;
  }

  function save(state) {
    memState = sanitizeState(state || memState);
    const gpgStorage = root.GPG && root.GPG.storage;
    if (gpgStorage) {
      return gpgStorage.setJSON(STORAGE_KEY, memState);
    }
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(memState));
      return { ok: true };
    } catch (err) {
      console.warn("[Bridge Constructor Storage] Save failed:", err);
      return { ok: false, error: err };
    }
  }

  function getState() {
    return memState;
  }

  function recordLevelResult(levelId, result, totalLevels) {
    const st = memState;
    const cap = Math.max(50, Number(totalLevels) || 50);
    st.completedLevels[levelId] = true;
    st.unlockedLevel = Math.min(cap, Math.max(st.unlockedLevel, levelId + 1));

    const prevStars = st.levelStars[levelId] || 0;
    st.levelStars[levelId] = Math.max(prevStars, clampInt(result.stars, 1, 3, 1));

    const prevScore = st.levelBestScore[levelId] || 0;
    st.levelBestScore[levelId] = Math.max(prevScore, clampInt(result.score, 0, 10000000, 0));

    const spent = clampInt(result.budgetSpent, 1, 10000000, 0);
    const prevBudget = st.levelBestBudget[levelId];
    if (spent > 0 && (!prevBudget || spent < prevBudget)) {
      st.levelBestBudget[levelId] = spent;
    }

    const stab = clampInt(result.stability, 0, 100, 0);
    const prevStab = st.levelBestStability[levelId] || 0;
    st.levelBestStability[levelId] = Math.max(prevStab, stab);

    save(st);
    return st;
  }

  function recordEndlessResult(runStats) {
    const st = memState;
    const e = st.endless;
    e.bestScore = Math.max(e.bestScore, clampInt(runStats.score, 0, 100000000, 0));
    e.bestBridges = Math.max(e.bestBridges, clampInt(runStats.bridgesCompleted, 0, 100000, 0));
    e.bestStreak = Math.max(e.bestStreak, clampInt(runStats.streak, 0, 100000, 0));
    e.totalVehicles += clampInt(runStats.vehiclesDelta, 0, 1000, 0);
    e.totalBridgesCompleted += clampInt(runStats.bridgesDelta, 0, 10, 0);
    e.bestEfficiency = Math.max(e.bestEfficiency, clampInt(runStats.efficiency, 0, 100, 0));
    save(st);
    return st.endless;
  }

  function saveBlueprint(levelId, blueprint) {
    if (!Number.isInteger(levelId) || levelId < 1 || levelId > 50) return;
    const clean = sanitizeBlueprint(blueprint);
    if (!clean) return;
    memState.savedBlueprints[levelId] = clean;
    save(memState);
  }

  function getBlueprint(levelId) {
    return memState.savedBlueprints[levelId] || null;
  }

  function clearBlueprint(levelId) {
    if (memState.savedBlueprints[levelId]) {
      delete memState.savedBlueprints[levelId];
      save(memState);
    }
  }

  function updateSettings(partial) {
    if (!isPlainObject(partial)) return memState.settings;
    Object.assign(memState.settings, partial);
    save(memState);
    return memState.settings;
  }

  function resetAll() {
    memState = defaultState();
    save(memState);
    return memState;
  }

  function getSummaryStats() {
    const st = memState;
    const completedCount = Object.keys(st.completedLevels).length;
    let totalStars = 0;
    Object.keys(st.levelStars).forEach((k) => {
      totalStars += Number(st.levelStars[k]) || 0;
    });
    return {
      completedCount,
      totalStars,
      maxStars: 50 * 3,
      unlockedLevel: st.unlockedLevel
    };
  }

  BC.storage = {
    STORAGE_KEY,
    load,
    save,
    getState,
    recordLevelResult,
    recordEndlessResult,
    saveBlueprint,
    getBlueprint,
    clearBlueprint,
    updateSettings,
    resetAll,
    getSummaryStats
  };
})(window);
