/* ============================================================================
   Pyramid Solitaire — Core Game Engine
   Single source of truth for game state, pyramid dealing, card selection,
   pair & King removal, stock draw & recycling, undo, hints, smart move
   detection, win/stuck detection, and mode rules (level / endless / relaxed).
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const isNode = typeof module !== "undefined" && module.exports && typeof require === "function";
  const Deck = isNode ? require("./deck-manager.js") : root.PyramidDeckManager;
  const Validator = isNode ? require("./move-validator.js") : root.PyramidMoveValidator;
  const Scoring = isNode ? require("./scoring-engine.js") : root.PyramidScoringEngine;
  const Undo = isNode ? require("./undo-manager.js") : root.PyramidUndoManager;
  const Hints = isNode ? require("./hint-engine.js") : root.PyramidHintEngine;

  function createEngine(initialOptions) {
    const opts = initialOptions || {};
    let mode = opts.mode || "level"; // "level" | "endless" | "relaxed"
    let levelId = opts.levelId || null;
    let seed = opts.seed || null;
    let targetTimeSec = Number(opts.targetTimeSec) || 180;
    let hintLimit = opts.hintLimit === undefined ? Infinity : opts.hintLimit;
    let undoLimit = opts.undoLimit === undefined ? Infinity : opts.undoLimit;
    let rules = Validator.normalizeRules(opts.rules);
    let undoManager = Undo.createUndoManager(undoLimit === Infinity ? 1000 : undoLimit);
    let initialDeckSnapshot = null;
    let state = null;

    function buildFreshState(deck, meta) {
      const m = meta || {};
      const dealt = Deck.dealPyramid(deck);
      initialDeckSnapshot = deck.map(Deck.cloneCard);
      mode = m.mode || mode || "level";
      levelId = m.levelId !== undefined ? m.levelId : levelId;
      seed = m.seed !== undefined ? m.seed : seed;
      targetTimeSec = Number(m.targetTimeSec) || targetTimeSec || 180;
      hintLimit = m.hintLimit !== undefined ? m.hintLimit : Infinity;
      undoLimit = m.undoLimit !== undefined ? m.undoLimit : Infinity;
      rules = Validator.normalizeRules(m.rules || rules);
      undoManager = Undo.createUndoManager(mode === "relaxed" ? Infinity : (undoLimit === Infinity ? 1000 : undoLimit));

      state = {
        mode: mode,
        levelId: levelId,
        seed: seed,
        rules: rules,
        targetTimeSec: targetTimeSec,
        hintLimit: hintLimit,
        undoLimit: undoLimit,
        pyramid: dealt.pyramid,
        stock: dealt.stock,
        waste: dealt.waste,
        removed: [],
        selected: null,
        score: 0,
        moves: 0,
        recyclesUsed: 0,
        hintsUsed: 0,
        undosUsed: 0,
        cardsRemovedCount: 0,
        pyramidRemovedCount: 0,
        elapsedSec: 0,
        lastBonus: null,
        stars: 0,
        status: "playing" // "playing" | "won" | "stuck"
      };
      return state;
    }

    function startNewGame(config) {
      const c = config || {};
      const nextMode = c.mode || mode || "relaxed";
      const nextRules = Validator.normalizeRules(
        c.rules || (nextMode === "relaxed" ? { maxRecycles: Infinity, allowWastePair: true } : { maxRecycles: 2, allowWastePair: false })
      );
      const nextSeed = c.seed !== undefined ? c.seed : Math.floor(Math.random() * 2147483647) + 1;
      const deck = c.deck
        ? c.deck.map(Deck.cloneCard)
        : Deck.shuffleDeck(Deck.createDeck(false), Deck.createSeededRng(nextSeed));

      return buildFreshState(deck, {
        mode: nextMode,
        levelId: c.levelId !== undefined ? c.levelId : null,
        seed: nextSeed,
        targetTimeSec: c.targetTimeSec || 180,
        hintLimit: nextMode === "relaxed" ? Infinity : (c.hintLimit !== undefined ? c.hintLimit : Infinity),
        undoLimit: nextMode === "relaxed" ? Infinity : (c.undoLimit !== undefined ? c.undoLimit : Infinity),
        rules: nextRules
      });
    }

    function restartDeal() {
      if (!initialDeckSnapshot) {
        return startNewGame({ mode: mode, levelId: levelId, seed: seed, rules: rules, targetTimeSec: targetTimeSec });
      }
      return buildFreshState(initialDeckSnapshot.map(Deck.cloneCard), {
        mode: mode,
        levelId: levelId,
        seed: seed,
        targetTimeSec: targetTimeSec,
        hintLimit: hintLimit,
        undoLimit: undoLimit,
        rules: rules
      });
    }

    function loadState(rawState) {
      if (!rawState || !Array.isArray(rawState.pyramid)) {
        throw new Error("Invalid Pyramid Solitaire state");
      }
      mode = rawState.mode || "relaxed";
      levelId = rawState.levelId !== undefined ? rawState.levelId : null;
      seed = rawState.seed !== undefined ? rawState.seed : null;
      targetTimeSec = Number(rawState.targetTimeSec) || 180;
      hintLimit = rawState.hintLimit === undefined ? Infinity : rawState.hintLimit;
      undoLimit = rawState.undoLimit === undefined ? Infinity : rawState.undoLimit;
      rules = Validator.normalizeRules(rawState.rules);
      undoManager = Undo.createUndoManager(mode === "relaxed" ? Infinity : (undoLimit === Infinity ? 1000 : undoLimit));

      state = {
        mode: mode,
        levelId: levelId,
        seed: seed,
        rules: rules,
        targetTimeSec: targetTimeSec,
        hintLimit: hintLimit,
        undoLimit: undoLimit,
        pyramid: rawState.pyramid.map((row) =>
          row.map((slot) => ({
            row: slot.row,
            col: slot.col,
            card: Deck.cloneCard(slot.card),
            removed: Boolean(slot.removed)
          }))
        ),
        stock: (rawState.stock || []).map(Deck.cloneCard),
        waste: (rawState.waste || []).map(Deck.cloneCard),
        removed: (rawState.removed || []).map(Deck.cloneCard),
        selected: Undo.cloneRef(rawState.selected),
        score: Number(rawState.score) || 0,
        moves: Number(rawState.moves) || 0,
        recyclesUsed: Number(rawState.recyclesUsed) || 0,
        hintsUsed: Number(rawState.hintsUsed) || 0,
        undosUsed: Number(rawState.undosUsed) || 0,
        cardsRemovedCount: Number(rawState.cardsRemovedCount) || 0,
        pyramidRemovedCount: Number(rawState.pyramidRemovedCount) || 0,
        elapsedSec: Number(rawState.elapsedSec) || 0,
        lastBonus: rawState.lastBonus || null,
        stars: Number(rawState.stars) || 0,
        status: rawState.status || "playing"
      };
      // Build initialDeckSnapshot fallback so restart still works cleanly after reload
      if (!initialDeckSnapshot) {
        const collected = [];
        for (let r = 0; r < state.pyramid.length; r++) {
          for (let c = 0; c < state.pyramid[r].length; c++) {
            collected.push(Deck.cloneCard(state.pyramid[r][c].card));
          }
        }
        for (let i = 0; i < state.stock.length; i++) collected.push(Deck.cloneCard(state.stock[i]));
        for (let i = 0; i < state.waste.length; i++) collected.push(Deck.cloneCard(state.waste[i]));
        for (let i = 0; i < state.removed.length; i++) {
          if (!collected.some((x) => x.id === state.removed[i].id)) {
            collected.push(Deck.cloneCard(state.removed[i]));
          }
        }
        if (collected.length === 52) initialDeckSnapshot = collected;
      }
      refreshStatus();
      return state;
    }

    function getState() {
      return state;
    }

    function cloneState() {
      if (!state) return null;
      return Object.assign(Undo.snapshotState(state), {
        mode: state.mode,
        levelId: state.levelId,
        seed: state.seed,
        rules: Object.assign({}, state.rules),
        targetTimeSec: state.targetTimeSec,
        hintLimit: state.hintLimit,
        undoLimit: state.undoLimit,
        hintsUsed: state.hintsUsed,
        undosUsed: state.undosUsed,
        elapsedSec: state.elapsedSec,
        lastBonus: state.lastBonus ? Object.assign({}, state.lastBonus) : null,
        stars: state.stars
      });
    }

    function countStockPotentialMatches(pile, openPyramid, cfg) {
      if (!Array.isArray(pile) || pile.length === 0) return 0;
      const openValues = new Set(openPyramid.map((p) => Deck.getCardValue(p.card)));
      let matches = 0;
      for (let i = 0; i < pile.length; i++) {
        const val = Deck.getCardValue(pile[i]);
        if (val === Deck.TARGET_SUM) {
          matches++;
        } else if (openValues.has(Deck.TARGET_SUM - val)) {
          matches++;
        } else if (cfg.allowWastePair && i > 0 && val + Deck.getCardValue(pile[i - 1]) === Deck.TARGET_SUM) {
          matches++;
        }
      }
      return matches;
    }

    function analyzeMoves() {
      const open = Validator.getAccessiblePyramidCards(state);
      const immediate = Validator.getAllImmediateMoves(state, rules);
      const kings = immediate.filter((m) => m.type === "king");
      const pyramidPairs = immediate.filter((m) => m.sourceGroup === "pyramid-pyramid");
      const wastePyramidPairs = immediate.filter((m) => m.sourceGroup === "pyramid-waste");
      const wasteWastePairs = immediate.filter((m) => m.sourceGroup === "waste-waste");

      const canDraw = Validator.canDrawStock(state);
      const canRecycle = Validator.canRecycleStock(state, rules);

      const futureStockMatches = canDraw ? countStockPotentialMatches(state.stock, open, rules) : 0;
      const recycleSequence = canRecycle ? state.waste.slice().reverse() : [];
      const recyclableMatches = canRecycle ? countStockPotentialMatches(recycleSequence, open, rules) : 0;

      const isWon = state.pyramidRemovedCount >= Deck.PYRAMID_CARD_COUNT;
      const hasAnyMove = immediate.length > 0 || canDraw || (canRecycle && recyclableMatches > 0);
      const isStuck = !isWon && !hasAnyMove;

      return {
        accessiblePyramidCards: open,
        immediateMoves: immediate,
        immediateCount: immediate.length,
        kings: kings,
        pyramidPairs: pyramidPairs,
        wastePyramidPairs: wastePyramidPairs,
        wasteWastePairs: wasteWastePairs,
        canDraw: canDraw,
        canRecycle: canRecycle,
        futureStockMatches: futureStockMatches,
        recyclableMatches: recyclableMatches,
        recyclesRemaining: rules.maxRecycles === Infinity ? Infinity : Math.max(0, rules.maxRecycles - state.recyclesUsed),
        hasAnyMove: hasAnyMove,
        isWon: isWon,
        isStuck: isStuck
      };
    }

    function refreshStatus() {
      if (!state) return;
      // Check actual pyramid remaining count
      let pyramidRemoved = 0;
      for (let r = 0; r < state.pyramid.length; r++) {
        for (let c = 0; c < state.pyramid[r].length; c++) {
          if (state.pyramid[r][c].removed) pyramidRemoved++;
        }
      }
      state.pyramidRemovedCount = pyramidRemoved;

      if (pyramidRemoved >= Deck.PYRAMID_CARD_COUNT) {
        if (state.status !== "won") {
          state.status = "won";
          state.selected = null;
          const bonus = Scoring.calculateVictoryBonus({
            mode: state.mode,
            hintsUsed: state.hintsUsed,
            undosUsed: state.undosUsed,
            elapsedSec: state.elapsedSec,
            targetTimeSec: state.targetTimeSec
          });
          state.lastBonus = bonus;
          state.score += bonus.totalBonus;
          state.stars = Scoring.calculateStars({
            elapsedSec: state.elapsedSec,
            targetTimeSec: state.targetTimeSec,
            hintsUsed: state.hintsUsed,
            undosUsed: state.undosUsed
          });
        }
        return;
      }

      // If game was playing (or previously stuck and undone), re-evaluate stuckness accurately
      state.status = "playing";
      const analysis = analyzeMoves();
      if (analysis.isStuck && state.mode !== "relaxed") {
        state.status = "stuck";
      } else if (analysis.isStuck && state.mode === "relaxed") {
        // Never mark Relaxed Mode as a hard failure; UI can offer a gentle shuffle/restart hint
        state.status = "playing";
      }
    }

    function applyRemoval(refs) {
      // Remove waste indices from highest to lowest so array splices never shift lower indices
      const wasteRefs = refs
        .filter((r) => r.source === "waste")
        .sort((a, b) => b.wasteIndex - a.wasteIndex);
      const pyramidRefs = refs.filter((r) => r.source === "pyramid");

      const removedCards = [];

      for (let i = 0; i < pyramidRefs.length; i++) {
        const ref = pyramidRefs[i];
        const slot = state.pyramid[ref.row][ref.col];
        slot.removed = true;
        removedCards.push(Deck.cloneCard(slot.card));
        state.removed.push(Deck.cloneCard(slot.card));
      }

      for (let i = 0; i < wasteRefs.length; i++) {
        const ref = wasteRefs[i];
        const spliced = state.waste.splice(ref.wasteIndex, 1);
        if (spliced[0]) {
          removedCards.push(Deck.cloneCard(spliced[0]));
          state.removed.push(Deck.cloneCard(spliced[0]));
        }
      }

      state.cardsRemovedCount += removedCards.length;
      return removedCards;
    }

    function removeKing(ref) {
      if (!state || state.status !== "playing") {
        return { ok: false, reason: "not-playing" };
      }
      const check = Validator.validateKingRemoval(state, ref, rules);
      if (!check.ok) return check;

      undoManager.push(state);
      const removedCards = applyRemoval(check.refs);
      const points = Scoring.scoreMove("king", state.mode);
      state.score += points;
      state.moves += 1;
      state.selected = null;
      refreshStatus();

      return {
        ok: true,
        type: "king",
        refs: check.refs,
        cards: removedCards,
        points: points,
        status: state.status,
        won: state.status === "won",
        stuck: state.status === "stuck"
      };
    }

    function removePair(refA, refB) {
      if (!state || state.status !== "playing") {
        return { ok: false, reason: "not-playing" };
      }
      const check = Validator.validatePairRemoval(state, refA, refB, rules);
      if (!check.ok) return check;

      undoManager.push(state);
      const removedCards = applyRemoval(check.refs);
      const points = Scoring.scoreMove("pair", state.mode);
      state.score += points;
      state.moves += 1;
      state.selected = null;
      refreshStatus();

      return {
        ok: true,
        type: "pair",
        refs: check.refs,
        cards: removedCards,
        points: points,
        status: state.status,
        won: state.status === "won",
        stuck: state.status === "stuck"
      };
    }

    /**
     * Unified click/tap selection handler matching natural Pyramid Solitaire UX.
     */
    function selectCard(ref, options) {
      if (!state || state.status !== "playing") {
        return { ok: false, action: "ignored", reason: "not-playing" };
      }
      const opts = options || {};
      const autoRemoveKing = opts.autoRemoveKing !== false;

      const resolved = Validator.resolveSelectableCard(state, ref, rules);
      if (!resolved.ok) {
        return { ok: false, action: "blocked", reason: resolved.reason, ref: ref };
      }

      // If this exact card is already selected -> deselect
      if (Validator.isSameSelection(state.selected, resolved.ref)) {
        state.selected = null;
        return { ok: true, action: "deselect", ref: resolved.ref, card: resolved.card };
      }

      // Auto-remove King on single tap (only when top waste or pyramid card)
      const isTopWasteOrPyramid =
        resolved.ref.source === "pyramid" ||
        resolved.ref.wasteIndex === state.waste.length - 1;
      if (autoRemoveKing && isTopWasteOrPyramid && Validator.isKing(resolved.card)) {
        const res = removeKing(resolved.ref);
        return Object.assign({ action: "king-removed" }, res);
      }

      // If no card is currently selected -> select this card
      if (!state.selected) {
        state.selected = resolved.ref;
        return { ok: true, action: "select", ref: resolved.ref, card: resolved.card };
      }

      // Attempt pairing with the previously selected card
      const pairRes = removePair(state.selected, resolved.ref);
      if (pairRes.ok) {
        return Object.assign({ action: "pair-removed" }, pairRes);
      }

      // Pair failed (sum != 13 or illegal combo): report invalid and allow easy re-selection
      const prevSel = state.selected;
      state.selected = null;
      return {
        ok: false,
        action: "invalid-pair",
        reason: pairRes.reason,
        sum: pairRes.sum,
        firstRef: prevSel,
        secondRef: resolved.ref
      };
    }

    function clearSelection() {
      if (!state) return;
      state.selected = null;
    }

    function drawFromStock() {
      if (!state || state.status !== "playing") {
        return { ok: false, action: "ignored", reason: "not-playing" };
      }

      if (Validator.canDrawStock(state)) {
        undoManager.push(state);
        const card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
        state.moves += 1;
        state.selected = null;
        refreshStatus();
        return {
          ok: true,
          action: "draw",
          card: card,
          stockRemaining: state.stock.length,
          status: state.status
        };
      }

      if (Validator.canRecycleStock(state, rules)) {
        undoManager.push(state);
        // Preserve original draw order: reverse waste back into stock face-down
        const recycled = [];
        while (state.waste.length > 0) {
          const c = state.waste.pop();
          c.faceUp = false;
          recycled.push(c);
        }
        state.stock = recycled;
        state.recyclesUsed += 1;
        state.moves += 1;
        state.selected = null;
        refreshStatus();
        return {
          ok: true,
          action: "recycle",
          recyclesUsed: state.recyclesUsed,
          recyclesRemaining: rules.maxRecycles === Infinity ? Infinity : Math.max(0, rules.maxRecycles - state.recyclesUsed),
          stockRemaining: state.stock.length,
          status: state.status
        };
      }

      refreshStatus();
      return {
        ok: false,
        action: "stock-exhausted",
        reason: state.waste.length === 0 ? "empty" : "no-recycles-left",
        status: state.status
      };
    }

    function undo() {
      if (!state) return { ok: false, reason: "no-state" };
      if (!undoManager.canUndo()) return { ok: false, reason: "nothing-to-undo" };
      if (state.mode !== "relaxed" && state.undoLimit !== Infinity && state.undosUsed >= state.undoLimit) {
        return { ok: false, reason: "undo-limit-reached" };
      }
      const prev = undoManager.pop();
      if (!prev) return { ok: false, reason: "nothing-to-undo" };

      state.pyramid = prev.pyramid;
      state.stock = prev.stock;
      state.waste = prev.waste;
      state.removed = prev.removed;
      state.selected = prev.selected;
      state.score = prev.score;
      state.moves = prev.moves;
      state.recyclesUsed = prev.recyclesUsed;
      state.cardsRemovedCount = prev.cardsRemovedCount;
      state.pyramidRemovedCount = prev.pyramidRemovedCount;
      state.lastBonus = null;
      state.stars = 0;
      state.status = "playing";
      state.undosUsed += 1;
      refreshStatus();

      return {
        ok: true,
        undoRemaining: undoManager.size(),
        status: state.status
      };
    }

    function getHint(consume) {
      if (!state || state.status !== "playing") {
        return { ok: false, type: "none", refs: [], cards: [], message: "Game is not active." };
      }
      const shouldConsume = consume !== false;
      if (shouldConsume && state.mode !== "relaxed" && state.hintLimit !== Infinity && state.hintsUsed >= state.hintLimit) {
        return { ok: false, type: "limit", refs: [], cards: [], message: "No hints remaining for this level." };
      }

      const hint = Hints.findHint(state, rules);
      if (shouldConsume && hint.type !== "none") {
        state.hintsUsed += 1;
        const penalty = Scoring.getHintPenalty(state.mode);
        if (penalty > 0) {
          state.score = Math.max(0, state.score - penalty);
        }
        hint.penalty = penalty;
      }
      hint.ok = hint.type !== "none";
      hint.hintsRemaining = (state.mode === "relaxed" || state.hintLimit === Infinity)
        ? Infinity
        : Math.max(0, state.hintLimit - state.hintsUsed);
      return hint;
    }

    function setRules(nextRules) {
      rules = Validator.normalizeRules(Object.assign({}, rules, nextRules));
      if (state) {
        state.rules = Object.assign({}, rules);
        refreshStatus();
      }
      return rules;
    }

    function setElapsedSec(secs) {
      if (!state) return;
      state.elapsedSec = Math.max(0, Math.floor(Number(secs) || 0));
    }

    function canUndo() {
      if (!state || !undoManager.canUndo()) return false;
      if (state.mode !== "relaxed" && state.undoLimit !== Infinity && state.undosUsed >= state.undoLimit) {
        return false;
      }
      return true;
    }

    function getUndoCount() {
      return undoManager.size();
    }

    function verifyIntegrity() {
      return Deck.verifyGameStateIntegrity(state);
    }

    /**
     * Gentle reshuffle of remaining non-removed cards (used in Relaxed Mode if stuck).
     */
    function shuffleRemaining() {
      if (!state) return { ok: false };
      undoManager.push(state);
      const pool = [];
      const positions = [];
      for (let r = 0; r < state.pyramid.length; r++) {
        for (let c = 0; c < state.pyramid[r].length; c++) {
          if (!state.pyramid[r][c].removed) {
            positions.push({ r: r, c: c });
            pool.push(Deck.cloneCard(state.pyramid[r][c].card));
          }
        }
      }
      for (let i = 0; i < state.stock.length; i++) pool.push(Deck.cloneCard(state.stock[i]));
      for (let i = 0; i < state.waste.length; i++) pool.push(Deck.cloneCard(state.waste[i]));

      const shuffled = Deck.shuffleDeck(pool);
      let idx = 0;
      for (let i = 0; i < positions.length; i++) {
        const card = shuffled[idx++];
        card.faceUp = true;
        state.pyramid[positions[i].r][positions[i].c].card = card;
      }
      state.waste = [];
      state.stock = shuffled.slice(idx).map((c) => {
        c.faceUp = false;
        return c;
      });
      state.selected = null;
      state.recyclesUsed = 0;
      refreshStatus();
      return { ok: true, status: state.status };
    }

    return {
      startNewGame: startNewGame,
      restartDeal: restartDeal,
      loadState: loadState,
      getState: getState,
      cloneState: cloneState,
      analyzeMoves: analyzeMoves,
      selectCard: selectCard,
      clearSelection: clearSelection,
      removeKing: removeKing,
      removePair: removePair,
      drawFromStock: drawFromStock,
      undo: undo,
      canUndo: canUndo,
      getUndoCount: getUndoCount,
      getHint: getHint,
      setRules: setRules,
      setElapsedSec: setElapsedSec,
      shuffleRemaining: shuffleRemaining,
      refreshStatus: refreshStatus,
      verifyIntegrity: verifyIntegrity
    };
  }

  const api = {
    createEngine: createEngine
  };

  root.PyramidEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
