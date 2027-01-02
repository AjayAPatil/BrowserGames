/* ============================================================================
   चौका बारा (Chowka Bara) — Computer AI (Easy, Medium, Hard)
   Supports both 5×5 and 7×7 boards and configurable cowrie probability maps.
   Never peeks at future cowrie throws.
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

  function estimateThreatProbability(state, mySeatId, targetCoordKey, rules) {
    if (!rules.capturesEnabled) return 0;
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    const coordParts = targetCoordKey.split(",").map(Number);
    if (BoardData.isSafeCoord(coordParts, rules, variant)) return 0;

    const probs = Cowrie.getOutcomeProbabilities(rules);
    let maxThreat = 0;
    let combinedSafeProb = 1;

    for (let i = 0; i < state.players.length; i++) {
      const opp = state.players[i];
      if (opp.seatId === mySeatId) continue;

      let oppProbSum = 0;
      const seenRolls = new Set();

      for (let t = 0; t < opp.tokens.length; t++) {
        const oppPos = opp.tokens[t];
        if (oppPos < 0 || oppPos >= boardCfg.homeIndex) continue;

        const path = BoardData.getPath(opp.seatId, variant);
        for (const rollStr of Object.keys(probs)) {
          const r = Number(rollStr);
          const nextPos = oppPos + r;
          if (nextPos >= boardCfg.homeIndex) continue;
          if (
            rules.requireCaptureForInner &&
            oppPos < boardCfg.innerRingStartIndex &&
            nextPos >= boardCfg.innerRingStartIndex &&
            !opp.hasCaptured
          ) {
            continue;
          }
          if (BoardData.coordKey(path[nextPos]) === targetCoordKey && !seenRolls.has(opp.seatId + ":" + r)) {
            seenRolls.add(opp.seatId + ":" + r);
            oppProbSum += probs[r];
          }
        }
      }

      if (oppProbSum > 0) {
        maxThreat = Math.max(maxThreat, Math.min(1, oppProbSum));
        combinedSafeProb *= (1 - Math.min(0.95, oppProbSum));
      }
    }

    return Math.max(maxThreat, 1 - combinedSafeProb);
  }

  function scoreMoveMedium(state, player, move) {
    const rules = state.rules;
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    let score = 0;

    if (move.reachesHome) score += 120;
    if (move.captures.length > 0) score += 85 + move.captures.length * 25;
    if (move.isEntry) score += 55;
    if (move.isSafeSquare) score += 28;
    // Normalize progress weight across 5×5 (24) and 7×7 (47)
    score += (move.toProgress / boardCfg.homeIndex) * 52;

    const wasSafe = move.fromProgress >= 0
      ? BoardData.isSafeCoord(BoardData.getCoordForProgress(player.seatId, move.fromProgress, variant), rules, variant)
      : true;
    const threatAfter = move.reachesHome ? 0 : estimateThreatProbability(state, player.seatId, move.toKey, rules);
    if (!move.isSafeSquare && threatAfter > 0.2) {
      score -= threatAfter * (wasSafe ? 32 : 18);
    }
    return score;
  }

  function scoreMoveHard(state, player, move) {
    const rules = state.rules;
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    const probs = Cowrie.getOutcomeProbabilities(rules);
    let score = 0;

    const myHomeCount = player.tokens.filter((p) => p === boardCfg.homeIndex).length;
    const myBoardCount = player.tokens.filter((p) => p >= 0 && p < boardCfg.homeIndex).length;

    if (move.reachesHome && myHomeCount === 3) {
      return 10000;
    }

    if (move.reachesHome) {
      score += 220 + myHomeCount * 35;
    }

    if (move.captures.length > 0) {
      let victimProgressValue = 0;
      for (let i = 0; i < move.captures.length; i++) {
        victimProgressValue += ((move.captures[i].progress + 1) / boardCfg.homeIndex) * 100;
      }
      score += 110 + move.captures.length * 45 + victimProgressValue;
      if (rules.extraThrowOnCapture) score += 45;
      if (rules.requireCaptureForInner && !player.hasCaptured) score += 160;
    }

    if (move.isEntry) {
      const entryBonus = myBoardCount === 0 ? 150 : (myBoardCount === 1 ? 85 : 52);
      score += entryBonus;
    }

    // Normalized progress across both board sizes
    score += (move.toProgress / boardCfg.homeIndex) * 85;
    if (
      move.fromProgress < boardCfg.innerRingStartIndex &&
      move.toProgress >= boardCfg.innerRingStartIndex
    ) {
      score += 65;
    }

    const fromKey = move.fromProgress >= 0
      ? BoardData.getCoordKeyForProgress(player.seatId, move.fromProgress, variant)
      : null;
    const threatBefore = fromKey ? estimateThreatProbability(state, player.seatId, fromKey, rules) : 0;
    const threatAfter = move.reachesHome ? 0 : estimateThreatProbability(state, player.seatId, move.toKey, rules);

    if (threatBefore > 0 && (move.isSafeSquare || move.reachesHome || threatAfter < threatBefore)) {
      score += (threatBefore - threatAfter) * (40 + (move.fromProgress / boardCfg.homeIndex) * 68);
    }

    if (move.isSafeSquare && !move.reachesHome) {
      score += 36;
    }

    if (!move.isSafeSquare && !move.reachesHome && threatAfter > 0) {
      score -= threatAfter * (35 + (move.toProgress / boardCfg.homeIndex) * 88);
    }

    const dist = boardCfg.homeIndex - move.toProgress;
    if (!move.reachesHome && dist > 0 && probs[dist]) {
      score += probs[dist] * 40;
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
      return legalMoves[Math.floor(Math.random() * legalMoves.length)];
    }

    let bestMove = legalMoves[0];
    let bestScore = -Infinity;

    for (let i = 0; i < legalMoves.length; i++) {
      const move = legalMoves[i];
      const base = diff === "hard"
        ? scoreMoveHard(state, player, move)
        : scoreMoveMedium(state, player, move);
      const total = base + Math.random() * (diff === "hard" ? 0.5 : 4.0);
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
