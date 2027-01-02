/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — Shared Configuration & Constants
   Traditional Marathi-style seed-sowing and collection game.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.GaayichaKhelConfig = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const GAME_ID = "gaayicha-khel";
  const TITLE_MR = "गायीचा खेळ";
  const TITLE_EN = "Gaayicha Khel";

  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 6;
  const BOXES_PER_PLAYER = 5;
  const INITIAL_PIECES_PER_BOX = 5;
  const THREE_PIECE_TARGET = 3;

  const STORAGE_KEYS = Object.freeze({
    save: "gpg_gaayicha_khel_save_v1",
    settings: "gpg_gaayicha_khel_settings_v1"
  });

  const MODES = Object.freeze({
    normal: Object.freeze({
      id: "normal",
      label: "Normal Mode",
      labelMr: "सामान्य प्रकार",
      description: "Standard rules with all three-piece (गाय) and empty-box captures."
    }),
    relaxed: Object.freeze({
      id: "relaxed",
      label: "Relaxed Mode",
      labelMr: "शांत प्रकार",
      description: "Identical rules with no time pressure — take your time and enjoy."
    })
  });

  const PLAYER_THEMES = Object.freeze([
    Object.freeze({
      id: 0,
      defaultName: "Player 1",
      shortLabel: "P1",
      primary: "#c8431e",
      soft: "#fff0eb",
      border: "#9e3112",
      ring: "#f4a582",
      badgeText: "#ffffff",
      seedPrimary: "#d94f30",
      seedHighlight: "#ffb69e",
      seedDark: "#7e220c",
      motif: "terracotta"
    }),
    Object.freeze({
      id: 1,
      defaultName: "Player 2",
      shortLabel: "P2",
      primary: "#1e6b52",
      soft: "#e9f7f2",
      border: "#134a38",
      ring: "#84cbb3",
      badgeText: "#ffffff",
      seedPrimary: "#1f9d78",
      seedHighlight: "#a6efd9",
      seedDark: "#0c4f3b",
      motif: "jade"
    }),
    Object.freeze({
      id: 2,
      defaultName: "Player 3",
      shortLabel: "P3",
      primary: "#2368c9",
      soft: "#eaf3ff",
      border: "#17488e",
      ring: "#91bcf7",
      badgeText: "#ffffff",
      seedPrimary: "#2b78e4",
      seedHighlight: "#b7d6ff",
      seedDark: "#103a78",
      motif: "indigo"
    }),
    Object.freeze({
      id: 3,
      defaultName: "Player 4",
      shortLabel: "P4",
      primary: "#b87a00",
      soft: "#fff8e1",
      border: "#825600",
      ring: "#f4cf6a",
      badgeText: "#ffffff",
      seedPrimary: "#e09f0b",
      seedHighlight: "#ffeba6",
      seedDark: "#7a5100",
      motif: "marigold"
    }),
    Object.freeze({
      id: 4,
      defaultName: "Player 5",
      shortLabel: "P5",
      primary: "#7b3fa0",
      soft: "#f6eefe",
      border: "#552773",
      ring: "#c9a3e5",
      badgeText: "#ffffff",
      seedPrimary: "#8f4eb8",
      seedHighlight: "#e3c8f5",
      seedDark: "#4a1d66",
      motif: "jamun"
    }),
    Object.freeze({
      id: 5,
      defaultName: "Player 6",
      shortLabel: "P6",
      primary: "#b83265",
      soft: "#fdeef4",
      border: "#851f46",
      ring: "#ee9cba",
      badgeText: "#ffffff",
      seedPrimary: "#d14178",
      seedHighlight: "#f9bed4",
      seedDark: "#70173a",
      motif: "rose"
    })
  ]);

  const ANIM_SPEEDS = Object.freeze({
    slow: Object.freeze({
      id: "slow",
      label: "Slow (Clear)",
      pickupMs: 520,
      dropMs: 480,
      relayPauseMs: 820,
      flyMs: 380,
      threeHighlightMs: 1100,
      emptyHighlightMs: 1050,
      afterCaptureMs: 650
    }),
    normal: Object.freeze({
      id: "normal",
      label: "Normal",
      pickupMs: 340,
      dropMs: 300,
      relayPauseMs: 560,
      flyMs: 250,
      threeHighlightMs: 820,
      emptyHighlightMs: 780,
      afterCaptureMs: 480
    }),
    fast: Object.freeze({
      id: "fast",
      label: "Fast",
      pickupMs: 180,
      dropMs: 160,
      relayPauseMs: 300,
      flyMs: 140,
      threeHighlightMs: 480,
      emptyHighlightMs: 460,
      afterCaptureMs: 280
    })
  });

  const DEFAULT_SETTINGS = Object.freeze({
    soundEnabled: true,
    reduceAnimations: false,
    animSpeed: "slow",
    showSequenceArrows: true,
    aiDifficulty: "smart",
    lastPlayerCount: 2,
    lastMode: "normal",
    lastPlayerNames: PLAYER_THEMES.map((t) => t.defaultName),
    lastPlayerTypes: PLAYER_THEMES.map(() => "human")
  });

  return {
    GAME_ID,
    TITLE_MR,
    TITLE_EN,
    MIN_PLAYERS,
    MAX_PLAYERS,
    BOXES_PER_PLAYER,
    INITIAL_PIECES_PER_BOX,
    THREE_PIECE_TARGET,
    STORAGE_KEYS,
    MODES,
    ANIM_SPEEDS,
    PLAYER_THEMES,
    DEFAULT_SETTINGS
  };
});
