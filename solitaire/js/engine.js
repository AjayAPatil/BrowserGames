/* ============================================================================
   Graph Paper Solitaire — Pure Klondike Rules & State Engine
   Zero DOM dependencies. Single source of truth for deck, rules, scoring,
   multi-step undo snapshots, smart hints, and auto-complete detection.
   ============================================================================ */
(function (root) {
  "use strict";

  const SUITS = ["hearts", "diamonds", "clubs", "spades"];
  const SUIT_META = {
    hearts: { symbol: "\u2665", color: "red", label: "Hearts" },
    diamonds: { symbol: "\u2666", color: "red", label: "Diamonds" },
    clubs: { symbol: "\u2663", color: "black", label: "Clubs" },
    spades: { symbol: "\u2660", color: "black", label: "Spades" }
  };
  const RANK_LABELS = {
    1: "A",
    2: "2",
    3: "3",
    4: "4",
    5: "5",
    6: "6",
    7: "7",
    8: "8",
    9: "9",
    10: "10",
    11: "J",
    12: "Q",
    13: "K"
  };

  const SCORE_RULES = {
    TO_FOUNDATION: 10,
    WASTE_TO_TABLEAU: 5,
    REVEAL_CARD: 5,
    FOUNDATION_TO_TABLEAU: -15
  };

  const MAX_UNDO_HISTORY = 250;

  function createCard(suit, rank, faceUp) {
    const meta = SUIT_META[suit];
    return {
      id: suit[0] + rank,
      suit,
      rank,
      color: meta.color,
      faceUp: Boolean(faceUp)
    };
  }

  function cloneCard(card) {
    return {
      id: card.id,
      suit: card.suit,
      rank: card.rank,
      color: card.color,
      faceUp: card.faceUp
    };
  }

  function createDeck() {
    const deck = [];
    for (let s = 0; s < SUITS.length; s++) {
      const suit = SUITS[s];
      for (let rank = 1; rank <= 13; rank++) {
        deck.push(createCard(suit, rank, false));
      }
    }
    return deck;
  }

  function createSeededRng(seed) {
    let t = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleDeck(deck, rng) {
    const arr = deck.map(cloneCard);
    const randomFn = typeof rng === "function" ? rng : Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(randomFn() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function cloneFoundations(foundations) {
    return {
      hearts: foundations.hearts.map(cloneCard),
      diamonds: foundations.diamonds.map(cloneCard),
      clubs: foundations.clubs.map(cloneCard),
      spades: foundations.spades.map(cloneCard)
    };
  }

  function snapshotState(state) {
    return {
      stock: state.stock.map(cloneCard),
      waste: state.waste.map(cloneCard),
      foundations: cloneFoundations(state.foundations),
      tableau: state.tableau.map((col) => col.map(cloneCard)),
      drawCount: state.drawCount,
      score: state.score,
      moves: state.moves,
      wasteRecycles: state.wasteRecycles,
      status: state.status,
      // Track unique cards already rewarded so undo/redo or looping never farms points
      awardedReveals: state.awardedReveals.slice(),
      awardedWasteToTableau: state.awardedWasteToTableau.slice(),
      awardedFoundation: state.awardedFoundation.slice(),
      recyclePenalty: state.recyclePenalty
    };
  }

  function restoreSnapshot(snap) {
    return {
      stock: snap.stock.map(cloneCard),
      waste: snap.waste.map(cloneCard),
      foundations: cloneFoundations(snap.foundations),
      tableau: snap.tableau.map((col) => col.map(cloneCard)),
      drawCount: snap.drawCount === 3 ? 3 : 1,
      score: snap.score,
      moves: snap.moves,
      wasteRecycles: snap.wasteRecycles,
      status: snap.status,
      awardedReveals: snap.awardedReveals.slice(),
      awardedWasteToTableau: snap.awardedWasteToTableau.slice(),
      awardedFoundation: snap.awardedFoundation.slice(),
      recyclePenalty: Number(snap.recyclePenalty) || 0
    };
  }

  function dealNewState(options) {
    const opts = options || {};
    const drawCount = opts.drawCount === 3 ? 3 : 1;
    const rng = typeof opts.rng === "function"
      ? opts.rng
      : (opts.seed !== undefined ? createSeededRng(opts.seed) : Math.random);
    const deck = Array.isArray(opts.deck) && opts.deck.length === 52
      ? opts.deck.map((c) => createCard(c.suit, c.rank, false))
      : shuffleDeck(createDeck(), rng);

    const tableau = [[], [], [], [], [], [], []];
    let cursor = 0;

    for (let col = 0; col < 7; col++) {
      for (let row = 0; row <= col; row++) {
        const card = deck[cursor++];
        card.faceUp = row === col;
        tableau[col].push(card);
      }
    }

    const stock = deck.slice(cursor).map((c) => {
      c.faceUp = false;
      return c;
    });

    return {
      stock,
      waste: [],
      foundations: {
        hearts: [],
        diamonds: [],
        clubs: [],
        spades: []
      },
      tableau,
      drawCount,
      score: 0,
      moves: 0,
      wasteRecycles: 0,
      status: "playing",
      awardedReveals: [],
      awardedWasteToTableau: [],
      awardedFoundation: [],
      recyclePenalty: Number(opts.recyclePenalty) || 0
    };
  }

  function formatCardName(card) {
    if (!card) return "";
    return RANK_LABELS[card.rank] + SUIT_META[card.suit].symbol;
  }

  function formatCardAria(card) {
    if (!card) return "";
    const rankWord = card.rank === 1 ? "Ace"
      : card.rank === 11 ? "Jack"
      : card.rank === 12 ? "Queen"
      : card.rank === 13 ? "King"
      : String(card.rank);
    return rankWord + " of " + SUIT_META[card.suit].label;
  }

  function isValidTableauSequence(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return false;
    for (let i = 0; i < cards.length; i++) {
      if (!cards[i] || !cards[i].faceUp) return false;
      if (i > 0) {
        const prev = cards[i - 1];
        const cur = cards[i];
        if (prev.color === cur.color) return false;
        if (prev.rank !== cur.rank + 1) return false;
      }
    }
    return true;
  }

  function canMoveToTableau(movingCards, targetColumn) {
    if (!isValidTableauSequence(movingCards)) return false;
    if (!Array.isArray(targetColumn)) return false;
    const lead = movingCards[0];
    if (targetColumn.length === 0) {
      return lead.rank === 13;
    }
    const targetTop = targetColumn[targetColumn.length - 1];
    if (!targetTop.faceUp) return false;
    return targetTop.color !== lead.color && targetTop.rank === lead.rank + 1;
  }

  function canMoveToFoundation(card, foundationPile, suit) {
    if (!card || !card.faceUp) return false;
    if (suit && card.suit !== suit) return false;
    if (!Array.isArray(foundationPile)) return false;
    if (foundationPile.length === 0) {
      return card.rank === 1;
    }
    const top = foundationPile[foundationPile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  function getMovableCards(state, source) {
    if (!source) return null;
    if (source.type === "waste") {
      if (state.waste.length === 0) return null;
      const top = state.waste[state.waste.length - 1];
      return [top];
    }
    if (source.type === "foundation") {
      const pile = state.foundations[source.suit];
      if (!pile || pile.length === 0) return null;
      return [pile[pile.length - 1]];
    }
    if (source.type === "tableau") {
      const col = state.tableau[source.col];
      if (!col || source.index < 0 || source.index >= col.length) return null;
      const slice = col.slice(source.index);
      if (!isValidTableauSequence(slice)) return null;
      return slice;
    }
    return null;
  }

  function canExecuteMove(state, source, target) {
    if (!state || !source || !target) return false;
    if (state.status !== "playing") return false;
    const cards = getMovableCards(state, source);
    if (!cards || cards.length === 0) return false;

    if (source.type === "tableau" && target.type === "tableau" && source.col === target.col) {
      return false;
    }
    if (source.type === "foundation" && target.type === "foundation") {
      return false;
    }

    if (target.type === "tableau") {
      if (target.col < 0 || target.col > 6) return false;
      return canMoveToTableau(cards, state.tableau[target.col]);
    }

    if (target.type === "foundation") {
      if (cards.length !== 1) return false;
      const targetSuit = target.suit || cards[0].suit;
      if (cards[0].suit !== targetSuit) return false;
      const pile = state.foundations[targetSuit];
      return canMoveToFoundation(cards[0], pile, targetSuit);
    }

    return false;
  }

  function findBestFoundationSuitForCard(state, card) {
    if (!card || !card.faceUp) return null;
    const pile = state.foundations[card.suit];
    if (canMoveToFoundation(card, pile, card.suit)) {
      return card.suit;
    }
    return null;
  }

  function awardOnce(list, cardId, points, state) {
    if (list.indexOf(cardId) === -1) {
      list.push(cardId);
      state.score += points;
      return points;
    }
    return 0;
  }

  function isGameWon(state) {
    if (!state || !state.foundations) return false;
    return SUITS.every((s) => state.foundations[s].length === 13);
  }

  function countAllCards(state) {
    let total = state.stock.length + state.waste.length;
    for (let s = 0; s < SUITS.length; s++) {
      total += state.foundations[SUITS[s]].length;
    }
    for (let c = 0; c < 7; c++) {
      total += state.tableau[c].length;
    }
    return total;
  }

  function applyMove(state, source, target) {
    if (!canExecuteMove(state, source, target)) {
      return { ok: false, reason: "invalid" };
    }

    let movedCards = [];
    let revealedCard = null;
    let scoreDelta = 0;
    const prevScore = state.score;

    if (source.type === "waste") {
      movedCards = [state.waste.pop()];
    } else if (source.type === "foundation") {
      movedCards = [state.foundations[source.suit].pop()];
    } else if (source.type === "tableau") {
      const col = state.tableau[source.col];
      movedCards = col.splice(source.index);
      if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
        revealedCard = col[col.length - 1];
      }
    }

    if (target.type === "tableau") {
      const dst = state.tableau[target.col];
      for (let i = 0; i < movedCards.length; i++) {
        dst.push(movedCards[i]);
      }
      if (source.type === "waste") {
        scoreDelta += awardOnce(state.awardedWasteToTableau, movedCards[0].id, SCORE_RULES.WASTE_TO_TABLEAU, state);
      } else if (source.type === "foundation") {
        state.score = Math.max(0, state.score + SCORE_RULES.FOUNDATION_TO_TABLEAU);
        // Allow re-scoring if player later returns the card? No—avoid duplicate point farming
        scoreDelta += state.score - prevScore;
      }
    } else if (target.type === "foundation") {
      const suit = target.suit || movedCards[0].suit;
      state.foundations[suit].push(movedCards[0]);
      scoreDelta += awardOnce(state.awardedFoundation, movedCards[0].id, SCORE_RULES.TO_FOUNDATION, state);
    }

    if (revealedCard) {
      scoreDelta += awardOnce(state.awardedReveals, revealedCard.id, SCORE_RULES.REVEAL_CARD, state);
    }

    state.moves += 1;
    const won = isGameWon(state);
    if (won) {
      state.status = "won";
    }

    return {
      ok: true,
      movedCards,
      revealedCard,
      scoreDelta: state.score - prevScore,
      won,
      source,
      target
    };
  }

  function drawStock(state) {
    if (!state || state.status !== "playing") {
      return { ok: false, action: "none" };
    }

    if (state.stock.length > 0) {
      const count = Math.min(state.drawCount === 3 ? 3 : 1, state.stock.length);
      const drawn = [];
      for (let i = 0; i < count; i++) {
        const card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
        drawn.push(card);
      }
      state.moves += 1;
      return { ok: true, action: "draw", drawn };
    }

    if (state.waste.length > 0) {
      // Recycle waste back to stock in exact order so the earliest waste card is drawn first again
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.wasteRecycles += 1;
      state.moves += 1;
      if (state.recyclePenalty > 0) {
        state.score = Math.max(0, state.score - state.recyclePenalty);
      }
      return { ok: true, action: "recycle" };
    }

    return { ok: false, action: "empty" };
  }

  function isSafeFoundationMove(state, card) {
    if (!card || !card.faceUp) return false;
    if (card.rank <= 2) return true;
    const oppColors = card.color === "red" ? ["clubs", "spades"] : ["hearts", "diamonds"];
    const minOpp = Math.min(
      state.foundations[oppColors[0]].length,
      state.foundations[oppColors[1]].length
    );
    return card.rank <= minOpp + 1;
  }

  function canAutoComplete(state) {
    if (!state || state.status !== "playing") return false;
    if (state.stock.length > 0 || state.waste.length > 0) return false;
    let remaining = 0;
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      for (let i = 0; i < pile.length; i++) {
        if (!pile[i].faceUp) return false;
        remaining++;
      }
    }
    return remaining > 0;
  }

  function getNextAutoCompleteMove(state) {
    if (!canAutoComplete(state)) return null;
    let best = null;
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      const suit = findBestFoundationSuitForCard(state, top);
      if (suit) {
        if (!best || top.rank < best.rank) {
          best = {
            rank: top.rank,
            source: { type: "tableau", col, index: pile.length - 1 },
            target: { type: "foundation", suit },
            card: top
          };
        }
      }
    }
    return best;
  }

  function findHint(state) {
    if (!state || state.status !== "playing") return null;

    // 1. Safe Ace/2/balanced foundation move from tableau or waste
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (isSafeFoundationMove(state, top) && findBestFoundationSuitForCard(state, top)) {
        return {
          type: "move",
          source: { type: "tableau", col, index: pile.length - 1 },
          target: { type: "foundation", suit: top.suit },
          card: top,
          reason: "Move " + formatCardName(top) + " to foundation"
        };
      }
    }

    if (state.waste.length > 0) {
      const top = state.waste[state.waste.length - 1];
      if (isSafeFoundationMove(state, top) && findBestFoundationSuitForCard(state, top)) {
        return {
          type: "move",
          source: { type: "waste" },
          target: { type: "foundation", suit: top.suit },
          card: top,
          reason: "Move " + formatCardName(top) + " to foundation"
        };
      }
    }

    // 2. Tableau move that reveals a face-down card (or frees a column when a King is available)
    const revealMoves = [];
    const regularTableauMoves = [];
    const hasWaitingKing =
      (state.waste.length > 0 && state.waste[state.waste.length - 1].rank === 13) ||
      state.tableau.some((col) => {
        const firstFaceUp = col.findIndex((c) => c.faceUp);
        return firstFaceUp > 0 && col[firstFaceUp].rank === 13;
      });

    for (let srcCol = 0; srcCol < 7; srcCol++) {
      const srcPile = state.tableau[srcCol];
      if (srcPile.length === 0) continue;
      const firstFaceUp = srcPile.findIndex((c) => c.faceUp);
      if (firstFaceUp === -1) continue;

      // Usually the deepest valid face-up anchor is the meaningful move
      const card = srcPile[firstFaceUp];
      const moving = srcPile.slice(firstFaceUp);
      const exposesFaceDown = firstFaceUp > 0 && !srcPile[firstFaceUp - 1].faceUp;
      const freesColumn = firstFaceUp === 0;

      for (let dstCol = 0; dstCol < 7; dstCol++) {
        if (dstCol === srcCol) continue;
        const dstPile = state.tableau[dstCol];
        if (!canMoveToTableau(moving, dstPile)) continue;
        // Skip pointless King swap between two empty columns
        if (freesColumn && dstPile.length === 0) continue;
        // Skip lateral move that neither reveals a card nor frees a column for a King
        if (exposesFaceDown) {
          revealMoves.push({
            type: "move",
            source: { type: "tableau", col: srcCol, index: firstFaceUp },
            target: { type: "tableau", col: dstCol },
            card,
            reason: "Move " + formatCardName(card) + " to column " + (dstCol + 1) + " to reveal a card"
          });
        } else if (freesColumn && hasWaitingKing && dstPile.length > 0) {
          regularTableauMoves.push({
            type: "move",
            source: { type: "tableau", col: srcCol, index: firstFaceUp },
            target: { type: "tableau", col: dstCol },
            card,
            reason: "Move " + formatCardName(card) + " to free column " + (srcCol + 1)
          });
        }
      }
    }

    if (revealMoves.length > 0) return revealMoves[0];

    // 3. Waste to tableau
    if (state.waste.length > 0) {
      const top = state.waste[state.waste.length - 1];
      for (let dstCol = 0; dstCol < 7; dstCol++) {
        if (canMoveToTableau([top], state.tableau[dstCol])) {
          return {
            type: "move",
            source: { type: "waste" },
            target: { type: "tableau", col: dstCol },
            card: top,
            reason: "Move " + formatCardName(top) + " to column " + (dstCol + 1)
          };
        }
      }
    }

    // 4. Any remaining tableau-to-tableau column freeing move
    if (regularTableauMoves.length > 0) return regularTableauMoves[0];

    // 5. Any remaining foundation move (even if not "safe")
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (findBestFoundationSuitForCard(state, top)) {
        return {
          type: "move",
          source: { type: "tableau", col, index: pile.length - 1 },
          target: { type: "foundation", suit: top.suit },
          card: top,
          reason: "Move " + formatCardName(top) + " to foundation"
        };
      }
    }
    if (state.waste.length > 0) {
      const top = state.waste[state.waste.length - 1];
      if (findBestFoundationSuitForCard(state, top)) {
        return {
          type: "move",
          source: { type: "waste" },
          target: { type: "foundation", suit: top.suit },
          card: top,
          reason: "Move " + formatCardName(top) + " to foundation"
        };
      }
    }

    // 6. Stock draw / recycle
    if (state.stock.length > 0) {
      return {
        type: "stock",
        source: { type: "stock" },
        target: { type: "waste" },
        reason: state.drawCount === 3 ? "Draw 3 cards from stock" : "Draw a card from stock"
      };
    }
    if (state.waste.length > 0) {
      return {
        type: "recycle",
        source: { type: "stock" },
        target: { type: "waste" },
        reason: "Recycle waste pile back to stock"
      };
    }

    return null;
  }

  function createEngine() {
    let initialSnapshot = null;
    let state = null;
    let history = [];

    function newGame(options) {
      state = dealNewState(options);
      initialSnapshot = snapshotState(state);
      history = [];
      return state;
    }

    function restart() {
      if (!initialSnapshot) {
        return newGame();
      }
      state = restoreSnapshot(initialSnapshot);
      history = [];
      return state;
    }

    function loadState(nextState, nextInitialSnapshot, nextHistory) {
      state = restoreSnapshot(nextState);
      initialSnapshot = nextInitialSnapshot ? restoreSnapshot(nextInitialSnapshot) : snapshotState(state);
      history = Array.isArray(nextHistory) ? nextHistory.map(restoreSnapshot) : [];
      return state;
    }

    function pushUndo() {
      history.push(snapshotState(state));
      if (history.length > MAX_UNDO_HISTORY) {
        history.shift();
      }
    }

    function move(source, target) {
      if (!canExecuteMove(state, source, target)) {
        return { ok: false, reason: "invalid" };
      }
      const prev = snapshotState(state);
      const res = applyMove(state, source, target);
      if (res.ok) {
        history.push(prev);
        if (history.length > MAX_UNDO_HISTORY) {
          history.shift();
        }
      }
      return res;
    }

    function draw() {
      const prev = snapshotState(state);
      const res = drawStock(state);
      if (res.ok) {
        history.push(prev);
        if (history.length > MAX_UNDO_HISTORY) {
          history.shift();
        }
      }
      return res;
    }

    function undo() {
      if (history.length === 0) return { ok: false };
      const prev = history.pop();
      state = restoreSnapshot(prev);
      return { ok: true, state };
    }

    function setDrawMode(drawCount) {
      const next = drawCount === 3 ? 3 : 1;
      if (state) {
        state.drawCount = next;
      }
      if (initialSnapshot) {
        initialSnapshot.drawCount = next;
      }
    }

    function getState() {
      return state;
    }

    function getSnapshot() {
      return state ? snapshotState(state) : null;
    }

    function getInitialSnapshot() {
      return initialSnapshot ? snapshotState(initialSnapshot) : null;
    }

    function canUndo() {
      return history.length > 0;
    }

    function getUndoCount() {
      return history.length;
    }

    return {
      newGame,
      restart,
      loadState,
      move,
      draw,
      undo,
      setDrawMode,
      getState,
      getSnapshot,
      getInitialSnapshot,
      canUndo,
      getUndoCount,
      canMove: (source, target) => canExecuteMove(state, source, target),
      getMovableCards: (source) => getMovableCards(state, source),
      findBestFoundation: (card) => findBestFoundationSuitForCard(state, card),
      findHint: () => findHint(state),
      canAutoComplete: () => canAutoComplete(state),
      getNextAutoCompleteMove: () => getNextAutoCompleteMove(state),
      isWon: () => isGameWon(state),
      countAllCards: () => countAllCards(state)
    };
  }

  root.SolitaireEngine = {
    SUITS,
    SUIT_META,
    RANK_LABELS,
    SCORE_RULES,
    createCard,
    createDeck,
    createSeededRng,
    shuffleDeck,
    dealNewState,
    snapshotState,
    restoreSnapshot,
    isValidTableauSequence,
    canMoveToTableau,
    canMoveToFoundation,
    canExecuteMove,
    findBestFoundationSuitForCard,
    canAutoComplete,
    getNextAutoCompleteMove,
    findHint,
    isGameWon,
    countAllCards,
    formatCardName,
    formatCardAria,
    createEngine
  };
})(typeof window !== "undefined" ? window : globalThis);
