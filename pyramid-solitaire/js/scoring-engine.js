/* ============================================================================
   Pyramid Solitaire — Scoring Engine
   Mode-aware scoring, bonuses, optional hint deductions, and 1–3 star rating.
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const BASE_SCORING = {
    kingRemove: 100,
    pairRemove: 100,
    clearBonus: 500,
    noHintBonus: 200,
    noUndoBonus: 100,
    timeBonusMax: 250,
    hintPenalty: 0
  };

  const MODE_SCORING = {
    level: {
      kingRemove: 100,
      pairRemove: 100,
      clearBonus: 500,
      noHintBonus: 200,
      noUndoBonus: 100,
      timeBonusMax: 250,
      hintPenalty: 25
    },
    endless: {
      kingRemove: 100,
      pairRemove: 100,
      clearBonus: 500,
      noHintBonus: 200,
      noUndoBonus: 100,
      timeBonusMax: 200,
      hintPenalty: 20
    },
    relaxed: {
      kingRemove: 100,
      pairRemove: 100,
      clearBonus: 500,
      noHintBonus: 200,
      noUndoBonus: 100,
      timeBonusMax: 0,
      hintPenalty: 0
    }
  };

  function getModeConfig(mode) {
    return MODE_SCORING[mode] || BASE_SCORING;
  }

  function scoreMove(moveType, mode) {
    const cfg = getModeConfig(mode);
    if (moveType === "king") return cfg.kingRemove;
    if (moveType === "pair") return cfg.pairRemove;
    return 0;
  }

  function getHintPenalty(mode) {
    return getModeConfig(mode).hintPenalty;
  }

  function calculateTimeBonus(elapsedSec, targetTimeSec, mode) {
    const cfg = getModeConfig(mode);
    if (!cfg.timeBonusMax || !targetTimeSec || targetTimeSec <= 0) return 0;
    const secs = Math.max(0, Number(elapsedSec) || 0);
    if (secs > targetTimeSec) return 0;
    const ratio = (targetTimeSec - secs) / targetTimeSec;
    return Math.round(cfg.timeBonusMax * (0.25 + 0.75 * ratio));
  }

  function calculateVictoryBonus(opts) {
    const o = opts || {};
    const mode = o.mode || "level";
    const cfg = getModeConfig(mode);
    const hintsUsed = Math.max(0, Number(o.hintsUsed) || 0);
    const undosUsed = Math.max(0, Number(o.undosUsed) || 0);
    const elapsedSec = Math.max(0, Number(o.elapsedSec) || 0);
    const targetTimeSec = Number(o.targetTimeSec) || 180;

    const clearBonus = cfg.clearBonus;
    const noHintBonus = hintsUsed === 0 ? cfg.noHintBonus : 0;
    const noUndoBonus = undosUsed === 0 ? cfg.noUndoBonus : 0;
    const timeBonus = calculateTimeBonus(elapsedSec, targetTimeSec, mode);
    const totalBonus = clearBonus + noHintBonus + noUndoBonus + timeBonus;

    return {
      clearBonus: clearBonus,
      noHintBonus: noHintBonus,
      noUndoBonus: noUndoBonus,
      timeBonus: timeBonus,
      totalBonus: totalBonus
    };
  }

  function calculateStars(opts) {
    const o = opts || {};
    const elapsedSec = Math.max(0, Number(o.elapsedSec) || 0);
    const targetTimeSec = Math.max(30, Number(o.targetTimeSec) || 180);
    const hintsUsed = Math.max(0, Number(o.hintsUsed) || 0);
    const undosUsed = Math.max(0, Number(o.undosUsed) || 0);

    // 3 stars: cleared within target time with minimal hints/undos
    if (elapsedSec <= targetTimeSec && hintsUsed <= 1 && undosUsed <= 2) {
      return 3;
    }
    // 2 stars: cleared within 1.5x target time or moderate assists
    if (elapsedSec <= targetTimeSec * 1.6 && hintsUsed <= 4) {
      return 2;
    }
    // 1 star: cleared!
    return 1;
  }

  const api = {
    BASE_SCORING: BASE_SCORING,
    MODE_SCORING: MODE_SCORING,
    getModeConfig: getModeConfig,
    scoreMove: scoreMove,
    getHintPenalty: getHintPenalty,
    calculateTimeBonus: calculateTimeBonus,
    calculateVictoryBonus: calculateVictoryBonus,
    calculateStars: calculateStars
  };

  root.PyramidScoringEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
