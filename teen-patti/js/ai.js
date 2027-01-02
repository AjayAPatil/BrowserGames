/* ============================================================================
   Teen Patti (तीन पत्ती) — Strategic AI Opponent Engine
   Operates strictly on sanitized player views (NEVER accesses hidden cards!).
   Supports 3 difficulty levels (easy, medium, hard) and 5 personalities
   (aggressive, conservative, balanced, bluffer, unpredictable).
   Also provides contextual Practice Mode hints using the same fair evaluation.
   ============================================================================ */
(function (root, factory) {
  let config = root && root.TeenPattiConfig;
  let rules = root && root.TeenPattiRules;
  if (typeof require === "function" && typeof module === "object" && module.exports) {
    config = config || require("./config.js");
    rules = rules || require("./rules.js");
  }
  const api = factory(config, rules);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TeenPattiAI = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config, Rules) {
  "use strict";

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function randomOf(rng) {
    return typeof rng === "function" ? rng() : Math.random();
  }

  /**
   * Estimates average threat level from active opponents based strictly on
   * publicly observable betting behavior (raises, folds, blind persistence).
   */
  function estimateOpponentThreat(view) {
    const me = view.players[view.viewerSeat];
    const opponents = view.players.filter((p) => !p.folded && !p.eliminated && p.seat !== view.viewerSeat);
    if (opponents.length === 0) return 0.35;

    let threatSum = 0;
    for (let i = 0; i < opponents.length; i++) {
      const opp = opponents[i];
      const raiseRate = opp.roundsPlayed > 0 ? opp.totalRaises / Math.max(1, opp.roundsPlayed) : 0.2;
      const foldRate = opp.roundsPlayed > 0 ? opp.totalFolds / Math.max(1, opp.roundsPlayed) : 0.35;
      const roundAgg = opp.raisesThisRound * 0.14;
      const blindPressure = !opp.hasSeen && opp.blindTurns >= 2 ? 0.08 : 0;
      const potShare = view.pot > 0 ? opp.roundContribution / view.pot : 0;
      let t = 0.38 + roundAgg + clamp(raiseRate * 0.16, 0, 0.22) - clamp(foldRate * 0.12, 0, 0.12) + blindPressure + potShare * 0.1;
      // Tight opponents raising are scarier than loose ones
      if (opp.raisesThisRound > 0 && foldRate > 0.45) t += 0.12;
      threatSum += clamp(t, 0.15, 0.92);
    }

    const avg = threatSum / opponents.length;
    const multiPenalty = Math.max(0, opponents.length - 1) * 0.05;
    const stakePressure = clamp((view.currentStake / Math.max(1, view.bootAmount) - 1) / 10, 0, 0.28);
    const stackRatio = me && me.chips > 0 ? view.legal.callAmount / me.chips : 1;
    return clamp(avg + multiPenalty + stakePressure + clamp(stackRatio * 0.12, 0, 0.15), 0.1, 0.98);
  }

  /**
   * Decides whether a sideshow target AI accepts or declines a sideshow request.
   */
  function decideSideshowResponse(view, rng) {
    const r = randomOf(rng);
    const legal = view.legal;
    if (!legal || !legal.canAcceptSideshow) return false;
    if (!legal.canDeclineSideshow) return true;

    const me = view.players[view.viewerSeat];
    const personality = Config.AI_PERSONALITIES[me && me.personality] || Config.AI_PERSONALITIES.balanced;
    const ev = view.ownHandEval;
    const strength = ev ? ev.strength : 0.4;
    const diff = view.difficulty || "medium";

    if (diff === "easy") {
      return r < (strength >= 0.42 ? 0.72 : 0.38);
    }

    // Medium / Hard: weigh hand strength vs personality & requester's aggression
    const req = view.players[legal.requesterSeat];
    const reqAgg = req ? req.raisesThisRound * 0.09 : 0;
    let acceptProb;
    if (strength >= 0.64) {
      // Very strong hand (Color+): almost always accept to eliminate requester!
      acceptProb = 0.92;
    } else if (strength >= 0.46) {
      acceptProb = 0.66 - reqAgg + (personality.sideshowAggression - 0.35) * 0.4;
    } else if (strength >= 0.30) {
      acceptProb = 0.36 - reqAgg + (personality.sideshowAggression - 0.35) * 0.35;
    } else {
      // Weak hand: accept rarely (maybe to preserve unpredictable image)
      acceptProb = diff === "hard" ? 0.14 : 0.22;
    }

    if (personality.id === "unpredictable") {
      acceptProb += (r - 0.5) * 0.35;
    }

    return r < clamp(acceptProb, 0.05, 0.96);
  }

  /**
   * Main AI turn decision function.
   * Returns { type: "see"|"blind"|"chaal"|"raise"|"pack"|"sideshow"|"show"|"all-in" }
   */
  function decideAction(view, rng) {
    const r = randomOf(rng);
    const r2 = randomOf(rng);
    const legal = view.legal;
    const me = view.players[view.viewerSeat];
    if (!me || !legal) return { type: "pack" };

    if (view.phase === "sideshow-pending") {
      return { type: decideSideshowResponse(view, rng) ? "sideshow-accept" : "sideshow-decline" };
    }

    const diff = view.difficulty || "medium";
    const personality = Config.AI_PERSONALITIES[me.personality] || Config.AI_PERSONALITIES.balanced;
    const stakeRatio = view.currentStake / Math.max(1, view.bootAmount);
    const callToStack = me.chips > 0 ? legal.callAmount / me.chips : 1;

    // Step 1: Decide if a BLIND AI should peek at their cards first
    if (legal.isBlindTurn) {
      if (legal.mustSee) {
        return { type: "see" };
      }

      if (diff === "easy") {
        if (legal.canSee && (me.blindTurns >= 1 || r < 0.48)) {
          return { type: "see" };
        }
      } else {
        // Medium & Hard keep blind longer when stakes are cheap (efficient blind math!)
        const blindComfort =
          (diff === "hard" ? 3 : 2) +
          (personality.seeDelayBias > 0 ? 1 : personality.seeDelayBias < -0.1 ? -1 : 0);
        const expensive = stakeRatio >= 4 || callToStack >= 0.14;
        const shouldSee =
          legal.canSee &&
          (me.blindTurns >= blindComfort ||
            expensive ||
            (view.activeCount === 2 && stakeRatio >= 2 && r < 0.65) ||
            (me.blindTurns >= 1 && r < clamp(0.28 - personality.seeDelayBias * 0.4, 0.1, 0.55)));
        if (shouldSee) {
          return { type: "see" };
        }
      }

      // Playing blind this turn
      if (legal.canShow && view.activeCount === 2 && (stakeRatio >= 4 || me.blindTurns >= 2 || r < 0.25)) {
        return { type: "show" };
      }
      if (
        legal.canRaise &&
        stakeRatio <= 2 &&
        callToStack < 0.12 &&
        r < clamp(0.14 + personality.raiseBias * 0.45, 0.03, 0.42)
      ) {
        return { type: "raise" };
      }
      if (legal.canBlind) {
        return { type: "blind" };
      }
      if (legal.canSee) return { type: "see" };
      return { type: "pack" };
    }

    // Step 2: SEEN player decision — strictly uses only `view.ownHandEval`
    const ev = view.ownHandEval;
    const strength = ev ? ev.strength : 0.2;
    const threat = estimateOpponentThreat(view);
    const potOdds = legal.callAmount / Math.max(1, view.pot + legal.callAmount);

    // --- Easy AI ---
    if (diff === "easy") {
      if (legal.canShow && view.activeCount === 2 && (strength >= 0.42 || r < 0.35)) {
        return { type: "show" };
      }
      if (legal.canSideshow && strength >= 0.36 && strength < 0.65 && r < 0.28) {
        return { type: "sideshow" };
      }
      if (strength >= 0.68) {
        if (legal.canRaise && r < 0.45) return { type: "raise" };
        return { type: legal.canChaal ? "chaal" : "all-in" };
      }
      if (strength >= 0.36) {
        if (legal.canRaise && r < 0.12) return { type: "raise" };
        return { type: legal.canChaal ? "chaal" : "all-in" };
      }
      // Weak hand: continues sometimes, folds mostly when expensive
      if (stakeRatio <= 1 && r < 0.62) {
        return { type: legal.canChaal ? "chaal" : "all-in" };
      }
      if (r < 0.22) {
        return { type: legal.canChaal ? "chaal" : "all-in" };
      }
      return { type: "pack" };
    }

    // --- Medium & Hard AI ---
    const isBluffing =
      strength < 0.34 &&
      callToStack < 0.25 &&
      r < clamp(personality.bluffRate * (diff === "hard" ? 0.95 : 0.72) * (view.activeCount <= 3 ? 1.25 : 0.8), 0.02, 0.45);

    const wildSwing = personality.id === "unpredictable" ? (r2 - 0.5) * 0.18 : 0;
    const effectiveStrength = clamp(strength + wildSwing, 0.01, 1.0);

    // 2-player Show decision
    if (legal.canShow && view.activeCount === 2) {
      const opp = view.players.find((p) => !p.folded && !p.eliminated && p.seat !== view.viewerSeat);
      const oppHasSeen = opp ? opp.hasSeen : true;
      if (effectiveStrength >= 0.82) {
        // Monster hand: sometimes slow-play / raise once more instead of instant show
        if (legal.canRaise && stakeRatio < 8 && r < (diff === "hard" ? 0.52 : 0.3)) {
          return { type: "raise" };
        }
        return { type: "show" };
      }
      if (effectiveStrength >= 0.52 && (stakeRatio >= 4 || callToStack >= 0.22 || r < 0.48)) {
        return { type: "show" };
      }
      if (effectiveStrength >= 0.36 && stakeRatio >= 2 && (oppHasSeen || callToStack >= 0.18) && r < 0.58) {
        return { type: "show" };
      }
      if (isBluffing && r2 < 0.35 && stakeRatio <= 4) {
        return { type: "show" };
      }
    }

    // Sideshow decision (3+ players, mid-strong hands looking to thin field or test aggressive players)
    if (legal.canSideshow) {
      const sideshowWindow = effectiveStrength >= 0.38 && effectiveStrength <= 0.66;
      const pressureAsk = effectiveStrength >= 0.28 && threat > 0.58 && stakeRatio >= 2;
      if ((sideshowWindow || pressureAsk) && r < (diff === "hard" ? 0.42 : 0.30)) {
        return { type: "sideshow" };
      }
    }

    // Strategic fold threshold based on difficulty, personality, pot odds & threat
    const baseThreshold =
      diff === "hard"
        ? 0.18 + threat * 0.32 + potOdds * 0.25 + clamp((stakeRatio - 2) * 0.025, 0, 0.18)
        : 0.16 + threat * 0.26 + potOdds * 0.18 + clamp((stakeRatio - 2) * 0.02, 0, 0.14);
    const foldThreshold = clamp(baseThreshold + personality.foldThresholdMod, 0.08, 0.72);

    // Hard AI occasionally folds even a decent-strong hand under extreme pressure & high threat!
    if (
      diff === "hard" &&
      effectiveStrength >= 0.52 &&
      effectiveStrength < 0.68 &&
      stakeRatio >= 16 &&
      callToStack >= 0.45 &&
      threat >= 0.78 &&
      r < 0.28
    ) {
      return { type: "pack" };
    }

    // Fold weak hands unless bluffing or price is tiny
    if (!isBluffing && effectiveStrength < foldThreshold) {
      if (stakeRatio <= 1 && callToStack <= 0.04 && effectiveStrength >= 0.20 && r < 0.42) {
        return { type: legal.canChaal ? "chaal" : "all-in" };
      }
      if (legal.canShow && view.activeCount === 2 && effectiveStrength >= 0.26 && callToStack <= 0.2) {
        return { type: "show" };
      }
      return { type: "pack" };
    }

    // Bluff raise
    if (isBluffing && legal.canRaise && stakeRatio <= 4 && r2 < 0.55) {
      return { type: "raise" };
    }

    // Value raise with strong hands
    if (legal.canRaise && callToStack < 0.48) {
      let raiseProb = 0;
      if (effectiveStrength >= 0.85) raiseProb = 0.62 + personality.raiseBias * 0.4;
      else if (effectiveStrength >= 0.65) raiseProb = 0.36 + personality.raiseBias * 0.5;
      else if (effectiveStrength >= 0.46) raiseProb = 0.16 + personality.raiseBias * 0.45;
      if (stakeRatio >= 8) raiseProb *= 0.55;
      if (r < clamp(raiseProb, 0.04, 0.82)) {
        return { type: "raise" };
      }
    }

    // Call Chaal (or All-in if short)
    if (legal.canChaal) return { type: "chaal" };
    if (legal.canAllIn) return { type: "all-in" };
    return { type: "pack" };
  }

  /**
   * Computes a helpful Practice Mode recommendation & explanation for a human player.
   */
  function getPracticeHint(view) {
    if (!view || !view.legal) return null;
    const legal = view.legal;
    const stakeRatio = view.currentStake / Math.max(1, view.bootAmount);

    if (view.phase === "sideshow-pending" && legal.canAcceptSideshow) {
      const ev = view.ownHandEval;
      const pct = ev ? Math.round(ev.strength * 100) : 0;
      if (ev && ev.strength >= 0.5) {
        return {
          action: "Accept Sideshow",
          detail: "Your " + ev.label + " (" + pct + "% strength) is competitive—accepting knocks out a rival!"
        };
      }
      return {
        action: legal.canDeclineSideshow ? "Consider Declining" : "Accept (Required)",
        detail: "Your hand (" + (ev ? ev.label : "unknown") + ") is modest. Declining keeps you alive in the pot."
      };
    }

    if (legal.isBlindTurn) {
      if (legal.mustSee) {
        return {
          action: "See Cards",
          detail: "You reached the consecutive blind limit. Tap See Cards to view your hand before betting or packing."
        };
      }
      if (stakeRatio <= 2) {
        return {
          action: "Play Blind (" + legal.callAmount + ")",
          detail: "Blind betting costs half as much as Seen Chaal! Keeping stakes low while blind builds odds cheaply."
        };
      }
      return {
        action: "See Cards",
        detail: "Stakes have climbed (" + stakeRatio + "x boot). Look at your 3 cards before investing more chips."
      };
    }

    const ev = view.ownHandEval;
    if (!ev) return null;
    const tip = Rules.describeHandTip(ev);
    let rec = "Chaal (" + legal.callAmount + ")";

    if (ev.strength >= 0.72 && legal.canRaise) rec = "Raise (" + legal.raiseAmount + ")";
    else if (ev.strength >= 0.5 && legal.canShow && view.activeCount === 2) rec = "Show (" + legal.showCost + ")";
    else if (ev.strength >= 0.36 && ev.strength <= 0.62 && legal.canSideshow) rec = "Sideshow (" + legal.callAmount + ")";
    else if (ev.strength < 0.25 && stakeRatio >= 2) rec = "Pack / Fold";

    return {
      action: rec,
      detail: ev.label + " — " + tip
    };
  }

  return Object.freeze({
    estimateOpponentThreat,
    decideSideshowResponse,
    decideAction,
    getPracticeHint
  });
});
