/* ============================================================================
   Pallanguzhi (पल्लांगुळी) — Optional Local Computer Opponent (Practice/Solo)
   Uses deterministic simulation via PallanguzhiLogic; zero randomness needed
   on Normal, slight variety on Easy.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    const Logic = require("./game-logic.js");
    module.exports = factory(Logic);
  } else {
    root.PallanguzhiAI = factory(root.PallanguzhiLogic);
  }
})(typeof window !== "undefined" ? window : globalThis, function (Logic) {
  "use strict";

  function evaluateStateFor(state, playerId) {
    const opp = playerId === 0 ? 1 : 0;
    const scoreDiff = (state.scores[playerId] || 0) - (state.scores[opp] || 0);
    const myBoard = Logic.getPlayerPitIndices(state, playerId).reduce((acc, idx) => acc + (state.board[idx] || 0), 0);
    const oppBoard = Logic.getPlayerPitIndices(state, opp).reduce((acc, idx) => acc + (state.board[idx] || 0), 0);
    let val = scoreDiff * 3.0 + (myBoard - oppBoard) * 0.25;
    if (state.isGameOver) {
      if (state.winner === playerId) val += 1000;
      else if (state.winner === opp) val -= 1000;
    }
    return val;
  }

  function chooseMove(state, playerId, difficulty) {
    const moves = Logic.getValidMoves(state, playerId);
    if (!moves.length) return null;
    if (moves.length === 1) return moves[0];

    const diff = difficulty === "easy" ? "easy" : "normal";
    const scored = moves.map((pitIndex) => {
      const sim = Logic.executeTurn(state, playerId, pitIndex);
      if (!sim.ok) return { pitIndex, score: -9999 };
      let val = evaluateStateFor(sim.state, playerId);

      // 1-ply opponent reply lookahead on Normal difficulty
      if (diff === "normal" && !sim.state.isGameOver) {
        const oppId = sim.state.activePlayer;
        const oppMoves = Logic.getValidMoves(sim.state, oppId);
        if (oppMoves.length > 0) {
          let worstForUs = Infinity;
          for (let i = 0; i < oppMoves.length; i++) {
            const reply = Logic.executeTurn(sim.state, oppId, oppMoves[i]);
            if (!reply.ok) continue;
            const replyVal = evaluateStateFor(reply.state, playerId);
            if (replyVal < worstForUs) worstForUs = replyVal;
          }
          if (worstForUs < Infinity) {
            val = val * 0.4 + worstForUs * 0.6;
          }
        }
      }
      return { pitIndex, score: val };
    });

    scored.sort((a, b) => b.score - a.score);
    if (diff === "easy") {
      // Pick among top 2–3 moves gracefully
      const pool = scored.slice(0, Math.min(3, scored.length));
      const idx = Math.floor((state.turnNumber * 7 + moves.length) % pool.length);
      return pool[idx].pitIndex;
    }
    return scored[0].pitIndex;
  }

  return { chooseMove };
});
