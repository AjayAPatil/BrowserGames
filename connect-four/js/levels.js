/* ============================================================================
   Connect Four — 100-Level Campaign Configuration & Difficulty Presets
   Every AI behaviour parameter is strictly config-driven for smooth,
   gradual progression across all 100 levels with no sudden difficulty spikes.
   Exposed on window.ConnectFourLevels.
   ============================================================================ */
(function (root) {
  "use strict";

  const TOTAL_LEVELS = 100;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  // Standalone Play Against Computer presets (Easy, Normal, Smart)
  const MODE_PRESETS = {
    easy: {
      id: "easy",
      label: "Easy",
      description: "Relaxed & beginner-friendly",
      depth: 0,
      useMinimax: false,
      randomMoveProb: 0.58,
      takeWinProb: 0.72,
      blockWinProb: 0.42,
      avoidGiftProb: 0.15,
      detectForks: false,
      centerWeight: 1.5,
      oppThreeWeight: 18,
      noiseScale: 18,
      topK: 4,
      thinkDelayMs: 320,
      nodeLimit: 500,
      timeLimitMs: 40
    },
    normal: {
      id: "normal",
      label: "Normal",
      description: "Balanced tactics & defense",
      depth: 2,
      useMinimax: true,
      randomMoveProb: 0.08,
      takeWinProb: 1.0,
      blockWinProb: 0.94,
      avoidGiftProb: 0.72,
      detectForks: true,
      centerWeight: 3.2,
      oppThreeWeight: 42,
      noiseScale: 10,
      topK: 2,
      thinkDelayMs: 360,
      nodeLimit: 8000,
      timeLimitMs: 70
    },
    smart: {
      id: "smart",
      label: "Smart",
      description: "Strategic look-ahead AI",
      depth: 5,
      useMinimax: true,
      randomMoveProb: 0.0,
      takeWinProb: 1.0,
      blockWinProb: 1.0,
      avoidGiftProb: 0.96,
      detectForks: true,
      centerWeight: 4.0,
      oppThreeWeight: 56,
      noiseScale: 4.5,
      topK: 2,
      thinkDelayMs: 410,
      nodeLimit: 26000,
      timeLimitMs: 110
    }
  };

  /**
   * Generates the exact 100 campaign levels matching the 10-band progression:
   *  1–10:  Very Easy   (Mostly random moves)
   * 11–20:  Easy        (Basic winning and blocking)
   * 21–30:  Easy+       (Recognises simple threats)
   * 31–40:  Normal      (Basic strategic moves)
   * 41–50:  Normal      (Better defensive play)
   * 51–60:  Normal+     (Recognises multiple threats)
   * 61–70:  Challenging (Deeper move evaluation)
   * 71–80:  Challenging (Stronger defensive strategy)
   * 81–90:  Advanced    (Deeper minimax search)
   * 91–100: Smart       (Strongest local AI configuration, still approachable)
   */
  const TIERS = [
    {
      start: 1, end: 10, label: "Very Easy", badge: "very-easy",
      summary: "Mostly random moves",
      from: { depth: 0, useMinimax: false, randomMoveProb: 0.88, takeWinProb: 0.30, blockWinProb: 0.14, avoidGiftProb: 0.0,  detectForks: false, centerWeight: 0.5, oppThreeWeight: 6,  noiseScale: 40, topK: 6, nodeLimit: 200,   timeLimitMs: 25 },
      to:   { depth: 0, useMinimax: false, randomMoveProb: 0.68, takeWinProb: 0.58, blockWinProb: 0.30, avoidGiftProb: 0.08, detectForks: false, centerWeight: 1.0, oppThreeWeight: 12, noiseScale: 28, topK: 5, nodeLimit: 350,   timeLimitMs: 30 }
    },
    {
      start: 11, end: 20, label: "Easy", badge: "easy",
      summary: "Basic winning and blocking",
      from: { depth: 0, useMinimax: false, randomMoveProb: 0.50, takeWinProb: 0.78, blockWinProb: 0.48, avoidGiftProb: 0.18, detectForks: false, centerWeight: 1.4, oppThreeWeight: 16, noiseScale: 22, topK: 4, nodeLimit: 500,   timeLimitMs: 35 },
      to:   { depth: 0, useMinimax: false, randomMoveProb: 0.30, takeWinProb: 0.92, blockWinProb: 0.68, avoidGiftProb: 0.32, detectForks: false, centerWeight: 1.9, oppThreeWeight: 22, noiseScale: 16, topK: 3, nodeLimit: 800,   timeLimitMs: 40 }
    },
    {
      start: 21, end: 30, label: "Easy+", badge: "easy-plus",
      summary: "Recognises simple threats",
      from: { depth: 1, useMinimax: true,  randomMoveProb: 0.24, takeWinProb: 0.95, blockWinProb: 0.76, avoidGiftProb: 0.42, detectForks: false, centerWeight: 2.2, oppThreeWeight: 26, noiseScale: 15, topK: 3, nodeLimit: 1800,  timeLimitMs: 45 },
      to:   { depth: 1, useMinimax: true,  randomMoveProb: 0.14, takeWinProb: 1.00, blockWinProb: 0.86, avoidGiftProb: 0.56, detectForks: true,  centerWeight: 2.6, oppThreeWeight: 32, noiseScale: 12, topK: 3, nodeLimit: 2800,  timeLimitMs: 50 }
    },
    {
      start: 31, end: 40, label: "Normal", badge: "normal",
      summary: "Basic strategic moves",
      from: { depth: 2, useMinimax: true,  randomMoveProb: 0.12, takeWinProb: 1.00, blockWinProb: 0.90, avoidGiftProb: 0.64, detectForks: true,  centerWeight: 2.9, oppThreeWeight: 36, noiseScale: 11, topK: 2, nodeLimit: 4500,  timeLimitMs: 60 },
      to:   { depth: 2, useMinimax: true,  randomMoveProb: 0.06, takeWinProb: 1.00, blockWinProb: 0.95, avoidGiftProb: 0.74, detectForks: true,  centerWeight: 3.1, oppThreeWeight: 40, noiseScale: 9,  topK: 2, nodeLimit: 6500,  timeLimitMs: 65 }
    },
    {
      start: 41, end: 50, label: "Normal", badge: "normal",
      summary: "Better defensive play",
      from: { depth: 2, useMinimax: true,  randomMoveProb: 0.05, takeWinProb: 1.00, blockWinProb: 0.97, avoidGiftProb: 0.79, detectForks: true,  centerWeight: 3.2, oppThreeWeight: 44, noiseScale: 8.5, topK: 2, nodeLimit: 8000, timeLimitMs: 70 },
      to:   { depth: 2, useMinimax: true,  randomMoveProb: 0.02, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.86, detectForks: true,  centerWeight: 3.4, oppThreeWeight: 48, noiseScale: 7.0, topK: 2, nodeLimit: 10000, timeLimitMs: 75 }
    },
    {
      start: 51, end: 60, label: "Normal+", badge: "normal-plus",
      summary: "Recognises multiple threats",
      from: { depth: 3, useMinimax: true,  randomMoveProb: 0.02, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.89, detectForks: true,  centerWeight: 3.5, oppThreeWeight: 50, noiseScale: 7.2, topK: 2, nodeLimit: 12000, timeLimitMs: 80 },
      to:   { depth: 3, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.93, detectForks: true,  centerWeight: 3.6, oppThreeWeight: 52, noiseScale: 6.0, topK: 2, nodeLimit: 15000, timeLimitMs: 85 }
    },
    {
      start: 61, end: 70, label: "Challenging", badge: "challenging",
      summary: "Deeper move evaluation",
      from: { depth: 3, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.94, detectForks: true,  centerWeight: 3.7, oppThreeWeight: 54, noiseScale: 5.5, topK: 2, nodeLimit: 16500, timeLimitMs: 90 },
      to:   { depth: 4, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.96, detectForks: true,  centerWeight: 3.8, oppThreeWeight: 55, noiseScale: 5.0, topK: 2, nodeLimit: 19000, timeLimitMs: 95 }
    },
    {
      start: 71, end: 80, label: "Challenging", badge: "challenging",
      summary: "Stronger defensive strategy",
      from: { depth: 4, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.97, detectForks: true,  centerWeight: 3.85, oppThreeWeight: 58, noiseScale: 4.6, topK: 2, nodeLimit: 21000, timeLimitMs: 100 },
      to:   { depth: 4, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.98, detectForks: true,  centerWeight: 3.95, oppThreeWeight: 62, noiseScale: 4.0, topK: 2, nodeLimit: 23000, timeLimitMs: 105 }
    },
    {
      start: 81, end: 90, label: "Advanced", badge: "advanced",
      summary: "Deeper minimax search",
      from: { depth: 4, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 0.99, detectForks: true,  centerWeight: 4.0, oppThreeWeight: 62, noiseScale: 3.8, topK: 2, nodeLimit: 24500, timeLimitMs: 110 },
      to:   { depth: 5, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 1.00, detectForks: true,  centerWeight: 4.1, oppThreeWeight: 64, noiseScale: 3.4, topK: 2, nodeLimit: 28000, timeLimitMs: 115 }
    },
    {
      start: 91, end: 100, label: "Smart", badge: "smart",
      summary: "Strongest local AI configuration",
      from: { depth: 5, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 1.00, detectForks: true,  centerWeight: 4.1, oppThreeWeight: 64, noiseScale: 3.2, topK: 2, nodeLimit: 29000, timeLimitMs: 120 },
      to:   { depth: 5, useMinimax: true,  randomMoveProb: 0.00, takeWinProb: 1.00, blockWinProb: 1.00, avoidGiftProb: 1.00, detectForks: true,  centerWeight: 4.2, oppThreeWeight: 66, noiseScale: 2.2, topK: 1, nodeLimit: 32000, timeLimitMs: 130 }
    }
  ];

  const CAMPAIGN_LEVELS = [];

  for (let i = 0; i < TIERS.length; i++) {
    const tier = TIERS[i];
    const span = tier.end - tier.start;
    for (let lvl = tier.start; lvl <= tier.end; lvl++) {
      const t = span === 0 ? 0 : (lvl - tier.start) / span;
      const depthRaw = lerp(tier.from.depth, tier.to.depth, t);
      const aiConfig = {
        id: "level-" + lvl,
        label: tier.label,
        depth: Math.round(depthRaw),
        useMinimax: t < 0.5 ? tier.from.useMinimax : tier.to.useMinimax,
        randomMoveProb: round3(lerp(tier.from.randomMoveProb, tier.to.randomMoveProb, t)),
        takeWinProb: round3(lerp(tier.from.takeWinProb, tier.to.takeWinProb, t)),
        blockWinProb: round3(lerp(tier.from.blockWinProb, tier.to.blockWinProb, t)),
        avoidGiftProb: round3(lerp(tier.from.avoidGiftProb, tier.to.avoidGiftProb, t)),
        detectForks: t < 0.5 ? tier.from.detectForks : tier.to.detectForks,
        centerWeight: round3(lerp(tier.from.centerWeight, tier.to.centerWeight, t)),
        oppThreeWeight: round3(lerp(tier.from.oppThreeWeight, tier.to.oppThreeWeight, t)),
        noiseScale: round3(lerp(tier.from.noiseScale, tier.to.noiseScale, t)),
        topK: Math.round(lerp(tier.from.topK, tier.to.topK, t)),
        thinkDelayMs: Math.round(lerp(280, 420, (lvl - 1) / (TOTAL_LEVELS - 1))),
        nodeLimit: Math.round(lerp(tier.from.nodeLimit, tier.to.nodeLimit, t)),
        timeLimitMs: Math.round(lerp(tier.from.timeLimitMs, tier.to.timeLimitMs, t))
      };

      CAMPAIGN_LEVELS.push({
        level: lvl,
        title: "Level " + lvl,
        tierIndex: i,
        difficultyLabel: tier.label,
        badgeClass: tier.badge,
        summary: tier.summary,
        ai: aiConfig
      });
    }
  }

  function getLevel(levelNum) {
    const idx = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelNum) || 1))) - 1;
    return CAMPAIGN_LEVELS[idx];
  }

  function getModePreset(diffId) {
    return MODE_PRESETS[diffId] || MODE_PRESETS.normal;
  }

  root.ConnectFourLevels = {
    TOTAL_LEVELS,
    TIERS,
    MODE_PRESETS,
    CAMPAIGN_LEVELS,
    getLevel,
    getModePreset
  };
})(window);
