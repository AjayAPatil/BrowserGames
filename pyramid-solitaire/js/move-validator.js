/* ============================================================================
   Pyramid Solitaire — Move Validator
   Pure rule validation for card accessibility, pair sums (= 13), King removal,
   waste-pile eligibility, stock drawing, and stock recycling.
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const Deck = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./deck-manager.js")
    : root.PyramidDeckManager;

  const DEFAULT_RULES = {
    allowWastePair: false, // Standard Pyramid Solitaire: only top waste card may pair with pyramid (or be a King)
    maxRecycles: Infinity  // Infinity = unlimited, 0 = single pass, N = N recycles
  };

  function normalizeRules(rules) {
    const r = rules || {};
    let maxRec = DEFAULT_RULES.maxRecycles;
    if (r.maxRecycles === Infinity || r.maxRecycles === "unlimited" || r.maxRecycles === -1) {
      maxRec = Infinity;
    } else if (typeof r.maxRecycles === "number" && Number.isFinite(r.maxRecycles) && r.maxRecycles >= 0) {
      maxRec = Math.floor(r.maxRecycles);
    }
    return {
      allowWastePair: Boolean(r.allowWastePair),
      maxRecycles: maxRec
    };
  }

  function isPyramidPositionValid(state, row, col) {
    if (!state || !Array.isArray(state.pyramid)) return false;
    if (!Number.isInteger(row) || !Number.isInteger(col)) return false;
    if (row < 0 || row >= state.pyramid.length) return false;
    return col >= 0 && col < state.pyramid[row].length;
  }

  /**
   * A pyramid card is accessible (exposed) iff it is not removed AND either:
   *  - it is on the bottom row (row 6), OR
   *  - both blocking cards directly below it ([row+1][col] and [row+1][col+1]) are removed.
   */
  function isPyramidCardAccessible(state, row, col) {
    if (!isPyramidPositionValid(state, row, col)) return false;
    const slot = state.pyramid[row][col];
    if (!slot || slot.removed) return false;
    if (row === state.pyramid.length - 1) return true;
    const leftChild = state.pyramid[row + 1][col];
    const rightChild = state.pyramid[row + 1][col + 1];
    return Boolean(leftChild && leftChild.removed && rightChild && rightChild.removed);
  }

  function isSameSelection(a, b) {
    if (!a || !b || a.source !== b.source) return false;
    if (a.source === "pyramid") return a.row === b.row && a.col === b.col;
    if (a.source === "waste") return a.wasteIndex === b.wasteIndex;
    return false;
  }

  /**
   * Resolve a card descriptor ({ source: "pyramid", row, col } | { source: "waste", wasteIndex? })
   * into its live card object and legality flag.
   */
  function resolveSelectableCard(state, ref, rules) {
    if (!state || !ref || typeof ref !== "object") {
      return { ok: false, reason: "invalid-ref" };
    }
    const cfg = normalizeRules(rules || state.rules);

    if (ref.source === "pyramid") {
      if (!isPyramidPositionValid(state, ref.row, ref.col)) {
        return { ok: false, reason: "out-of-bounds" };
      }
      const slot = state.pyramid[ref.row][ref.col];
      if (slot.removed) {
        return { ok: false, reason: "already-removed" };
      }
      if (!isPyramidCardAccessible(state, ref.row, ref.col)) {
        return { ok: false, reason: "blocked" };
      }
      return {
        ok: true,
        card: slot.card,
        ref: { source: "pyramid", row: ref.row, col: ref.col }
      };
    }

    if (ref.source === "waste") {
      const waste = Array.isArray(state.waste) ? state.waste : [];
      if (waste.length === 0) return { ok: false, reason: "waste-empty" };
      const topIdx = waste.length - 1;
      const idx = ref.wasteIndex === undefined ? topIdx : ref.wasteIndex;
      if (!Number.isInteger(idx) || idx < 0 || idx >= waste.length) {
        return { ok: false, reason: "invalid-waste-index" };
      }
      // Only top waste card is selectable; second-from-top only when pairing with top under allowWastePair
      if (idx !== topIdx && !(cfg.allowWastePair && idx === topIdx - 1)) {
        return { ok: false, reason: "waste-not-top" };
      }
      return {
        ok: true,
        card: waste[idx],
        ref: { source: "waste", wasteIndex: idx }
      };
    }

    return { ok: false, reason: "unknown-source" };
  }

  function isKing(card) {
    return Boolean(card && Deck.getCardValue(card) === Deck.TARGET_SUM);
  }

  function isValidSum(cardA, cardB) {
    if (!cardA || !cardB) return false;
    return Deck.getCardValue(cardA) + Deck.getCardValue(cardB) === Deck.TARGET_SUM;
  }

  function validateKingRemoval(state, ref, rules) {
    const resolved = resolveSelectableCard(state, ref, rules);
    if (!resolved.ok) return resolved;
    // Even with allowWastePair, only the top waste card can be removed alone as a King
    if (resolved.ref.source === "waste" && resolved.ref.wasteIndex !== state.waste.length - 1) {
      return { ok: false, reason: "waste-not-top" };
    }
    if (!isKing(resolved.card)) {
      return { ok: false, reason: "not-king" };
    }
    return {
      ok: true,
      type: "king",
      cards: [resolved.card],
      refs: [resolved.ref]
    };
  }

  function validatePairRemoval(state, refA, refB, rules) {
    const cfg = normalizeRules(rules || state.rules);
    const resA = resolveSelectableCard(state, refA, cfg);
    if (!resA.ok) return { ok: false, reason: resA.reason, which: "first" };
    const resB = resolveSelectableCard(state, refB, cfg);
    if (!resB.ok) return { ok: false, reason: resB.reason, which: "second" };

    if (isSameSelection(resA.ref, resB.ref)) {
      return { ok: false, reason: "same-card" };
    }

    // Two waste cards check
    if (resA.ref.source === "waste" && resB.ref.source === "waste") {
      if (!cfg.allowWastePair) {
        return { ok: false, reason: "waste-pair-disallowed" };
      }
      const topIdx = state.waste.length - 1;
      const indices = [resA.ref.wasteIndex, resB.ref.wasteIndex].sort((x, y) => x - y);
      if (indices[0] !== topIdx - 1 || indices[1] !== topIdx) {
        return { ok: false, reason: "waste-pair-must-be-top-two" };
      }
    } else {
      // If one card is waste and the other is pyramid, the waste card MUST be the top card
      if (resA.ref.source === "waste" && resA.ref.wasteIndex !== state.waste.length - 1) {
        return { ok: false, reason: "waste-not-top", which: "first" };
      }
      if (resB.ref.source === "waste" && resB.ref.wasteIndex !== state.waste.length - 1) {
        return { ok: false, reason: "waste-not-top", which: "second" };
      }
    }

    if (!isValidSum(resA.card, resB.card)) {
      return { ok: false, reason: "sum-not-13", sum: Deck.getCardValue(resA.card) + Deck.getCardValue(resB.card) };
    }

    return {
      ok: true,
      type: "pair",
      cards: [resA.card, resB.card],
      refs: [resA.ref, resB.ref]
    };
  }

  function canDrawStock(state) {
    return Boolean(state && state.status === "playing" && Array.isArray(state.stock) && state.stock.length > 0);
  }

  function canRecycleStock(state, rules) {
    if (!state || state.status !== "playing") return false;
    if (!Array.isArray(state.stock) || state.stock.length > 0) return false;
    if (!Array.isArray(state.waste) || state.waste.length === 0) return false;
    const cfg = normalizeRules(rules || state.rules);
    const used = Number(state.recyclesUsed) || 0;
    return used < cfg.maxRecycles;
  }

  function getAccessiblePyramidCards(state) {
    const out = [];
    if (!state || !Array.isArray(state.pyramid)) return out;
    for (let r = 0; r < state.pyramid.length; r++) {
      for (let c = 0; c < state.pyramid[r].length; c++) {
        if (isPyramidCardAccessible(state, r, c)) {
          out.push({
            source: "pyramid",
            row: r,
            col: c,
            card: state.pyramid[r][c].card
          });
        }
      }
    }
    return out;
  }

  function getAllImmediateMoves(state, rules) {
    const cfg = normalizeRules(rules || state.rules);
    const moves = [];
    const open = getAccessiblePyramidCards(state);
    const waste = Array.isArray(state.waste) ? state.waste : [];
    const topWaste = waste.length > 0
      ? { source: "waste", wasteIndex: waste.length - 1, card: waste[waste.length - 1] }
      : null;

    // 1. Kings on pyramid
    for (let i = 0; i < open.length; i++) {
      if (isKing(open[i].card)) {
        moves.push({
          type: "king",
          sourceGroup: "pyramid",
          cards: [open[i].card],
          refs: [{ source: "pyramid", row: open[i].row, col: open[i].col }]
        });
      }
    }

    // 2. Pyramid + Pyramid pairs
    for (let i = 0; i < open.length; i++) {
      for (let j = i + 1; j < open.length; j++) {
        if (isValidSum(open[i].card, open[j].card)) {
          moves.push({
            type: "pair",
            sourceGroup: "pyramid-pyramid",
            cards: [open[i].card, open[j].card],
            refs: [
              { source: "pyramid", row: open[i].row, col: open[i].col },
              { source: "pyramid", row: open[j].row, col: open[j].col }
            ]
          });
        }
      }
    }

    // 3. Waste King
    if (topWaste && isKing(topWaste.card)) {
      moves.push({
        type: "king",
        sourceGroup: "waste",
        cards: [topWaste.card],
        refs: [{ source: "waste", wasteIndex: topWaste.wasteIndex }]
      });
    }

    // 4. Pyramid + Top Waste pairs
    if (topWaste) {
      for (let i = 0; i < open.length; i++) {
        if (isValidSum(open[i].card, topWaste.card)) {
          moves.push({
            type: "pair",
            sourceGroup: "pyramid-waste",
            cards: [open[i].card, topWaste.card],
            refs: [
              { source: "pyramid", row: open[i].row, col: open[i].col },
              { source: "waste", wasteIndex: topWaste.wasteIndex }
            ]
          });
        }
      }
    }

    // 5. Top two Waste cards pair (only if enabled by ruleset)
    if (cfg.allowWastePair && waste.length >= 2) {
      const a = waste[waste.length - 1];
      const b = waste[waste.length - 2];
      if (isValidSum(a, b)) {
        moves.push({
          type: "pair",
          sourceGroup: "waste-waste",
          cards: [b, a],
          refs: [
            { source: "waste", wasteIndex: waste.length - 2 },
            { source: "waste", wasteIndex: waste.length - 1 }
          ]
        });
      }
    }

    return moves;
  }

  const api = {
    DEFAULT_RULES: DEFAULT_RULES,
    normalizeRules: normalizeRules,
    isPyramidPositionValid: isPyramidPositionValid,
    isPyramidCardAccessible: isPyramidCardAccessible,
    isSameSelection: isSameSelection,
    resolveSelectableCard: resolveSelectableCard,
    isKing: isKing,
    isValidSum: isValidSum,
    validateKingRemoval: validateKingRemoval,
    validatePairRemoval: validatePairRemoval,
    canDrawStock: canDrawStock,
    canRecycleStock: canRecycleStock,
    getAccessiblePyramidCards: getAccessiblePyramidCards,
    getAllImmediateMoves: getAllImmediateMoves
  };

  root.PyramidMoveValidator = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
