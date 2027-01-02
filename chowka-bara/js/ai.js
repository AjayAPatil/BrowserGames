/* ============================================================================
   चौका बारा (Chowka Bara) — Computer AI (Easy, Medium, Hard)
   Only inspects the current board state and current rolled value.
   Never accesses future cowrie throws.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const isNode = typeof module === "object" && module.exports;
  const BoardData = isNode ? require("./board-data.js") : root.ChowkaBaraBoardData;
  const Rules = isNode ? require("./rules.js") : root.ChowkaBaraRules;
  const Cowrie = isNode ? require("./cowrie.js") : root.ChowkaBaraCowrie;
  const api = factory(BoardData, Rules, Cowrie);
  if (isNode) {
    module.exports = api;
  }
  root.ChowkaBaraAI = api;
})(typeof window !== "undefined" ? window : globalThis, function (BoardData, Rules, Cowrie) {
  "use strict";

  // Probability that an opponent can land on a specific board square in one throw
  function estimateThreatProbability(state, mySeatId, targetCoordKey, rules) {
    if (!rules.capturesEnabled) return 0;
    const coordParts = targetCoordKey.split(",").map(Number);
    if (BoardData.isSafeCoord(coordParts, rules)) return 0;

    let maxThreat = 0;
    let combinedSafeProb = 1;

    for (let i = 0; i < state.players.length; i++) {
      const opp = state.players[i];
      if (opp.seatId === mySeatId) continue;

      let oppProbSum = 0;
      const seenRolls = new Set();

      for (let t = 0; t < opp.tokens.length; t++) {
        const oppPos = opp.tokens[t];
        if (oppPos < 0 || oppPos >= BoardData.HOME_INDEX) continue;

        const path = BoardData.getPath(opp.seatId);
        for (const rollStr of Object.keys(Cowrie.OUTCOME_PROBABILITIES)) {
          const r = Number(rollStr);
          const nextPos = oppPos + r;
          if (nextPos >= BoardData.HOME_INDEX) continue;
          if (
            rules.requireCaptureForInner &&
            oppPos < BoardData.INNER_RING_START_INDEX &&
            nextPos >= BoardData.INNER_RING_START_INDEX &&
            !opp.hasCaptured
          ) {
            continue;
          }
          if (BoardData.coordKey(path[nextPos]) === targetCoordKey && !seenRolls.has(opp.seatId + ":" + r)) {
            seenRolls.add(opp.seatId + ":" + r);
            oppProbSum += Cowrie.OUTCOME_PROBABILITIES[r];
          }
        }
      }

      if (oppProbSum > 0) {
        maxThreat = Math.max(maxThreat, Math.min(1, oppProbSum));
        combinedSafeProb *= (1 - Math.min(0.95, oppProbSum));
      }
    }

    const totalThreat = 1 - combinedSafeProb;
    return Math.max(maxThreat, totalThreat);
  }

  function scoreMoveMedium(state, player, move) {
    const rules = state.rules;
    let score = 0;

    if (move.reachesHome) score += 120;
    if (move.captures.length > 0) score += 85 + move.captures.length * 25;
    if (move.isEntry) score += 55;
    if (move.isSafeSquare) score += 28;
    // Prefer advancing further tokens along the track
    score += move.toProgress * 2.1;

    // Slight caution if moving off a safe square into an exposed square
    const wasSafe = move.fromProgress >= 0
      ? BoardData.isSafeCoord(BoardData.getCoordForProgress(player.seatId, move.fromProgress), rules)
      : true;
    const threatAfter = move.reachesHome ? 0 : estimateThreatProbability(state, player.seatId, move.toKey, rules);
    if (!move.isSafeSquare && threatAfter > 0.2) {
      score -= threatAfter * (wasSafe ? 32 : 18);
    }

    return score;
  }

  function scoreMoveHard(state, player, move) {
    const rules = state.rules;
    let score = 0;

    const myHomeCount = player.tokens.filter((p) => p === BoardData.HOME_INDEX).length;
    const myBoardCount = player.tokens.filter((p) => p >= 0 && p < BoardData.HOME_INDEX).length;

    // Winning move is always absolute top priority
    if (move.reachesHome && myHomeCount === 3) {
      return 10000;
    }

    // Bringing a token home
    if (move.reachesHome) {
      score += 220 + myHomeCount * 35;
    }

    // Capturing opponent tokens (value scales with how far the victim had progressed!)
    if (move.captures.length > 0) {
      let victimProgressValue = 0;
      for (let i = 0; i < move.captures.length; i++) {
        victimProgressValue += (move.captures[i].progress + 1) * 4.2;
      }
      score += 110 + move.captures.length * 45 + victimProgressValue;
      if (rules.extraThrowOnCapture) score += 45;
      if (rules.requireCaptureForInner && !player.hasCaptured) score += 160;
    }

    // Entering new tokens is valuable early/mid game for mobility and options
    if (move.isEntry) {
      const entryBonus = myBoardCount === 0 ? 150 : (myBoardCount === 1 ? 85 : 52);
      score += entryBonus;
    }

    // Progress & inner-ring entry value
    score += move.toProgress * 3.4;
    if (
      move.fromProgress < BoardData.INNER_RING_START_INDEX &&
      move.toProgress >= BoardData.INNER_RING_START_INDEX
    ) {
      score += 65; // Crossing into inner ring is a major milestone
    }

    // Threat evaluation before and after move
    const fromKey = move.fromProgress >= 0
      ? BoardData.getCoordKeyForProgress(player.seatId, move.fromProgress)
      : null;
    const threatBefore = fromKey ? estimateThreatProbability(state, player.seatId, fromKey, rules) : 0;
    const threatAfter = move.reachesHome ? 0 : estimateThreatProbability(state, player.seatId, move.toKey, rules);

    // Reward escaping danger!
    if (threatBefore > 0 && (move.isSafeSquare || move.reachesHome || threatAfter < threatBefore)) {
      score += (threatBefore - threatAfter) * (40 + move.fromProgress * 2.8);
    }

    // Reward landing on safe squares
    if (move.isSafeSquare && !move.reachesHome) {
      score += 36;
    }

    // Penalize exposing a far-advanced token to opponent capture
    if (!move.isSafeSquare && !move.reachesHome && threatAfter > 0) {
      const exposurePenalty = threatAfter * (35 + move.toProgress * 3.6);
      score -= exposurePenalty;
    }

    // Slightly favor unlocking exact-home finish range (e.g., progress 20..23 -> easy 1..4 throws)
    if (!move.reachesHome && move.toProgress >= 20) {
      const dist = BoardData.HOME_INDEX - move.toProgress;
      if (Cowrie.OUTCOME_PROBABILITIES[dist]) {
        score += Cowrie.OUTCOME_PROBABILITIES[dist] * 40;
      }
    }

    return score;
  }

  function chooseMove(state, seatId, rollValue, difficulty) {
    const legalMoves = Rules.getLegalMoves(state, seatId, rollValue);
    if (legalMoves.length === 0) return null;
    if (legalMoves.length === 1) return legalMoves[0];

    const diff = difficulty || state.aiDifficulty || "medium";
    const player = state.players.find((p) => p.seatId === seatId);

    if (diff === "easy") {
      const idx = Math.floor(Math.random() * legalMoves.length);
      return legalMoves[idx];
    }

    let bestMove = legalMoves[0];
    let bestScore = -Infinity;

    for (let i = 0; i < legalMoves.length; i++) {
      const move = legalMoves[i];
      const base = diff === "hard"
        ? scoreMoveHard(state, player, move)
        : scoreMoveMedium(state, player, move);
      // Small deterministic-free tie breaker so equal moves feel natural
      const jitter = Math.random() * (diff === "hard" ? 0.5 : 4.0);
      const total = base + jitter;
      if (total > bestScore) {
        bestScore = total;
        bestMove = move;
      }
    }

    return bestMove;
  }

  return {
    estimateThreatProbability,
    scoreMoveMedium,
    scoreMoveHard,
    chooseMove
  };
});
