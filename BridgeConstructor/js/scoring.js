/* ============================================================================
   Bridge Constructor — Scoring & Star Rating Engine
   Uses Construction Credits (virtual in-game currency).
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /**
   * Calculate campaign result stars and score.
   * 3 stars: Complete within target budget AND maintain >= 30% stability (0 breaks)
   * 2 stars: Complete within max budget
   * 1 star:  Successfully transport all required vehicles
   */
  function evaluateCampaign(level, simSummary) {
    const budget = Number(level.budget) || 5000;
    const targetBudget = Number(level.targetBudget) || Math.round(budget * 0.8);
    const spent = Number(simSummary.budgetSpent) || 0;
    const remaining = Math.max(0, budget - spent);
    const maxStress = Number(simSummary.maxStressRatio) || 0;
    const brokenCount = Number(simSummary.brokenCount) || 0;
    const vehiclesCrossed = Number(simSummary.vehiclesCrossed) || 0;

    // Stability percentage: 100 when stress is low and 0 breaks
    const stressPenalty = clamp(maxStress * 55, 0, 72);
    const breakPenalty = brokenCount * 22;
    const stability = Math.round(clamp(100 - stressPenalty - breakPenalty, 5, 100));

    // Efficiency percentage based on budget saved
    const efficiency = Math.round(clamp((1 - spent / Math.max(1, budget)) * 100, 0, 100));

    let stars = 1;
    if (spent <= budget) stars = 2;
    if (spent <= targetBudget && brokenCount === 0 && maxStress <= 0.96) stars = 3;

    // Score formula rewards economy, stability, and vehicles transported
    const baseScore = 1000 + (level.id || 1) * 80;
    const budgetBonus = Math.round(Math.max(0, remaining) * 0.5);
    const stabilityBonus = Math.round(stability * 12);
    const vehicleBonus = vehiclesCrossed * 150;
    const starBonus = stars * 300;
    const score = baseScore + budgetBonus + stabilityBonus + vehicleBonus + starBonus;

    return {
      stars,
      score,
      stability,
      efficiency,
      budgetSpent: spent,
      budgetRemaining: remaining,
      targetBudget,
      maxBudget: budget,
      brokenCount,
      vehiclesCrossed
    };
  }

  /**
   * Calculate score for one cleared bridge in Endless Mode.
   */
  function evaluateEndlessBridge(challenge, simSummary, streak) {
    const budget = Number(challenge.budget) || 5000;
    const spent = Number(simSummary.budgetSpent) || 0;
    const remaining = Math.max(0, budget - spent);
    const maxStress = Number(simSummary.maxStressRatio) || 0;
    const brokenCount = Number(simSummary.brokenCount) || 0;
    const stability = Math.round(clamp(100 - clamp(maxStress * 55, 0, 70) - brokenCount * 20, 5, 100));
    const efficiency = Math.round(clamp((1 - spent / Math.max(1, budget)) * 100, 0, 100));
    const vehiclesCrossed = Number(simSummary.vehiclesCrossed) || 0;
    const streakMult = 1 + Math.min(2.0, (streak || 0) * 0.12);

    const raw =
      1200 +
      Math.round(remaining * 0.6) +
      stability * 14 +
      efficiency * 8 +
      vehiclesCrossed * 200;

    return {
      bridgeScore: Math.round(raw * streakMult),
      stability,
      efficiency,
      budgetSpent: spent,
      budgetRemaining: remaining,
      vehiclesCrossed,
      brokenCount
    };
  }

  BC.scoring = {
    evaluateCampaign,
    evaluateEndlessBridge
  };
})(window);
