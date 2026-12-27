/* ============================================================================
   Balloon Rise — Resilient LocalStorage Persistence
   Handles corruption gracefully and validates all loaded fields.
   ============================================================================ */
(function (root) {
  "use strict";

  const STORAGE_KEY = "gpg_balloon_rise_v1";

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    return {
      version: 1,
      coins: 50,
      totalCoinsCollected: 0,
      totalStarsCollected: 0,
      totalBalloonsCollected: 0,
      totalBreaks: 0,
      totalOrbsCollected: 0,
      totalPowerupsUsed: 0,
      bestEndlessHeight: 0,
      bestEndlessScore: 0,
      bestRelaxedHeight: 0,
      maxLivesHeld: 3,
      maxCombo: 0,
      unlockedLevel: 1,
      levelStars: {},
      levelBestHeight: {},
      completedChallenges: {},
      unlockedSkins: ["red"],
      selectedSkin: "red",
      unlockedTrails: ["none"],
      selectedTrail: "none",
      unlockedEnvs: ["countryside", "blue_sky"],
      selectedEnv: "auto",
      achievements: [],
      dailyStreak: 0,
      lastDailyDate: "",
      // Advanced feature fields (backward-compatible migration)
      evolutionStars: 0,
      evolutionStage: 1,
      unlockedFamily: ["red", "blue", "yellow"],
      selectedFormation: "v",
      maxFamilySize: 5,
      discoveredIslands: [],
      unlockedCompanions: ["none", "bird"],
      selectedCompanion: "bird",
      discoveredPortals: [],
      rareCollectibles: [],
      dailyMissions: {
        date: "",
        progress: {},
        claimed: {}
      },
      settings: {
        musicEnabled: true,
        sfxEnabled: true,
        musicVolume: 0.45,
        sfxVolume: 0.7,
        controlMode: "drag",
        showTouchButtons: true,
        mouseFollow: false,
        reducedMotion: false,
        showCompanions: true,
        showVisualEffects: true
      }
    };
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function sanitizeArrayOfStrings(arr, fallback) {
    if (!Array.isArray(arr)) return fallback.slice();
    const clean = [];
    const seen = new Set();
    arr.forEach((v) => {
      if (typeof v === "string" && v && !seen.has(v)) {
        seen.add(v);
        clean.push(v);
      }
    });
    return clean.length ? clean : fallback.slice();
  }

  function sanitizeStarsMap(obj) {
    const out = {};
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
    Object.keys(obj).forEach((k) => {
      const id = Number(k);
      if (id >= 1 && id <= 50) {
        out[id] = Math.round(clampNum(obj[k], 0, 3, 0));
      }
    });
    return out;
  }

  function sanitizeNumMap(obj, maxVal) {
    const out = {};
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
    Object.keys(obj).forEach((k) => {
      const v = Number(obj[k]);
      if (Number.isFinite(v) && v >= 0 && v <= maxVal) {
        out[k] = Math.round(v);
      }
    });
    return out;
  }

  function sanitizeBoolMap(obj) {
    const out = {};
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
    Object.keys(obj).forEach((k) => {
      if (obj[k]) out[k] = true;
    });
    return out;
  }

  function sanitize(raw) {
    const def = defaultState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return def;

    const s = Object.assign({}, def);
    s.coins = Math.round(clampNum(raw.coins, 0, 9999999, def.coins));
    s.totalCoinsCollected = Math.round(clampNum(raw.totalCoinsCollected, 0, 9999999, 0));
    s.totalStarsCollected = Math.round(clampNum(raw.totalStarsCollected, 0, 9999999, 0));
    s.totalBalloonsCollected = Math.round(clampNum(raw.totalBalloonsCollected, 0, 9999999, 0));
    s.totalBreaks = Math.round(clampNum(raw.totalBreaks, 0, 9999999, 0));
    s.totalOrbsCollected = Math.round(clampNum(raw.totalOrbsCollected, 0, 9999999, 0));
    s.totalPowerupsUsed = Math.round(clampNum(raw.totalPowerupsUsed, 0, 9999999, 0));
    s.bestEndlessHeight = Math.round(clampNum(raw.bestEndlessHeight, 0, 9999999, 0));
    s.bestEndlessScore = Math.round(clampNum(raw.bestEndlessScore, 0, 99999999, 0));
    s.bestRelaxedHeight = Math.round(clampNum(raw.bestRelaxedHeight, 0, 9999999, 0));
    s.maxLivesHeld = Math.round(clampNum(raw.maxLivesHeld, 1, 10, 3));
    s.maxCombo = Math.round(clampNum(raw.maxCombo, 0, 999, 0));
    s.unlockedLevel = Math.round(clampNum(raw.unlockedLevel, 1, 50, 1));
    s.levelStars = sanitizeStarsMap(raw.levelStars);
    s.levelBestHeight = sanitizeNumMap(raw.levelBestHeight, 999999);
    s.completedChallenges = sanitizeBoolMap(raw.completedChallenges);

    s.unlockedSkins = sanitizeArrayOfStrings(raw.unlockedSkins, ["red"]);
    if (!s.unlockedSkins.includes("red")) s.unlockedSkins.unshift("red");
    s.selectedSkin = typeof raw.selectedSkin === "string" && s.unlockedSkins.includes(raw.selectedSkin)
      ? raw.selectedSkin
      : "red";

    s.unlockedTrails = sanitizeArrayOfStrings(raw.unlockedTrails, ["none"]);
    if (!s.unlockedTrails.includes("none")) s.unlockedTrails.unshift("none");
    s.selectedTrail = typeof raw.selectedTrail === "string" && s.unlockedTrails.includes(raw.selectedTrail)
      ? raw.selectedTrail
      : "none";

    s.unlockedEnvs = sanitizeArrayOfStrings(raw.unlockedEnvs, ["countryside", "blue_sky"]);
    if (!s.unlockedEnvs.includes("countryside")) s.unlockedEnvs.unshift("countryside");
    if (!s.unlockedEnvs.includes("blue_sky")) s.unlockedEnvs.push("blue_sky");
    s.selectedEnv = typeof raw.selectedEnv === "string" ? raw.selectedEnv : "auto";

    s.achievements = sanitizeArrayOfStrings(raw.achievements, []);
    s.dailyStreak = Math.round(clampNum(raw.dailyStreak, 0, 7, 0));
    s.lastDailyDate = typeof raw.lastDailyDate === "string" ? raw.lastDailyDate : "";

    // Backward-compatible migration for advanced features
    s.evolutionStars = Math.round(clampNum(raw.evolutionStars, 0, 999999, 0));
    s.evolutionStage = Math.round(clampNum(raw.evolutionStage, 1, 7, 1));
    s.unlockedFamily = sanitizeArrayOfStrings(raw.unlockedFamily, ["red", "blue", "yellow"]);
    if (!s.unlockedFamily.includes("red")) s.unlockedFamily.unshift("red");
    const validForms = ["line", "circle", "v", "random"];
    s.selectedFormation = validForms.includes(raw.selectedFormation) ? raw.selectedFormation : "v";
    s.maxFamilySize = Math.round(clampNum(raw.maxFamilySize, 1, 10, 5));
    s.discoveredIslands = sanitizeArrayOfStrings(raw.discoveredIslands, []);
    s.unlockedCompanions = sanitizeArrayOfStrings(raw.unlockedCompanions, ["none", "bird"]);
    if (!s.unlockedCompanions.includes("none")) s.unlockedCompanions.unshift("none");
    if (!s.unlockedCompanions.includes("bird")) s.unlockedCompanions.push("bird");
    s.selectedCompanion = typeof raw.selectedCompanion === "string" && s.unlockedCompanions.includes(raw.selectedCompanion)
      ? raw.selectedCompanion
      : "bird";
    s.discoveredPortals = sanitizeArrayOfStrings(raw.discoveredPortals, []);
    s.rareCollectibles = sanitizeArrayOfStrings(raw.rareCollectibles, []);

    const rdm = raw.dailyMissions && typeof raw.dailyMissions === "object" && !Array.isArray(raw.dailyMissions)
      ? raw.dailyMissions
      : {};
    s.dailyMissions = {
      date: typeof rdm.date === "string" ? rdm.date : "",
      progress: sanitizeNumMap(rdm.progress, 999999),
      claimed: sanitizeBoolMap(rdm.claimed)
    };

    const rs = raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings) ? raw.settings : {};
    s.settings = {
      musicEnabled: typeof rs.musicEnabled === "boolean" ? rs.musicEnabled : def.settings.musicEnabled,
      sfxEnabled: typeof rs.sfxEnabled === "boolean" ? rs.sfxEnabled : def.settings.sfxEnabled,
      musicVolume: clampNum(rs.musicVolume, 0, 1, def.settings.musicVolume),
      sfxVolume: clampNum(rs.sfxVolume, 0, 1, def.settings.sfxVolume),
      controlMode: rs.controlMode === "buttons" ? "buttons" : "drag",
      showTouchButtons: typeof rs.showTouchButtons === "boolean" ? rs.showTouchButtons : true,
      mouseFollow: typeof rs.mouseFollow === "boolean" ? rs.mouseFollow : false,
      reducedMotion: typeof rs.reducedMotion === "boolean" ? rs.reducedMotion : false,
      showCompanions: typeof rs.showCompanions === "boolean" ? rs.showCompanions : true,
      showVisualEffects: typeof rs.showVisualEffects === "boolean" ? rs.showVisualEffects : true
    };

    return s;
  }

  let cache = null;

  function load() {
    if (cache) return cache;
    try {
      const raw = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) {
        cache = defaultState();
        return cache;
      }
      const parsed = JSON.parse(raw);
      cache = sanitize(parsed);
    } catch (err) {
      cache = defaultState();
    }
    return cache;
  }

  function save() {
    if (!cache) return;
    try {
      if (root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
      }
    } catch (err) {
      // Storage quota or private mode — silently keep in-memory state.
    }
  }

  function canClaimDaily() {
    const s = load();
    return s.lastDailyDate !== todayStr();
  }

  function claimDaily(rewardsList) {
    const s = load();
    const today = todayStr();
    if (s.lastDailyDate === today) return null;

    const prev = s.lastDailyDate;
    let streak = 1;
    if (prev) {
      const pDate = new Date(prev + "T00:00:00");
      const tDate = new Date(today + "T00:00:00");
      const diffDays = Math.round((tDate - pDate) / 86400000);
      if (diffDays === 1) streak = (s.dailyStreak % rewardsList.length) + 1;
    }

    const reward = rewardsList[Math.min(rewardsList.length - 1, Math.max(0, streak - 1))];
    s.dailyStreak = streak;
    s.lastDailyDate = today;
    s.coins += reward.coins;
    s.totalCoinsCollected += reward.coins;
    save();
    return reward;
  }

  function resetAll() {
    cache = defaultState();
    save();
    return cache;
  }

  function ensureDailyMissions() {
    const s = load();
    const today = todayStr();
    if (s.dailyMissions.date !== today) {
      s.dailyMissions = {
        date: today,
        progress: {},
        claimed: {}
      };
      save();
    }
    return s.dailyMissions;
  }

  function addMissionProgress(type, amount) {
    const dm = ensureDailyMissions();
    dm.progress[type] = Math.round((dm.progress[type] || 0) + (amount || 1));
    save();
  }

  function claimMission(mission) {
    const s = load();
    const dm = ensureDailyMissions();
    if (dm.claimed[mission.id]) return false;
    if ((dm.progress[mission.type] || 0) < mission.target) return false;
    dm.claimed[mission.id] = true;
    s.coins += mission.rewardCoins || 0;
    s.totalCoinsCollected += mission.rewardCoins || 0;
    s.evolutionStars += mission.rewardEvo || 0;
    save();
    return true;
  }

  root.BalloonStorage = {
    STORAGE_KEY,
    todayStr,
    load,
    save,
    canClaimDaily,
    claimDaily,
    ensureDailyMissions,
    addMissionProgress,
    claimMission,
    resetAll,
    getTotalStars() {
      const s = load();
      return Object.values(s.levelStars).reduce((a, b) => a + (Number(b) || 0), 0);
    },
    getCompletedLevelsCount() {
      const s = load();
      return Object.values(s.levelStars).filter((v) => v > 0).length;
    }
  };
})(window);
