/* ============================================================================
   Teen Patti (तीन पत्ती) — Configuration, Constants & Ruleset Presets
   Zero-dependency browser module (also CommonJS-compatible for unit tests).
   ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TeenPattiConfig = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const SUITS = Object.freeze(["spades", "hearts", "diamonds", "clubs"]);

  const SUIT_INFO = Object.freeze({
    spades: Object.freeze({ id: "spades", symbol: "\u2660", name: "Spades", short: "S", color: "black", order: 0 }),
    hearts: Object.freeze({ id: "hearts", symbol: "\u2665", name: "Hearts", short: "H", color: "red", order: 1 }),
    diamonds: Object.freeze({ id: "diamonds", symbol: "\u2666", name: "Diamonds", short: "D", color: "red", order: 2 }),
    clubs: Object.freeze({ id: "clubs", symbol: "\u2663", name: "Clubs", short: "C", color: "black", order: 3 })
  });

  const RANKS = Object.freeze(["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]);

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

  // Hand category ranks (higher is stronger)
  const HAND_CATEGORIES = Object.freeze({
    HIGH_CARD: Object.freeze({ id: "high-card", code: 1, name: "High Card", hindi: "हाई कार्ड", short: "High" }),
    PAIR: Object.freeze({ id: "pair", code: 2, name: "Pair", hindi: "जोड़ी", short: "Pair" }),
    COLOR: Object.freeze({ id: "color", code: 3, name: "Color (Flush)", hindi: "कलर", short: "Color" }),
    SEQUENCE: Object.freeze({ id: "sequence", code: 4, name: "Sequence (Run)", hindi: "रन", short: "Seq" }),
    PURE_SEQUENCE: Object.freeze({ id: "pure-sequence", code: 5, name: "Pure Sequence", hindi: "पक्की रन", short: "Pure Seq" }),
    TRAIL: Object.freeze({ id: "trail", code: 6, name: "Trail (Three of a Kind)", hindi: "ट्रेल", short: "Trail" })
  });

  const CATEGORY_BY_CODE = Object.freeze({
    1: HAND_CATEGORIES.HIGH_CARD,
    2: HAND_CATEGORIES.PAIR,
    3: HAND_CATEGORIES.COLOR,
    4: HAND_CATEGORIES.SEQUENCE,
    5: HAND_CATEGORIES.PURE_SEQUENCE,
    6: HAND_CATEGORIES.TRAIL
  });

  // A-2-3 sequence rule options (Indian regional variations)
  const A23_RULES = Object.freeze({
    "a23-second": Object.freeze({
      id: "a23-second",
      name: "Classic: A-K-Q > A-2-3 > K-Q-J",
      shortName: "A-2-3 Second",
      description: "Standard Indian Teen Patti rule. A-K-Q is the highest sequence, followed immediately by A-2-3, then K-Q-J down to 4-3-2."
    }),
    "a23-highest": Object.freeze({
      id: "a23-highest",
      name: "High A-2-3: A-2-3 > A-K-Q > K-Q-J",
      shortName: "A-2-3 Top",
      description: "Popular house rule where A-2-3 outranks A-K-Q as the strongest possible sequence."
    }),
    "a23-lowest": Object.freeze({
      id: "a23-lowest",
      name: "Low A-2-3: A-K-Q > K-Q-J > ... > A-2-3",
      shortName: "A-2-3 Low",
      description: "Straight-low variation where A-2-3 is treated as the weakest valid sequence below 4-3-2."
    })
  });

  // AI Personalities
  const AI_PERSONALITIES = Object.freeze({
    aggressive: Object.freeze({
      id: "aggressive",
      name: "Aggressive",
      badge: "AGGR",
      raiseBias: 0.34,
      bluffRate: 0.24,
      foldThresholdMod: -0.14,
      seeDelayBias: 0.2,
      sideshowAggression: 0.35
    }),
    conservative: Object.freeze({
      id: "conservative",
      name: "Conservative",
      badge: "SAFE",
      raiseBias: -0.16,
      bluffRate: 0.04,
      foldThresholdMod: 0.14,
      seeDelayBias: -0.25,
      sideshowAggression: 0.55
    }),
    balanced: Object.freeze({
      id: "balanced",
      name: "Balanced",
      badge: "BAL",
      raiseBias: 0.05,
      bluffRate: 0.11,
      foldThresholdMod: 0.0,
      seeDelayBias: 0.0,
      sideshowAggression: 0.45
    }),
    bluffer: Object.freeze({
      id: "bluffer",
      name: "Bluffer",
      badge: "BLUF",
      raiseBias: 0.2,
      bluffRate: 0.38,
      foldThresholdMod: -0.1,
      seeDelayBias: 0.35,
      sideshowAggression: 0.2
    }),
    unpredictable: Object.freeze({
      id: "unpredictable",
      name: "Unpredictable",
      badge: "WILD",
      raiseBias: 0.1,
      bluffRate: 0.22,
      foldThresholdMod: 0.0,
      seeDelayBias: 0.15,
      sideshowAggression: 0.4
    })
  });

  const PERSONALITY_ORDER = Object.freeze([
    "balanced",
    "aggressive",
    "conservative",
    "bluffer",
    "unpredictable"
  ]);

  const AI_ROSTER = Object.freeze([
    Object.freeze({ name: "Aarav", avatar: "\uD83E\uDD16", personality: "aggressive" }),
    Object.freeze({ name: "Diya", avatar: "\uD83E\uDDD5", personality: "conservative" }),
    Object.freeze({ name: "Kabir", avatar: "\uD83D\uDE0E", personality: "bluffer" }),
    Object.freeze({ name: "Meera", avatar: "\uD83E\uDDD1\u200D\uD83C\uDF93", personality: "balanced" }),
    Object.freeze({ name: "Rohan", avatar: "\uD83C\uDFAD", personality: "unpredictable" })
  ]);

  const LOCAL_AVATARS = Object.freeze([
    "\uD83E\uDDD1",
    "\uD83D\uDC69",
    "\uD83E\uDDD4",
    "\uD83E\uDDD2",
    "\uD83D\uDC71",
    "\uD83E\uDDD3"
  ]);

  const HUMAN_AVATAR = "\uD83E\uDDD1";

  const SPEED_PRESETS = Object.freeze({
    slow: Object.freeze({ id: "slow", label: "Slow", aiDelayMs: 1150, dealStepMs: 110, chipAnimMs: 520, showHoldMs: 2600 }),
    normal: Object.freeze({ id: "normal", label: "Normal", aiDelayMs: 700, dealStepMs: 70, chipAnimMs: 360, showHoldMs: 1800 }),
    fast: Object.freeze({ id: "fast", label: "Fast", aiDelayMs: 320, dealStepMs: 35, chipAnimMs: 220, showHoldMs: 1100 }),
    instant: Object.freeze({ id: "instant", label: "Instant", aiDelayMs: 80, dealStepMs: 0, chipAnimMs: 0, showHoldMs: 400 })
  });

  const STARTING_CHIP_OPTIONS = Object.freeze([500, 1000, 2500, 5000, 10000]);
  const BOOT_OPTIONS = Object.freeze([5, 10, 20, 50, 100]);
  const MAX_BET_MULTIPLIERS = Object.freeze([16, 32, 64, 128, 256]);
  const TIMEOUT_OPTIONS = Object.freeze([0, 15, 30, 45, 60]);
  const MAX_BLIND_OPTIONS = Object.freeze([0, 2, 4, 6]); // 0 = unlimited consecutive blinds

  const DEFAULT_RULES = Object.freeze({
    a23Rule: "a23-second",               // "a23-second" | "a23-highest" | "a23-lowest"
    blindEnabled: true,                  // If false, everyone starts seen
    maxConsecutiveBlinds: 4,             // 0 = unlimited, or 2/4/6 consecutive blind turns
    sideshowEnabled: true,               // Allow seen players to request sideshow
    sideshowCanDecline: true,            // Target may decline sideshow
    showEnabled: true,                   // Allow show when 2 players remain
    allowSeenShowAgainstBlind: false,    // Standard rule: seen cannot force show vs blind
    allInEnabled: true,                  // Allow short-stack all-in with side pots
    maxBetMultiplier: 64,                // Max seen bet = boot * maxBetMultiplier
    potLimitMultiplier: 1024,            // Auto-showdown if pot >= boot * potLimitMultiplier (0 = off)
    tieBreaker: "requester-loses",       // Standard Teen Patti: requester loses exact tie on show/sideshow
    turnTimeoutAction: "pack"            // "pack" | "auto-call"
  });

  const DEFAULT_SETTINGS = Object.freeze({
    mode: "ai",                          // "ai" | "local" | "practice"
    aiCount: 3,                          // 2..5 AI opponents (3..6 total players)
    localPlayerCount: 4,                 // 2..6 local players
    difficulty: "medium",                // "easy" | "medium" | "hard"
    startingChips: 1000,
    bootAmount: 10,
    playerName: "You",
    localNames: Object.freeze(["Player 1", "Player 2", "Player 3", "Player 4", "Player 5", "Player 6"]),
    rules: DEFAULT_RULES,
    turnTimeoutSec: 0,                   // 0 = off, else 15/30/45/60
    animationsEnabled: true,
    animSpeed: "normal",                 // "slow" | "normal" | "fast" | "instant"
    soundEnabled: false,                 // Disabled by default per spec
    autoSortCards: true,
    showTutorialHints: true,
    confirmPack: true,
    confirmShow: true
  });

  const STORAGE_KEYS = Object.freeze({
    settings: "gpg_teen_patti_settings_v1",
    stats: "gpg_teen_patti_stats_v1",
    history: "gpg_teen_patti_history_v1"
  });

  return Object.freeze({
    SUITS,
    SUIT_INFO,
    RANKS,
    RANK_VALUE,
    HAND_CATEGORIES,
    CATEGORY_BY_CODE,
    A23_RULES,
    AI_PERSONALITIES,
    PERSONALITY_ORDER,
    AI_ROSTER,
    LOCAL_AVATARS,
    HUMAN_AVATAR,
    SPEED_PRESETS,
    STARTING_CHIP_OPTIONS,
    BOOT_OPTIONS,
    MAX_BET_MULTIPLIERS,
    TIMEOUT_OPTIONS,
    MAX_BLIND_OPTIONS,
    DEFAULT_RULES,
    DEFAULT_SETTINGS,
    STORAGE_KEYS
  });
});
