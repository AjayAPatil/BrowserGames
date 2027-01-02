/* ============================================================================
   Mendikot — Configuration, Constants, Suits, Ranks & Ruleset Presets
   Zero-dependency browser module (also CommonJS-compatible for unit tests).
   ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MendikotConfig = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const SUITS = Object.freeze(["spades", "hearts", "clubs", "diamonds"]);

  const SUIT_INFO = Object.freeze({
    spades: Object.freeze({ id: "spades", symbol: "\u2660", name: "Spades", short: "S", color: "black", order: 0 }),
    hearts: Object.freeze({ id: "hearts", symbol: "\u2665", name: "Hearts", short: "H", color: "red", order: 1 }),
    clubs: Object.freeze({ id: "clubs", symbol: "\u2663", name: "Clubs", short: "C", color: "black", order: 2 }),
    diamonds: Object.freeze({ id: "diamonds", symbol: "\u2666", name: "Diamonds", short: "D", color: "red", order: 3 })
  });

  // Standard 52-card rank order (high to low)
  const RANKS = Object.freeze(["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"]);

  const RANK_VALUE = Object.freeze({
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
    "6": 6,
    "7": 7,
    "8": 8,
    "9": 9,
    "10": 10,
    "J": 11,
    "Q": 12,
    "K": 13,
    "A": 14
  });

  const SEATS = Object.freeze([0, 1, 2, 3]); // 0: South, 1: West, 2: North, 3: East (clockwise)

  const SEAT_POSITIONS = Object.freeze(["south", "west", "north", "east"]);

  const SEAT_TEAMS = Object.freeze({
    0: "A", // South (Human)
    1: "B", // West (Opponent)
    2: "A", // North (Partner)
    3: "B"  // East (Opponent)
  });

  const TEAM_NAMES = Object.freeze({
    A: "Team A",
    B: "Team B"
  });

  const AVATARS = Object.freeze(["\uD83E\uDDD1", "\uD83E\uDD16", "\uD83E\uDDD2", "\uD83C\uDFAD"]);

  const DEFAULT_PLAYER_NAMES = Object.freeze([
    "You",
    "Rohan",
    "Priya",
    "Kabir"
  ]);

  const DEFAULT_LOCAL_NAMES = Object.freeze([
    "Player 1",
    "Player 2",
    "Player 3",
    "Player 4"
  ]);

  const RULESETS = Object.freeze({
    "cut-trump": Object.freeze({
      id: "cut-trump",
      name: "Cut Hukam (Classic)",
      shortName: "Cut Hukam",
      trumpMode: "cut",
      trumpActiveOnFirstCut: true,
      allowTrumpCutWhenVoid: true,
      allowFreeDiscardWhenVoid: true,
      endOnFourTens: true,
      winMode: "four-tens-or-majority",
      description:
        "Standard Indian Mendikot: play begins without trump. The first time a player cannot follow the led suit, the suit they play becomes trump (Hukam) for the rest of the round."
    }),
    "hidden-trump": Object.freeze({
      id: "hidden-trump",
      name: "Band Hukam (Hidden Trump)",
      shortName: "Band Hukam",
      trumpMode: "hidden",
      trumpActiveOnFirstCut: true,
      allowTrumpCutWhenVoid: true,
      allowFreeDiscardWhenVoid: true,
      endOnFourTens: true,
      winMode: "four-tens-or-majority",
      description:
        "Traditional secret-trump Mendikot: the starting player secretly chooses a trump suit face-down before trick 1. When a player cannot follow suit, they can reveal trump to activate it!"
    }),
    "fixed-trump": Object.freeze({
      id: "fixed-trump",
      name: "Open Hukam (Fixed Trump)",
      shortName: "Open Hukam",
      trumpMode: "fixed",
      trumpActiveOnFirstCut: true,
      allowTrumpCutWhenVoid: true,
      allowFreeDiscardWhenVoid: true,
      endOnFourTens: true,
      winMode: "four-tens-or-majority",
      description:
        "A trump suit is openly chosen (or selected randomly) before the first trick begins. Any trump card beats non-trump cards."
    }),
    "no-trump": Object.freeze({
      id: "no-trump",
      name: "Simple Classic (No Trump)",
      shortName: "No Trump",
      trumpMode: "none",
      trumpActiveOnFirstCut: false,
      allowTrumpCutWhenVoid: false,
      allowFreeDiscardWhenVoid: true,
      endOnFourTens: true,
      winMode: "four-tens-or-majority",
      description:
        "Pure follow-suit Mendikot with no trump suit. The highest card of the led suit always wins the trick."
    })
  });

  const WIN_MODES = Object.freeze({
    "four-tens-or-majority": Object.freeze({
      id: "four-tens-or-majority",
      name: "Classic (4 Tens or Majority)",
      description:
        "Capture all four 10s for an instant Mendikot! Otherwise 3–1 tens wins. A 2–2 tie is broken by most tricks (7+)."
    }),
    "exact-four-tens": Object.freeze({
      id: "exact-four-tens",
      name: "Strict Mendikot (All 4 Tens)",
      description:
        "Only a team capturing all four 10 cards wins the round. 3–1 or 2–2 ends in a Draw."
    }),
    "tens-and-tricks-points": Object.freeze({
      id: "tens-and-tricks-points",
      name: "Points Mode (10s + Tricks)",
      description:
        "Each captured 10 is worth 10 pts, each trick is worth 1 pt, plus +20 bonus for sweeping all four 10s. Highest score wins!"
    })
  });

  const SPEED_PRESETS = Object.freeze({
    slow: Object.freeze({ id: "slow", label: "Slow", aiDelayMs: 950, trickHoldMs: 1600, dealStepMs: 42 }),
    normal: Object.freeze({ id: "normal", label: "Normal", aiDelayMs: 560, trickHoldMs: 1150, dealStepMs: 28 }),
    fast: Object.freeze({ id: "fast", label: "Fast", aiDelayMs: 250, trickHoldMs: 680, dealStepMs: 14 }),
    instant: Object.freeze({ id: "instant", label: "Instant", aiDelayMs: 90, trickHoldMs: 360, dealStepMs: 0 })
  });

  const DEFAULT_SETTINGS = Object.freeze({
    mode: "ai",                  // "ai" | "local" | "practice"
    difficulty: "medium",        // "easy" | "medium" | "hard"
    localHumanCount: 2,          // 2 | 3 | 4
    localPairMode: "opponents",  // "opponents" (0 & 1 human) | "partners" (0 & 2 human)
    rulesetId: "cut-trump",
    winModeId: "four-tens-or-majority",
    endOnFourTens: true,
    fixedTrumpSuit: "random",    // "random" | "spades" | "hearts" | "clubs" | "diamonds"
    playerNames: DEFAULT_PLAYER_NAMES.slice(),
    sortOrder: "suit-desc",      // "suit-desc" | "suit-asc" | "rank-desc" | "rank-asc"
    soundEnabled: false,         // Disabled by default per specification
    musicEnabled: false,         // Disabled by default per specification
    animationsEnabled: true,
    animSpeed: "normal",         // "slow" | "normal" | "fast" | "instant"
    showHints: false,            // Auto-enabled in Practice mode regardless
    showValidMoves: true
  });

  const STORAGE_KEYS = Object.freeze({
    settings: "gpg_mendikot_settings_v1",
    stats: "gpg_mendikot_stats_v1",
    history: "gpg_mendikot_history_v1"
  });

  return Object.freeze({
    SUITS,
    SUIT_INFO,
    RANKS,
    RANK_VALUE,
    SEATS,
    SEAT_POSITIONS,
    SEAT_TEAMS,
    TEAM_NAMES,
    AVATARS,
    DEFAULT_PLAYER_NAMES,
    DEFAULT_LOCAL_NAMES,
    RULESETS,
    WIN_MODES,
    SPEED_PRESETS,
    DEFAULT_SETTINGS,
    STORAGE_KEYS
  });
});
