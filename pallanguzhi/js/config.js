/* ============================================================================
   Pallanguzhi (पल्लांगुळी / பல்லாங்குழி) — Configuration & Rules Metadata
   Classic Tamil Nadu variant: 2 rows × 7 pits × 6 seeds = 84 seeds.
   Completely separate from Gaayicha Khel.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PallanguzhiConfig = factory();
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const GAME_ID = "pallanguzhi";
  const SAVE_KEY = "gpg_pallanguzhi_save_v1";
  const SETTINGS_KEY = "gpg_pallanguzhi_settings_v1";
  const SAVE_VERSION = 1;

  const TRADITIONAL = {
    pitsPerPlayer: 7,
    seedsPerPit: 6,
    totalPits: 14,
    totalSeeds: 84,
    pasuEnabled: true,
    pasuCount: 4,
    pasuOwner: "row_owner", // "row_owner" (Tamil Nadu default) | "active_player"
    captureVariant: "gap_capture", // "gap_capture" | "none"
    roundVariant: "multi_round", // "multi_round" | "single_round"
    maxRelaySteps: 500,
    maxRounds: 25
  };

  const CUSTOM_LIMITS = {
    minPitsPerPlayer: 3,
    maxPitsPerPlayer: 9,
    minSeedsPerPit: 2,
    maxSeedsPerPit: 10
  };

  const MODES = {
    traditional: {
      id: "traditional",
      label: "Traditional",
      shortLabel: "Traditional",
      description: "Classic 14-pit board, 6 seeds per pit, relay sowing, gap capture, and optional Pasu rule."
    },
    relaxed: {
      id: "relaxed",
      label: "Relaxed",
      shortLabel: "Relaxed",
      description: "Same traditional rules with no timers or pressure. Play calmly at your own pace."
    },
    practice: {
      id: "practice",
      label: "Practice",
      shortLabel: "Practice",
      description: "Shows legal moves, relay/capture previews, step explanations, and optional computer opponent."
    }
  };

  const ANIMATION_SPEEDS = {
    slow: { id: "slow", label: "Slow", stepMs: 420, dropMs: 260, eventMs: 680 },
    normal: { id: "normal", label: "Normal", stepMs: 240, dropMs: 145, eventMs: 420 },
    fast: { id: "fast", label: "Fast", stepMs: 110, dropMs: 70, eventMs: 220 }
  };

  const DEFAULT_SETTINGS = {
    variant: "traditional", // "traditional" | "custom"
    mode: "traditional", // "traditional" | "relaxed" | "practice"
    opponent: "human", // "human" | "cpu"
    aiDifficulty: "normal", // "easy" | "normal"
    pitsPerPlayer: TRADITIONAL.pitsPerPlayer,
    seedsPerPit: TRADITIONAL.seedsPerPit,
    pasuEnabled: TRADITIONAL.pasuEnabled,
    pasuOwner: TRADITIONAL.pasuOwner,
    roundVariant: TRADITIONAL.roundVariant,
    captureVariant: TRADITIONAL.captureVariant,
    soundEnabled: true,
    reducedAnimations: false,
    animationSpeed: "normal",
    showPreview: true,
    playerNames: ["Player 1", "Player 2"]
  };

  return {
    GAME_ID,
    SAVE_KEY,
    SETTINGS_KEY,
    SAVE_VERSION,
    TRADITIONAL,
    CUSTOM_LIMITS,
    MODES,
    ANIMATION_SPEEDS,
    DEFAULT_SETTINGS
  };
});
