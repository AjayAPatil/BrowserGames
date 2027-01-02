/* ============================================================================
   Pyramid Solitaire — Hint Engine
   Searches all legal immediate moves and prioritizes moves that unblock the
   most pyramid cards. If no card move exists, recommends drawing or recycling
   the stock pile. Never suggests illegal moves.
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const Validator = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./move-validator.js")
    : root.PyramidMoveValidator;

  const Deck = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./deck-manager.js")
    : root.PyramidDeckManager;

  function countUnblocksIfRemoved(state, refs) {
    const removedSet = new Set();
    for (let i = 0; i < refs.length; i++) {
      if (refs[i].source === "pyramid") {
        removedSet.add(refs[i].row + "," + refs[i].col);
      }
    }
    let unblocked = 0;
    for (let r = 0; r < state.pyramid.length - 1; r++) {
      for (let c = 0; c < state.pyramid[r].length; c++) {
        const slot = state.pyramid[r][c];
        if (slot.removed || removedSet.has(r + "," + c)) continue;
        const left = state.pyramid[r + 1][c];
        const right = state.pyramid[r + 1][c + 1];
        const leftGoneNow = left.removed;
        const rightGoneNow = right.removed;
        const leftGoneAfter = leftGoneNow || removedSet.has((r + 1) + "," + c);
        const rightGoneAfter = rightGoneNow || removedSet.has((r + 1) + "," + (c + 1));
        if (!(leftGoneNow && rightGoneNow) && leftGoneAfter && rightGoneAfter) {
          unblocked++;
        }
      }
    }
    return unblocked;
  }

  function scoreHintCandidate(state, move) {
    let score = 0;
    if (move.sourceGroup === "pyramid-pyramid") score += 60;
    else if (move.sourceGroup === "pyramid" && move.type === "king") score += 55;
    else if (move.sourceGroup === "pyramid-waste") score += 45;
    else if (move.sourceGroup === "waste" && move.type === "king") score += 35;
    else if (move.sourceGroup === "waste-waste") score += 20;

    // Higher pyramid rows open up the board faster
    let minRow = 7;
    for (let i = 0; i < move.refs.length; i++) {
      if (move.refs[i].source === "pyramid" && move.refs[i].row < minRow) {
        minRow = move.refs[i].row;
      }
    }
    if (minRow < 7) score += (7 - minRow) * 6;

    score += countUnblocksIfRemoved(state, move.refs) * 18;
    return score;
  }

  function labelCard(card) {
    return (Deck.RANK_LABELS[card.rank] || card.rank) + (Deck.SUIT_META[card.suit] ? Deck.SUIT_META[card.suit].symbol : "");
  }

  /**
   * Returns a hint object:
   *  - { type: "king", refs, cards, message }
   *  - { type: "pair", refs, cards, message }
   *  - { type: "draw", refs: [], cards: [], message }
   *  - { type: "recycle", refs: [], cards: [], message }
   *  - { type: "none", refs: [], cards: [], message }
   */
  function findHint(state, rules) {
    if (!state || state.status !== "playing") {
      return { type: "none", refs: [], cards: [], message: "Game is not active." };
    }
    const cfg = Validator.normalizeRules(rules || state.rules);
    const moves = Validator.getAllImmediateMoves(state, cfg);

    if (moves.length > 0) {
      let best = moves[0];
      let bestScore = scoreHintCandidate(state, best);
      for (let i = 1; i < moves.length; i++) {
        const s = scoreHintCandidate(state, moves[i]);
        if (s > bestScore) {
          bestScore = s;
          best = moves[i];
        }
      }
      if (best.type === "king") {
        return {
          type: "king",
          sourceGroup: best.sourceGroup,
          refs: best.refs,
          cards: best.cards,
          message: "Remove King " + labelCard(best.cards[0]) + " (value 13)."
        };
      }
      return {
        type: "pair",
        sourceGroup: best.sourceGroup,
        refs: best.refs,
        cards: best.cards,
        message: "Pair " + labelCard(best.cards[0]) + " + " + labelCard(best.cards[1]) + " = 13."
      };
    }

    if (Validator.canDrawStock(state)) {
      return {
        type: "draw",
        refs: [],
        cards: [],
        message: "Draw a card from the stock pile."
      };
    }

    if (Validator.canRecycleStock(state, cfg)) {
      return {
        type: "recycle",
        refs: [],
        cards: [],
        message: "Recycle the waste pile to keep searching for pairs."
      };
    }

    return {
      type: "none",
      refs: [],
      cards: [],
      message: "No more legal moves remain."
    };
  }

  const api = {
    findHint: findHint
  };

  root.PyramidHintEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
