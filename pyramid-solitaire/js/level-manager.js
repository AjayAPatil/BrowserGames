/* ============================================================================
   Pyramid Solitaire — Level Manager
   Defines 50 progressively challenging, solver-verified solvable levels across
   5 tiers: Beginner (1-10), Easy (11-20), Medium (21-30), Hard (31-40),
   and Expert (41-50).
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const TOTAL_LEVELS = 50;

  // Each seed was verified solvable by a bounded DFS solver within the level's
  // stock-recycling limit (even with allowWastePair disabled).
  const VERIFIED_SEEDS = [
    // Beginner (1-10): 3-5 opening moves, generous rules
    1003, 1005, 1011, 1017, 1024, 1027, 1030, 1032, 1035, 1039,
    // Easy (11-20): 2-4 opening moves, 3 recycles
    1040, 1044, 1045, 1046, 1048, 1049, 1052, 1056, 1057, 1058,
    // Medium (21-30): 1-3 opening moves, 2 recycles
    1067, 1070, 1073, 1075, 1076, 1080, 1084, 1085, 1086, 1088,
    // Hard (31-40): 1 recycle
    1093, 1106, 1115, 1119, 1127, 1134, 1135, 1143, 1145, 1146,
    // Expert (41-45: 1 recycle, 46-50: 0 recycles single-pass mastery)
    1148, 1153, 1154, 1160, 1161, 1386, 1409, 1529, 1663, 1846
  ];

  const TIER_INFO = {
    beginner: { id: "beginner", label: "Beginner", range: [1, 10], color: "#1e8a58" },
    easy: { id: "easy", label: "Easy", range: [11, 20], color: "#2368c9" },
    medium: { id: "medium", label: "Medium", range: [21, 30], color: "#d97706" },
    hard: { id: "hard", label: "Hard", range: [31, 40], color: "#c8431e" },
    expert: { id: "expert", label: "Expert", range: [41, 50], color: "#7c3aed" }
  };

  function buildLevel(id) {
    const idx = id - 1;
    const seed = VERIFIED_SEEDS[idx];
    let tier, maxRecycles, allowWastePair, hintLimit, targetTimeSec, title;

    if (id <= 10) {
      tier = "beginner";
      maxRecycles = Infinity;
      allowWastePair = id <= 5;
      hintLimit = Infinity;
      targetTimeSec = 240 - (id - 1) * 4;
      title = "Sunbeam " + id;
    } else if (id <= 20) {
      tier = "easy";
      maxRecycles = 3;
      allowWastePair = false;
      hintLimit = Infinity;
      targetTimeSec = 210 - (id - 11) * 3;
      title = "Sandstone " + id;
    } else if (id <= 30) {
      tier = "medium";
      maxRecycles = 2;
      allowWastePair = false;
      hintLimit = 6;
      targetTimeSec = 195 - (id - 21) * 3;
      title = "Obelisk " + id;
    } else if (id <= 40) {
      tier = "hard";
      maxRecycles = 1;
      allowWastePair = false;
      hintLimit = 4;
      targetTimeSec = 180 - (id - 31) * 3;
      title = "Sphinx " + id;
    } else {
      tier = "expert";
      maxRecycles = id <= 45 ? 1 : 0;
      allowWastePair = false;
      hintLimit = 3;
      targetTimeSec = 165 - (id - 41) * 3;
      title = id <= 45 ? ("Pharaoh " + id) : ("Grandmaster " + id);
    }

    return {
      id: id,
      title: title,
      seed: seed,
      tier: tier,
      tierLabel: TIER_INFO[tier].label,
      rules: {
        maxRecycles: maxRecycles,
        allowWastePair: allowWastePair
      },
      hintLimit: hintLimit,
      undoLimit: Infinity,
      targetTimeSec: targetTimeSec
    };
  }

  const LEVELS = [];
  for (let i = 1; i <= TOTAL_LEVELS; i++) {
    LEVELS.push(buildLevel(i));
  }

  function getAllLevels() {
    return LEVELS.slice();
  }

  function getLevel(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n < 1 || n > TOTAL_LEVELS) return null;
    return LEVELS[n - 1];
  }

  function getTierForLevel(id) {
    const lvl = getLevel(id);
    return lvl ? TIER_INFO[lvl.tier] : null;
  }

  function isLevelUnlocked(id, unlockedLevel) {
    const n = Number(id);
    if (!Number.isInteger(n) || n < 1 || n > TOTAL_LEVELS) return false;
    return n <= Math.max(1, Number(unlockedLevel) || 1);
  }

  function formatRecycleRule(maxRecycles) {
    if (maxRecycles === Infinity || maxRecycles === "unlimited") return "Unlimited";
    if (maxRecycles === 0) return "No Recycle";
    return maxRecycles + (maxRecycles === 1 ? " Recycle" : " Recycles");
  }

  function formatHintRule(hintLimit) {
    if (hintLimit === Infinity || hintLimit === "unlimited") return "Unlimited";
    return hintLimit + (hintLimit === 1 ? " Hint" : " Hints");
  }

  const api = {
    TOTAL_LEVELS: TOTAL_LEVELS,
    VERIFIED_SEEDS: VERIFIED_SEEDS,
    TIER_INFO: TIER_INFO,
    getAllLevels: getAllLevels,
    getLevel: getLevel,
    getTierForLevel: getTierForLevel,
    isLevelUnlocked: isLevelUnlocked,
    formatRecycleRule: formatRecycleRule,
    formatHintRule: formatHintRule
  };

  root.PyramidLevelManager = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
