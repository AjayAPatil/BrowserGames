/* ============================================================================
   चौका बारा (Chowka Bara) — Centralized Configuration & Rule Presets (v2)
   Board layouts live in board-data.js; rules live here and are validated by
   rules.js so gameplay logic stays decoupled from UI rendering.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ChowkaBaraConfig = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const GAME_ID = "chowka-bara";
  const SAVE_VERSION = 2;
  const BOARD_VARIANTS = Object.freeze(["5x5", "7x7"]);
  const TOKENS_PER_PLAYER = 4;

  const STORAGE_KEYS = Object.freeze({
    save: "gpg_chowka_bara_save_v1", // Keep same key to migrate existing v1 saves seamlessly
    stats: "gpg_chowka_bara_stats_v1",
    settings: "gpg_chowka_bara_settings_v1"
  });

  // Available player color palette (selectable in local multiplayer setup)
  const COLOR_PALETTE = Object.freeze({
    red: Object.freeze({
      colorKey: "red",
      primary: "#c93b2b",
      dark: "#8c2116",
      light: "#fdebe8",
      ring: "#f4a196",
      tokenFill: "#e04634",
      tokenRim: "#7d1b10",
      tokenText: "#ffffff"
    }),
    green: Object.freeze({
      colorKey: "green",
      primary: "#1e7a52",
      dark: "#125035",
      light: "#e6f6ee",
      ring: "#84d1ae",
      tokenFill: "#249464",
      tokenRim: "#0f452d",
      tokenText: "#ffffff"
    }),
    yellow: Object.freeze({
      colorKey: "yellow",
      primary: "#c98b00",
      dark: "#825800",
      light: "#fff7dc",
      ring: "#f5d36d",
      tokenFill: "#ebb014",
      tokenRim: "#7a5300",
      tokenText: "#1d2b53"
    }),
    blue: Object.freeze({
      colorKey: "blue",
      primary: "#2368c9",
      dark: "#154487",
      light: "#e7f1ff",
      ring: "#8fbbf7",
      tokenFill: "#2d78e0",
      tokenRim: "#123b75",
      tokenText: "#ffffff"
    })
  });

  const COLOR_ORDER = Object.freeze(["red", "green", "yellow", "blue"]);

  // Fixed seat index -> default edge & color mapping (rotation: Red -> Green -> Yellow -> Blue)
  const PLAYERS = Object.freeze([
    Object.freeze(Object.assign({ id: 0, edge: "bottom", nameEn: "Red", nameMr: "लाल", nameHi: "लाल" }, COLOR_PALETTE.red)),
    Object.freeze(Object.assign({ id: 1, edge: "right", nameEn: "Green", nameMr: "हिरवा", nameHi: "हरा" }, COLOR_PALETTE.green)),
    Object.freeze(Object.assign({ id: 2, edge: "top", nameEn: "Yellow", nameMr: "पिवळा", nameHi: "पीला" }, COLOR_PALETTE.yellow)),
    Object.freeze(Object.assign({ id: 3, edge: "left", nameEn: "Blue", nameMr: "निळा", nameHi: "नीला" }, COLOR_PALETTE.blue))
  ]);

  // Game modes mapped to default seat IDs & controller types
  // Default rotation order: Red (0) -> Green (1) -> Yellow (2) -> Blue (3)
  const GAME_MODES = Object.freeze({
    pvc: Object.freeze({
      id: "pvc",
      playerCount: 2,
      seats: Object.freeze([0, 2]),
      defaultTypes: Object.freeze({ 0: "human", 2: "cpu" })
    }),
    pvp2: Object.freeze({
      id: "pvp2",
      playerCount: 2,
      seats: Object.freeze([0, 2]),
      defaultTypes: Object.freeze({ 0: "human", 2: "human" })
    }),
    pvp3: Object.freeze({
      id: "pvp3",
      playerCount: 3,
      seats: Object.freeze([0, 1, 2]),
      defaultTypes: Object.freeze({ 0: "human", 1: "human", 2: "human" })
    }),
    pvpvc3: Object.freeze({
      id: "pvpvc3",
      playerCount: 3,
      seats: Object.freeze([0, 1, 2]),
      defaultTypes: Object.freeze({ 0: "human", 1: "human", 2: "cpu" })
    }),
    pvp4: Object.freeze({
      id: "pvp4",
      playerCount: 4,
      seats: Object.freeze([0, 1, 2, 3]),
      defaultTypes: Object.freeze({ 0: "human", 1: "human", 2: "human", 3: "human" })
    }),
    cvc: Object.freeze({
      id: "cvc",
      playerCount: 2,
      seats: Object.freeze([0, 2]),
      defaultTypes: Object.freeze({ 0: "cpu", 2: "cpu" })
    })
  });

  const SEATS_BY_COUNT = Object.freeze({
    2: Object.freeze([0, 2]),
    3: Object.freeze([0, 1, 2]),
    4: Object.freeze([0, 1, 2, 3])
  });

  const AI_DIFFICULTIES = Object.freeze(["easy", "medium", "hard"]);
  const LANGUAGES = Object.freeze(["en", "mr", "hi"]);
  const RULE_PROFILES = Object.freeze(["classic", "easy", "custom"]);

  // Default 4-cowrie scoring table (open shells -> movement steps)
  const DEFAULT_SHELL_SCORES_4 = Object.freeze({ 0: 8, 1: 1, 2: 2, 3: 3, 4: 4 });
  const DEFAULT_SHELL_SCORES_5 = Object.freeze({ 0: 10, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 });

  // Classic Chowka Bara default profile.
  // NOTE: entryRequirement defaults to "any" per user preference so players start immediately
  // without waiting on turn 1; traditional 4-or-8 entry is available in Custom Rules.
  const CLASSIC_RULES = Object.freeze({
    profile: "classic",
    // Entry rules
    entryRequirement: "any", // "any" | "four_or_eight" | "four_only" | "eight_only"
    // Cowrie throwing rules
    shellCount: 4, // 4 (default) or 5
    shellScores: DEFAULT_SHELL_SCORES_4,
    extraThrowValues: Object.freeze([4, 8]),
    extraThrowOnFour: true,
    extraThrowOnEight: true,
    allowConsecutiveExtraThrows: true,
    maxConsecutiveExtraThrows: 0, // 0 = unlimited
    extraThrowOnCapture: true,
    extraThrowOnHome: false,
    // Safe square rules
    safeSquaresEnabled: true,
    useOuterSafeSquares: true,
    useMiddleSafeSquares: true, // Used on 7x7 boards
    useInnerSafeSquares: false,
    sharedSafeSquares: true,
    // Capture rules
    capturesEnabled: true,
    captureMode: "all_on_square", // "all_on_square" | "single"
    // Movement & blocking rules
    allowStacking: true,
    allowPassThrough: true,
    blockByOwnStack: false,
    requireCaptureForInner: false,
    // Home rules
    exactHomeEntry: true
  });

  // Simplified beginner / family-friendly Easy Rules preset (house rules, not historical)
  const EASY_RULES = Object.freeze(Object.assign({}, CLASSIC_RULES, {
    profile: "easy",
    entryRequirement: "any",
    extraThrowOnHome: true,
    useInnerSafeSquares: true,
    exactHomeEntry: false, // Overshooting Home allowed
    allowPassThrough: true,
    blockByOwnStack: false,
    requireCaptureForInner: false
  }));

  const DEFAULT_SETTINGS = Object.freeze({
    language: "en",
    soundEnabled: true,
    animationsEnabled: true,
    showPathArrows: true,
    passTheDevice: false,
    privacyCover: true,
    lastBoardVariant: "5x5",
    lastMode: "pvc",
    lastPlayerCount: 2,
    aiDifficulty: "medium",
    rulesProfile: "classic",
    customRules: Object.assign({}, CLASSIC_RULES, {
      profile: "custom",
      shellScores: Object.assign({}, DEFAULT_SHELL_SCORES_4),
      extraThrowValues: [4, 8]
    }),
    playerNames: Object.freeze({ 0: "", 1: "", 2: "", 3: "" }),
    playerColors: Object.freeze({ 0: "red", 1: "green", 2: "yellow", 3: "blue" })
  });

  function getColorDef(colorKey) {
    return COLOR_PALETTE[colorKey] || COLOR_PALETTE.red;
  }

  return {
    GAME_ID,
    SAVE_VERSION,
    BOARD_VARIANTS,
    TOKENS_PER_PLAYER,
    SHELL_COUNT: 4,
    STORAGE_KEYS,
    COLOR_PALETTE,
    COLOR_ORDER,
    PLAYERS,
    GAME_MODES,
    SEATS_BY_COUNT,
    AI_DIFFICULTIES,
    LANGUAGES,
    RULE_PROFILES,
    DEFAULT_SHELL_SCORES_4,
    DEFAULT_SHELL_SCORES_5,
    CLASSIC_RULES,
    EASY_RULES,
    DEFAULT_SETTINGS,
    getColorDef
  };
});
