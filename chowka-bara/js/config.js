/* ============================================================================
   चौका बारा (Chowka Bara) — Configuration, Colors, Modes & Rule Presets
   Traditional Indian 5×5 cross-shaped board game (Karnataka / Maharashtra).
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
  const SAVE_VERSION = 1;
  const BOARD_SIZE = 5;
  const TOKENS_PER_PLAYER = 4;
  const SHELL_COUNT = 4;

  const STORAGE_KEYS = Object.freeze({
    save: "gpg_chowka_bara_save_v1",
    stats: "gpg_chowka_bara_stats_v1",
    settings: "gpg_chowka_bara_settings_v1"
  });

  // Fixed seat index -> traditional player colors (0: Red, 1: Green, 2: Yellow, 3: Blue)
  const PLAYERS = Object.freeze([
    Object.freeze({
      id: 0,
      colorKey: "red",
      edge: "bottom",
      nameEn: "Red",
      nameMr: "लाल",
      nameHi: "लाल",
      primary: "#c93b2b",
      dark: "#8c2116",
      light: "#fdebe8",
      ring: "#f4a196",
      tokenFill: "#e04634",
      tokenRim: "#7d1b10",
      tokenText: "#ffffff"
    }),
    Object.freeze({
      id: 1,
      colorKey: "green",
      edge: "right",
      nameEn: "Green",
      nameMr: "हिरवा",
      nameHi: "हरा",
      primary: "#1e7a52",
      dark: "#125035",
      light: "#e6f6ee",
      ring: "#84d1ae",
      tokenFill: "#249464",
      tokenRim: "#0f452d",
      tokenText: "#ffffff"
    }),
    Object.freeze({
      id: 2,
      colorKey: "yellow",
      edge: "top",
      nameEn: "Yellow",
      nameMr: "पिवळा",
      nameHi: "पीला",
      primary: "#c98b00",
      dark: "#825800",
      light: "#fff7dc",
      ring: "#f5d36d",
      tokenFill: "#ebb014",
      tokenRim: "#7a5300",
      tokenText: "#1d2b53"
    }),
    Object.freeze({
      id: 3,
      colorKey: "blue",
      edge: "left",
      nameEn: "Blue",
      nameMr: "निळा",
      nameHi: "नीला",
      primary: "#2368c9",
      dark: "#154487",
      light: "#e7f1ff",
      ring: "#8fbbf7",
      tokenFill: "#2d78e0",
      tokenRim: "#123b75",
      tokenText: "#ffffff"
    })
  ]);

  // Game modes mapped cleanly to active seat IDs and controller types.
  // In 2-player modes we seat Red (Bottom) opposite Yellow (Top) for fair symmetry.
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

  // Also allow quick seat selection when user explicitly picks player count (2, 3, or 4)
  const SEATS_BY_COUNT = Object.freeze({
    2: Object.freeze([0, 2]),
    3: Object.freeze([0, 1, 2]),
    4: Object.freeze([0, 1, 2, 3])
  });

  const AI_DIFFICULTIES = Object.freeze(["easy", "medium", "hard"]);
  const LANGUAGES = Object.freeze(["en", "mr", "hi"]);

  // Classic Chowka Bara default profile (any throw enters immediately so play starts without waiting).
  const CLASSIC_RULES = Object.freeze({
    profile: "classic",
    entryRequirement: "any", // "any" | "four_or_eight" | "four_only" | "eight_only"
    extraThrowOnFour: true,
    extraThrowOnEight: true,
    extraThrowOnCapture: true,
    extraThrowOnHome: false,
    useOuterSafeSquares: true,
    useInnerSafeSquares: false,
    capturesEnabled: true,
    captureMode: "all_on_square", // "all_on_square" | "single"
    exactHomeEntry: true,
    allowStacking: true,
    requireCaptureForInner: false
  });

  const DEFAULT_SETTINGS = Object.freeze({
    language: "en",
    soundEnabled: true,
    animationsEnabled: true,
    showPathArrows: true,
    lastMode: "pvc",
    lastPlayerCount: 2,
    aiDifficulty: "medium",
    rulesProfile: "classic",
    customRules: Object.assign({}, CLASSIC_RULES, { profile: "custom" })
  });

  return {
    GAME_ID,
    SAVE_VERSION,
    BOARD_SIZE,
    TOKENS_PER_PLAYER,
    SHELL_COUNT,
    STORAGE_KEYS,
    PLAYERS,
    GAME_MODES,
    SEATS_BY_COUNT,
    AI_DIFFICULTIES,
    LANGUAGES,
    CLASSIC_RULES,
    DEFAULT_SETTINGS
  };
});
