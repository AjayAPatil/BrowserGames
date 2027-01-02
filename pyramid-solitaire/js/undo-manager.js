/* ============================================================================
   Pyramid Solitaire — Undo Manager
   Maintains a complete immutable history stack so consecutive undos restore
   pyramid cards, removed cards, stock, waste, selection, recycles, score,
   and move counts without duplicating or corrupting cards.
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const Deck = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./deck-manager.js")
    : root.PyramidDeckManager;

  function cloneRef(ref) {
    if (!ref) return null;
    if (ref.source === "pyramid") {
      return { source: "pyramid", row: ref.row, col: ref.col };
    }
    if (ref.source === "waste") {
      return { source: "waste", wasteIndex: ref.wasteIndex };
    }
    return null;
  }

  function snapshotState(state) {
    return {
      pyramid: state.pyramid.map((row) =>
        row.map((slot) => ({
          row: slot.row,
          col: slot.col,
          card: Deck.cloneCard(slot.card),
          removed: Boolean(slot.removed)
        }))
      ),
      stock: state.stock.map(Deck.cloneCard),
      waste: state.waste.map(Deck.cloneCard),
      removed: state.removed.map(Deck.cloneCard),
      selected: cloneRef(state.selected),
      score: Number(state.score) || 0,
      moves: Number(state.moves) || 0,
      recyclesUsed: Number(state.recyclesUsed) || 0,
      cardsRemovedCount: Number(state.cardsRemovedCount) || 0,
      pyramidRemovedCount: Number(state.pyramidRemovedCount) || 0,
      status: state.status || "playing"
    };
  }

  function createUndoManager(maxDepth) {
    const stack = [];
    const limit = typeof maxDepth === "number" && maxDepth > 0 ? Math.floor(maxDepth) : Infinity;

    return {
      push: function push(state) {
        const snap = snapshotState(state);
        stack.push(snap);
        if (stack.length > limit) {
          stack.shift();
        }
        return stack.length;
      },
      pop: function pop() {
        if (stack.length === 0) return null;
        return stack.pop();
      },
      peek: function peek() {
        if (stack.length === 0) return null;
        return snapshotState(stack[stack.length - 1]);
      },
      clear: function clear() {
        stack.length = 0;
      },
      size: function size() {
        return stack.length;
      },
      canUndo: function canUndo() {
        return stack.length > 0;
      }
    };
  }

  const api = {
    cloneRef: cloneRef,
    snapshotState: snapshotState,
    createUndoManager: createUndoManager
  };

  root.PyramidUndoManager = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
