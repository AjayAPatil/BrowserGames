/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — Computer (AI) Player Module
   Allows solo play against 1–5 Computer opponents (or any Human/CPU mix).
   100% client-side, evaluates moves using the exact GaayichaKhelLogic engine.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const Logic =
    typeof module === "object" && module.exports
      ? require("./game-logic.js")
      : root.GaayichaKhelLogic;
  const api = factory(Logic);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.GaayichaKhelAI = api;
})(typeof window !== "undefined" ? window : globalThis, function (Logic) {
  "use strict";

  function scoreOutcome(preState, playerId, result) {
    if (!result || !result.ok) return -99999;
    const post = result.state;
    const ev = result.events;

    const myGain = (post.scores[playerId] || 0) - (preState.scores[playerId] || 0);
    let oppGain = 0;
    for (let p = 0; p < post.playerCount; p++) {
      if (p !== playerId) {
        oppGain += (post.scores[p] || 0) - (preState.scores[p] || 0);
      }
    }

    let score = myGain * 3.0 - oppGain * 1.4;

    // Bonus for eliminating opponents!
    const elimMe = ev.newlyEliminated.includes(playerId);
    const elimOpps = ev.newlyEliminated.filter((id) => id !== playerId).length;
    score += elimOpps * 14;

    // Winning sweep check
    if (ev.sweep && ev.sweep.survivorId === playerId) {
      const winner = Logic.getWinner(post);
      const amWinner = winner.winners.some((w) => w.playerId === playerId);
      score += amWinner ? 100 : -15;
    } else if (elimMe) {
      score -= 18;
    }

    // Slight preference for keeping seeds in own boxes when tied
    const mySeedsAfter = Logic.getPlayerBoardPieces(post, playerId);
    score += mySeedsAfter * 0.08;

    // Mild preference for triggering a clear capture or avoiding infinite cycles
    if (ev.emptyBoxCheck && ev.emptyBoxCheck.captured) score += 1.2;
    if (ev.cycleDetected) score -= 2.5;

    return score;
  }

  /**
   * Picks a valid box index (0..4) for a Computer player.
   * difficulty: "easy" (casual mix of valid moves) or "smart" (greedy lookahead).
   */
  function chooseMove(state, playerId, difficulty, rng) {
    const validBoxes = Logic.getValidBoxesForPlayer(state, playerId);
    if (validBoxes.length === 0) return null;
    if (validBoxes.length === 1) return validBoxes[0];

    const rand = typeof rng === "function" ? rng : Math.random;
    const diff = difficulty === "easy" ? "easy" : "smart";

    if (diff === "easy" && rand() < 0.55) {
      return validBoxes[Math.floor(rand() * validBoxes.length)];
    }

    let bestScore = -Infinity;
    let bestBoxes = [];

    for (const boxIndex of validBoxes) {
      const res = Logic.executeTurn(state, playerId, boxIndex);
      const val = scoreOutcome(state, playerId, res) + rand() * 0.05;
      if (val > bestScore) {
        bestScore = val;
        bestBoxes = [boxIndex];
      } else if (Math.abs(val - bestScore) < 0.001) {
        bestBoxes.push(boxIndex);
      }
    }

    if (bestBoxes.length === 0) return validBoxes[0];
    return bestBoxes[Math.floor(rand() * bestBoxes.length)];
  }

  return {
    chooseMove
  };
});
