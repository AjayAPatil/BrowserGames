/* ============================================================================
   Dice Roll — Configuration & Presets
   Shared constants for dice presets, background themes, animation speeds,
   continuous intervals, and 3D cube face orientations.
   ============================================================================ */
(function (root) {
  "use strict";

  const FACE_ROTATIONS = Object.freeze({
    1: { x: 0, y: 0 },
    2: { x: 0, y: -90 },
    3: { x: -90, y: 0 },
    4: { x: 90, y: 0 },
    5: { x: 0, y: 90 },
    6: { x: 0, y: 180 }
  });

  // Traditional 3x3 grid pip positions (1-indexed: row-major 1..9)
  const PIP_PATTERNS = Object.freeze({
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
  });

  const DICE_PRESETS = Object.freeze([
    {
      id: "classic-white",
      name: "Classic White",
      diceColor: "#ffffff",
      dotColor: "#1d2b53",
      edgeColor: "#c6d4e6"
    },
    {
      id: "black-dice",
      name: "Black Dice",
      diceColor: "#202532",
      dotColor: "#f8fafc",
      edgeColor: "#10131c"
    },
    {
      id: "red-dice",
      name: "Red Dice",
      diceColor: "#c83b2b",
      dotColor: "#fff8f1",
      edgeColor: "#8f2419"
    },
    {
      id: "blue-dice",
      name: "Blue Dice",
      diceColor: "#2368c9",
      dotColor: "#ffffff",
      edgeColor: "#17458a"
    },
    {
      id: "green-dice",
      name: "Green Dice",
      diceColor: "#1d8553",
      dotColor: "#f4fff8",
      edgeColor: "#115735"
    },
    {
      id: "golden-dice",
      name: "Golden Dice",
      diceColor: "#eab308",
      dotColor: "#2b2004",
      edgeColor: "#a87c03"
    }
  ]);

  const BG_THEMES = Object.freeze([
    { id: "graph", name: "Graph Paper", swatch: "#f4f8fc" },
    { id: "warm", name: "Warm Notebook", swatch: "#fbf6eb" },
    { id: "mint", name: "Mint Grid", swatch: "#effaf4" },
    { id: "blueprint", name: "Blueprint", swatch: "#1a4173" },
    { id: "slate", name: "Chalkboard", swatch: "#1f2937" }
  ]);

  const SPEED_SETTINGS = Object.freeze({
    slow: { label: "Slow", durationMs: 1250, spins: 2 },
    normal: { label: "Normal", durationMs: 800, spins: 2 },
    fast: { label: "Fast", durationMs: 420, spins: 1 }
  });

  const CONTINUOUS_INTERVALS = Object.freeze([1, 2, 5]);
  const MAX_HISTORY = 20;
  const MIN_DICE = 1;
  const MAX_DICE = 6;

  const MODES = Object.freeze([
    { id: "single", label: "Single Roll", shortLabel: "Single" },
    { id: "continuous", label: "Continuous Roll", shortLabel: "Auto" },
    { id: "target", label: "Target Number", shortLabel: "Target" },
    { id: "relax", label: "Relax Mode", shortLabel: "Relax" }
  ]);

  const DEFAULT_PREFS = Object.freeze({
    diceCount: 1,
    mode: "single",
    continuousIntervalSec: 2,
    targetNumber: 6,
    presetId: "classic-white",
    diceColor: "#ffffff",
    dotColor: "#1d2b53",
    bgTheme: "graph",
    speed: "normal",
    soundEnabled: true,
    vibrationEnabled: true
  });

  root.DiceRollConfig = Object.freeze({
    STORAGE_KEY_PREFS: "gpg_dice_roll_prefs_v1",
    STORAGE_KEY_STATS: "gpg_dice_roll_stats_v1",
    FACE_ROTATIONS,
    PIP_PATTERNS,
    DICE_PRESETS,
    BG_THEMES,
    SPEED_SETTINGS,
    CONTINUOUS_INTERVALS,
    MAX_HISTORY,
    MIN_DICE,
    MAX_DICE,
    MODES,
    DEFAULT_PREFS
  });
})(window);
