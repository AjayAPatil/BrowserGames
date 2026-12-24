/* ============================================================================
   Solitaire — Relaxing Easy Mode Rules & State Engine
   Zero DOM dependencies. Single source of truth for deck, relaxed Klondike
   rules, unlimited undo snapshots, move analysis, smart hints, auto-move,
   auto-complete, recovery shuffle, and 52-card integrity verification.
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

  // Relaxed, positive-only scoring (no penalties for moving back or recycling)
  const SCORE_RULES = {
    TO_FOUNDATION: 10,
    WASTE_TO_TABLEAU: 5,
    REVEAL_CARD: 5,
    FOUNDATION_TO_TABLEAU: 0
  };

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
      faceUp: Boolean(card.faceUp)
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
      hearts: (foundations.hearts || []).map(cloneCard),
      diamonds: (foundations.diamonds || []).map(cloneCard),
      clubs: (foundations.clubs || []).map(cloneCard),
      spades: (foundations.spades || []).map(cloneCard)
    };
  }

  function snapshotState(state) {
    return {
      stock: (state.stock || []).map(cloneCard),
      waste: (state.waste || []).map(cloneCard),
      foundations: cloneFoundations(state.foundations || {}),
      tableau: (state.tableau || [[], [], [], [], [], [], []]).map((col) => col.map(cloneCard)),
      drawCount: 1,
      score: Math.max(0, Number(state.score) || 0),
      moves: Math.max(0, Number(state.moves) || 0),
      wasteRecycles: Math.max(0, Number(state.wasteRecycles) || 0),
      status: state.status === "won" ? "won" : "playing",
      awardedReveals: Array.isArray(state.awardedReveals) ? state.awardedReveals.slice() : [],
      awardedWasteToTableau: Array.isArray(state.awardedWasteToTableau) ? state.awardedWasteToTableau.slice() : [],
      awardedFoundation: Array.isArray(state.awardedFoundation) ? state.awardedFoundation.slice() : [],
      recyclePenalty: 0
    };
  }

  function restoreSnapshot(snap) {
    return snapshotState(snap);
  }

  function getAllCards(state) {
    const all = [];
    if (!state) return all;
    for (let i = 0; i < (state.stock || []).length; i++) all.push(state.stock[i]);
    for (let i = 0; i < (state.waste || []).length; i++) all.push(state.waste[i]);
    for (let s = 0; s < SUITS.length; s++) {
      const pile = state.foundations && state.foundations[SUITS[s]] ? state.foundations[SUITS[s]] : [];
      for (let i = 0; i < pile.length; i++) all.push(pile[i]);
    }
    for (let c = 0; c < 7; c++) {
      const col = state.tableau && state.tableau[c] ? state.tableau[c] : [];
      for (let i = 0; i < col.length; i++) all.push(col[i]);
    }
    return all;
  }

  function countAllCards(state) {
    return getAllCards(state).length;
  }

  function verifyIntegrity(state) {
    const cards = getAllCards(state);
    const seen = new Set();
    const errors = [];
    if (cards.length !== 52) {
      errors.push("Expected 52 cards, found " + cards.length);
    }
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (!card || !SUIT_META[card.suit] || card.rank < 1 || card.rank > 13) {
        errors.push("Invalid card at index " + i);
        continue;
      }
      const expectedId = card.suit[0] + card.rank;
      if (card.id !== expectedId) {
        errors.push("Card id mismatch: " + card.id + " != " + expectedId);
      }
      if (card.color !== SUIT_META[card.suit].color) {
        errors.push("Card color mismatch for " + card.id);
      }
      if (seen.has(card.id)) {
        errors.push("Duplicate card: " + card.id);
      }
      seen.add(card.id);
    }
    if (seen.size !== 52) {
      errors.push("Expected 52 unique cards, found " + seen.size);
    }
    return {
      ok: errors.length === 0,
      count: cards.length,
      unique: seen.size,
      errors
    };
  }

  function buildStateFromDeck(deck) {
    const tableau = [[], [], [], [], [], [], []];
    let cursor = 0;

    for (let col = 0; col < 7; col++) {
      for (let row = 0; row <= col; row++) {
        const card = cloneCard(deck[cursor++]);
        card.faceUp = row === col;
        tableau[col].push(card);
      }
    }

    const stock = deck.slice(cursor).map((c) => {
      const card = cloneCard(c);
      card.faceUp = false;
      return card;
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
      drawCount: 1,
      score: 0,
      moves: 0,
      wasteRecycles: 0,
      status: "playing",
      awardedReveals: [],
      awardedWasteToTableau: [],
      awardedFoundation: [],
      recyclePenalty: 0
    };
  }

  function countImmediateOpeningMoves(state) {
    let score = 0;
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (top.rank === 1) score += 2;
      else if (top.rank === 2) score += 1;
      for (let dst = 0; dst < 7; dst++) {
        if (dst === col) continue;
        if (canMoveToTableau([top], state.tableau[dst])) {
          score += 1;
        }
      }
    }
    for (let i = state.stock.length - 1; i >= Math.max(0, state.stock.length - 5); i--) {
      const c = state.stock[i];
      if (c.rank === 1) score += 1;
      for (let dst = 0; dst < 7; dst++) {
        const top = state.tableau[dst][state.tableau[dst].length - 1];
        if (top && top.color !== c.color && top.rank === c.rank + 1) {
          score += 1;
          break;
        }
      }
    }
    return score;
  }

  function dealNewState(options) {
    const opts = options || {};
    const hasCustomDeck = Array.isArray(opts.deck) && opts.deck.length === 52;
    const rng = typeof opts.rng === "function"
      ? opts.rng
      : (opts.seed !== undefined ? createSeededRng(opts.seed) : Math.random);

    if (hasCustomDeck) {
      return buildStateFromDeck(opts.deck.map((c) => createCard(c.suit, c.rank, false)));
    }

    const preferEasy = opts.seed === undefined && opts.ensurePlayable !== false;
    const maxAttempts = preferEasy ? 18 : 1;
    let bestState = null;
    let bestScore = -1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const deck = shuffleDeck(createDeck(), rng);
      const candidate = buildStateFromDeck(deck);
      if (!preferEasy) {
        return candidate;
      }
      const openScore = countImmediateOpeningMoves(candidate);
      if (openScore > bestScore) {
        bestScore = openScore;
        bestState = candidate;
      }
      if (openScore >= 3) {
        return candidate;
      }
    }

    return bestState;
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

  // Relaxed Easy Mode: ANY valid face-up card or sequence can go into an empty tableau column.
  function canMoveToTableau(movingCards, targetColumn) {
    if (!isValidTableauSequence(movingCards)) return false;
    if (!Array.isArray(targetColumn)) return false;
    if (targetColumn.length === 0) {
      return true;
    }
    const lead = movingCards[0];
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
    if (!state || !source) return null;
    if (source.type === "waste") {
      if (!state.waste || state.waste.length === 0) return null;
      return [state.waste[state.waste.length - 1]];
    }
    if (source.type === "foundation") {
      const pile = state.foundations && state.foundations[source.suit];
      if (!pile || pile.length === 0) return null;
      return [pile[pile.length - 1]];
    }
    if (source.type === "tableau") {
      const col = state.tableau && state.tableau[source.col];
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

  function canCardMoveToFoundationIgnoreFace(state, card) {
    if (!card) return false;
    const pile = state.foundations[card.suit];
    if (!Array.isArray(pile)) return false;
    if (pile.length === 0) return card.rank === 1;
    return pile[pile.length - 1].rank + 1 === card.rank;
  }

  function getValidTargets(state, source) {
    const targets = [];
    if (!state || state.status !== "playing" || !source) return targets;
    const cards = getMovableCards(state, source);
    if (!cards || cards.length === 0) return targets;

    if (cards.length === 1 && source.type !== "foundation") {
      const suit = findBestFoundationSuitForCard(state, cards[0]);
      if (suit) {
        targets.push({ type: "foundation", suit });
      }
    }

    for (let col = 0; col < 7; col++) {
      if (source.type === "tableau" && source.col === col) continue;
      const t = { type: "tableau", col };
      if (canExecuteMove(state, source, t)) {
        targets.push(t);
      }
    }

    return targets;
  }

  function getPlayableSources(state) {
    const sources = [];
    if (!state || state.status !== "playing") return sources;

    if (state.waste.length > 0) {
      const src = { type: "waste" };
      if (getValidTargets(state, src).length > 0) {
        sources.push(src);
      }
    }

    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      for (let i = 0; i < pile.length; i++) {
        if (!pile[i].faceUp) continue;
        const src = { type: "tableau", col, index: i };
        if (getValidTargets(state, src).length > 0) {
          sources.push(src);
        }
      }
    }

    return sources;
  }

  function awardOnce(list, cardId, points, state) {
    if (points <= 0) return 0;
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

  function applyMove(state, source, target) {
    if (!canExecuteMove(state, source, target)) {
      return { ok: false, reason: "invalid" };
    }

    let movedCards = [];
    let revealedCard = null;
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
        awardOnce(state.awardedWasteToTableau, movedCards[0].id, SCORE_RULES.WASTE_TO_TABLEAU, state);
      }
      // Relaxed Easy Mode: no score penalty when moving foundation -> tableau
    } else if (target.type === "foundation") {
      const suit = target.suit || movedCards[0].suit;
      state.foundations[suit].push(movedCards[0]);
      awardOnce(state.awardedFoundation, movedCards[0].id, SCORE_RULES.TO_FOUNDATION, state);
    }

    if (revealedCard) {
      awardOnce(state.awardedReveals, revealedCard.id, SCORE_RULES.REVEAL_CARD, state);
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

    // Relaxed Easy Mode: ALWAYS draw 1 card at a time, unlimited penalty-free passes
    state.drawCount = 1;

    if (state.stock.length > 0) {
      const card = state.stock.pop();
      card.faceUp = true;
      state.waste.push(card);
      state.moves += 1;
      return { ok: true, action: "draw", drawn: [card] };
    }

    if (state.waste.length > 0) {
      // Recycle waste back to stock in exact order so the earliest drawn card comes up first again
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.wasteRecycles += 1;
      state.moves += 1;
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

  function getFoundationMoves(state, safeOnly) {
    const moves = [];
    if (!state || state.status !== "playing") return moves;

    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      const suit = findBestFoundationSuitForCard(state, top);
      if (suit && (!safeOnly || isSafeFoundationMove(state, top))) {
        moves.push({
          rank: top.rank,
          source: { type: "tableau", col, index: pile.length - 1 },
          target: { type: "foundation", suit },
          card: top,
          safe: isSafeFoundationMove(state, top),
          reason: "Move " + formatCardName(top) + " to foundation"
        });
      }
    }

    if (state.waste.length > 0) {
      const top = state.waste[state.waste.length - 1];
      const suit = findBestFoundationSuitForCard(state, top);
      if (suit && (!safeOnly || isSafeFoundationMove(state, top))) {
        moves.push({
          rank: top.rank,
          source: { type: "waste" },
          target: { type: "foundation", suit },
          card: top,
          safe: isSafeFoundationMove(state, top),
          reason: "Move " + formatCardName(top) + " to foundation"
        });
      }
    }

    moves.sort((a, b) => a.rank - b.rank);
    return moves;
  }

  function getNextEasyFoundationMove(state, safeOnly) {
    const moves = getFoundationMoves(state, Boolean(safeOnly));
    return moves.length > 0 ? moves[0] : null;
  }

  function hasFaceDownTableauCards(state) {
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      for (let i = 0; i < pile.length; i++) {
        if (!pile[i].faceUp) return true;
      }
    }
    return false;
  }

  function canCardPlayOnAnyTableau(state, card) {
    if (!card) return false;
    for (let col = 0; col < 7; col++) {
      const dst = state.tableau[col];
      if (dst.length === 0) return true;
      const top = dst[dst.length - 1];
      if (top.faceUp && top.color !== card.color && top.rank === card.rank + 1) {
        return true;
      }
    }
    return false;
  }

  function hasUsefulCardInStockOrWaste(state) {
    const pool = state.stock.concat(state.waste);
    for (let i = 0; i < pool.length; i++) {
      const card = pool[i];
      if (canCardMoveToFoundationIgnoreFace(state, card)) return true;
      if (canCardPlayOnAnyTableau(state, card)) return true;
    }
    return false;
  }

  function findBestTableauMove(state, options) {
    const opts = options || {};
    const allowFreeColumn = opts.allowFreeColumn !== false;
    const allowUncover = opts.allowUncover !== false;
    const revealMoves = [];
    const uncoverFoundationMoves = [];
    const freeColumnMoves = [];
    const emptySlotCount = state.tableau.filter((c) => c.length === 0).length;

    for (let srcCol = 0; srcCol < 7; srcCol++) {
      const srcPile = state.tableau[srcCol];
      if (srcPile.length === 0) continue;

      for (let i = 0; i < srcPile.length; i++) {
        const card = srcPile[i];
        if (!card.faceUp) continue;
        const moving = srcPile.slice(i);
        if (!isValidTableauSequence(moving)) continue;

        const exposesFaceDown = i > 0 && !srcPile[i - 1].faceUp;
        const freesColumn = i === 0;
        const cardBelow = i > 0 && srcPile[i - 1].faceUp ? srcPile[i - 1] : null;
        const uncoversFoundation = Boolean(cardBelow && findBestFoundationSuitForCard(state, cardBelow));

        for (let dstCol = 0; dstCol < 7; dstCol++) {
          if (dstCol === srcCol) continue;
          const dstPile = state.tableau[dstCol];
          if (!canMoveToTableau(moving, dstPile)) continue;

          // Skip pointless move from a full column into an empty column
          if (freesColumn && dstPile.length === 0) continue;

          const dstTop = dstPile.length > 0 ? dstPile[dstPile.length - 1] : null;
          const dstTopIsFoundationReady = Boolean(dstTop && findBestFoundationSuitForCard(state, dstTop));

          // Avoid burying a card that can already go straight to a foundation
          if (!exposesFaceDown && dstTopIsFoundationReady) continue;

          // Prefer building onto an existing card over burning an empty column
          const dstBonus = dstPile.length > 0 ? 1 : 0;

          if (exposesFaceDown) {
            revealMoves.push({
              score: 10 + dstBonus,
              move: {
                type: "move",
                source: { type: "tableau", col: srcCol, index: i },
                target: { type: "tableau", col: dstCol },
                card,
                reason: "Move " + formatCardName(card) + " to column " + (dstCol + 1) + " to flip a card"
              }
            });
          } else if (allowUncover && uncoversFoundation) {
            uncoverFoundationMoves.push({
              score: 8 + dstBonus,
              move: {
                type: "move",
                source: { type: "tableau", col: srcCol, index: i },
                target: { type: "tableau", col: dstCol },
                card,
                reason: "Move " + formatCardName(card) + " to column " + (dstCol + 1) + " to free " + formatCardName(cardBelow)
              }
            });
          } else if (allowFreeColumn && freesColumn && dstPile.length > 0 && emptySlotCount === 0) {
            // Avoid moving a stack that sits right on nothing into a column whose top is itself loose
            freeColumnMoves.push({
              score: 4,
              move: {
                type: "move",
                source: { type: "tableau", col: srcCol, index: i },
                target: { type: "tableau", col: dstCol },
                card,
                reason: "Move " + formatCardName(card) + " to open column " + (srcCol + 1)
              }
            });
          }
        }
      }
    }

    if (revealMoves.length > 0) {
      revealMoves.sort((a, b) => b.score - a.score);
      return revealMoves[0].move;
    }
    if (allowUncover && uncoverFoundationMoves.length > 0) {
      uncoverFoundationMoves.sort((a, b) => b.score - a.score);
      return uncoverFoundationMoves[0].move;
    }
    if (allowFreeColumn && freeColumnMoves.length > 0) {
      return freeColumnMoves[0].move;
    }
    return null;
  }

  function findWasteToTableauMove(state, allowEmpty) {
    if (!state.waste || state.waste.length === 0) return null;
    const top = state.waste[state.waste.length - 1];
    // Prefer stacking onto an existing card before using an empty column
    for (let dstCol = 0; dstCol < 7; dstCol++) {
      const dst = state.tableau[dstCol];
      if (dst.length > 0 && canMoveToTableau([top], dst)) {
        return {
          type: "move",
          source: { type: "waste" },
          target: { type: "tableau", col: dstCol },
          card: top,
          reason: "Move " + formatCardName(top) + " to column " + (dstCol + 1)
        };
      }
    }
    if (allowEmpty !== false) {
      for (let dstCol = 0; dstCol < 7; dstCol++) {
        const dst = state.tableau[dstCol];
        if (dst.length === 0 && canMoveToTableau([top], dst)) {
          return {
            type: "move",
            source: { type: "waste" },
            target: { type: "tableau", col: dstCol },
            card: top,
            reason: "Move " + formatCardName(top) + " to empty column " + (dstCol + 1)
          };
        }
      }
    }
    return null;
  }

  function findHint(state) {
    if (!state || state.status !== "playing") return null;

    // 1. Safe foundation move first
    const safeFound = getNextEasyFoundationMove(state, true);
    if (safeFound) {
      return {
        type: "move",
        source: safeFound.source,
        target: safeFound.target,
        card: safeFound.card,
        reason: safeFound.reason
      };
    }

    // 2. Tableau move that reveals a face-down card
    const revealMove = findBestTableauMove(state, { allowUncover: false, allowFreeColumn: false });
    if (revealMove) return revealMove;

    // 3. Waste to tableau (onto existing card first)
    const wasteStackMove = findWasteToTableauMove(state, false);
    if (wasteStackMove) return wasteStackMove;

    // 4. Any eligible foundation move (prevents uncovering-then-reburying loops!)
    const anyFound = getNextEasyFoundationMove(state, false);
    if (anyFound) {
      return {
        type: "move",
        source: anyFound.source,
        target: anyFound.target,
        card: anyFound.card,
        reason: anyFound.reason
      };
    }

    // 5. Tableau move that uncovers a foundation-eligible card
    const uncoverMove = findBestTableauMove(state, { allowUncover: true, allowFreeColumn: false });
    if (uncoverMove) return uncoverMove;

    // 6. Waste to empty column
    const wasteEmptyMove = findWasteToTableauMove(state, true);
    if (wasteEmptyMove) return wasteEmptyMove;

    // 7. Stock draw / recycle if stock or waste actually contains a usable card
    if (hasUsefulCardInStockOrWaste(state)) {
      if (state.stock.length > 0) {
        return {
          type: "stock",
          source: { type: "stock" },
          target: { type: "waste" },
          reason: "Draw a card from stock"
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
    }

    // 8. Column-freeing tableau move
    const freeMove = findBestTableauMove(state, { allowUncover: false, allowFreeColumn: true });
    if (freeMove) return freeMove;

    // 9. No useful moves remain — offer friendly recovery shuffle!
    return {
      type: "stalled",
      reason: "No useful moves left — tap Shuffle Help to refresh the remaining cards."
    };
  }

  function analyzeMoves(state) {
    if (!state || state.status !== "playing") {
      return {
        foundationMoves: [],
        hasFoundationMove: false,
        hasTableauMove: false,
        hasWasteToTableauMove: false,
        hasUsefulStockMove: false,
        hasAnyUsefulMove: false,
        isStalled: false,
        hasHiddenCards: false,
        remainingCards: 0
      };
    }

    const foundationMoves = getFoundationMoves(state, false);
    const hasFoundationMove = foundationMoves.length > 0;
    const hasTableauMove = Boolean(findBestTableauMove(state));
    const hasWasteToTableauMove = Boolean(findWasteToTableauMove(state));
    const hasUsefulStockMove = hasUsefulCardInStockOrWaste(state);
    const hasAnyUsefulMove = hasFoundationMove || hasTableauMove || hasWasteToTableauMove || hasUsefulStockMove;
    const hasHiddenCards = hasFaceDownTableauCards(state);
    const remainingCards =
      state.stock.length +
      state.waste.length +
      state.tableau.reduce((sum, col) => sum + col.length, 0);

    return {
      foundationMoves,
      hasFoundationMove,
      hasTableauMove,
      hasWasteToTableauMove,
      hasUsefulStockMove,
      hasAnyUsefulMove,
      isStalled: !hasAnyUsefulMove && remainingCards > 0,
      hasHiddenCards,
      remainingCards
    };
  }

  function canAutoComplete(state) {
    if (!state || state.status !== "playing") return false;
    if (hasFaceDownTableauCards(state)) return false;
    const remaining =
      state.stock.length +
      state.waste.length +
      state.tableau.reduce((sum, col) => sum + col.length, 0);
    if (remaining === 0) return false;
    // Definitely completable when stock & waste are empty; also allow when all cards are visible and unstalled
    if (state.stock.length === 0 && state.waste.length === 0) return true;
    return true;
  }

  function getNextAutoCompleteMove(state) {
    if (!canAutoComplete(state)) return null;

    // Move lowest eligible card from tableau or waste to foundation
    const foundMove = getNextEasyFoundationMove(state, false);
    if (foundMove) {
      return {
        type: "move",
        rank: foundMove.rank,
        source: foundMove.source,
        target: foundMove.target,
        card: foundMove.card
      };
    }

    // If stock/waste still has cards, draw/recycle to pull remaining Aces..Kings up
    if (state.stock.length > 0) {
      return { type: "draw" };
    }
    if (state.waste.length > 0) {
      return { type: "recycle" };
    }

    // Relaxed fallback: move a blocking tableau card to an open column or stack to uncover a needed card
    const tabMove = findBestTableauMove(state);
    if (tabMove && tabMove.type === "move") {
      return {
        type: "move",
        source: tabMove.source,
        target: tabMove.target,
        card: tabMove.card
      };
    }

    // Check if any single card sits atop a card that can move directly to foundation
    for (let srcCol = 0; srcCol < 7; srcCol++) {
      const pile = state.tableau[srcCol];
      if (pile.length < 2) continue;
      for (let idx = pile.length - 1; idx >= 1; idx--) {
        if (!canCardMoveToFoundationIgnoreFace(state, pile[idx - 1])) continue;
        const moving = pile.slice(idx);
        if (!isValidTableauSequence(moving)) continue;
        for (let dstCol = 0; dstCol < 7; dstCol++) {
          if (dstCol === srcCol) continue;
          if (canMoveToTableau(moving, state.tableau[dstCol])) {
            return {
              type: "move",
              source: { type: "tableau", col: srcCol, index: idx },
              target: { type: "tableau", col: dstCol },
              card: pile[idx]
            };
          }
        }
      }
    }

    return null;
  }

  // Recovery helper: reshuffle unplayed cards (stock, waste, face-down tableau cards)
  // while keeping foundations and face-up tableau cards intact, and bring a helpful
  // playable card to the top of the stock! Never duplicates or drops cards.
  function applyRecoveryShuffle(state, rng) {
    if (!state || state.status !== "playing") {
      return { ok: false, movedCount: 0, mode: "none" };
    }

    const randomFn = typeof rng === "function" ? rng : Math.random;
    const pool = [];
    const faceDownSlots = [];

    while (state.stock.length > 0) {
      const c = state.stock.pop();
      c.faceUp = false;
      pool.push(c);
    }
    while (state.waste.length > 0) {
      const c = state.waste.pop();
      c.faceUp = false;
      pool.push(c);
    }
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      for (let i = 0; i < pile.length; i++) {
        if (!pile[i].faceUp) {
          pool.push(pile[i]);
          faceDownSlots.push({ col, index: i });
        }
      }
    }

    if (pool.length > 0) {
      const shuffled = shuffleDeck(pool, randomFn);

      // Put face-down slots back first (keeping all column heights consistent)
      for (let s = 0; s < faceDownSlots.length; s++) {
        const slot = faceDownSlots[s];
        const card = shuffled.pop();
        card.faceUp = false;
        state.tableau[slot.col][slot.index] = card;
      }

      // Remaining cards go into stock; bubble the most helpful playable card to the top!
      const newStock = shuffled.map((c) => {
        c.faceUp = false;
        return c;
      });

      let placedPlayable = false;
      if (newStock.length > 0) {
        let bestIdx = -1;
        let bestPriority = 0;
        for (let i = 0; i < newStock.length; i++) {
          const card = newStock[i];
          let priority = 0;
          if (canCardMoveToFoundationIgnoreFace(state, card)) {
            priority = 30 - card.rank; // Lowest rank foundation card first
          } else if (canCardPlayOnAnyTableau(state, card)) {
            priority = 10;
          }
          if (priority > bestPriority) {
            bestPriority = priority;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) {
          placedPlayable = true;
          if (bestIdx !== newStock.length - 1) {
            const picked = newStock.splice(bestIdx, 1)[0];
            newStock.push(picked);
          }
        }
        // Automatically flip the top card into waste so the player sees instant relief
        const top = newStock.pop();
        top.faceUp = true;
        state.waste.push(top);
      }

      state.stock = newStock;
      if (placedPlayable) {
        state.moves += 1;
        return { ok: true, movedCount: pool.length, mode: "stock_and_hidden" };
      }

      // If no playable card was in stock/waste (e.g., all buried face-down), also free
      // the lowest needed foundation card right below!
      const freedBelow = freeNextNeededFoundationCard(state);
      state.moves += 1;
      return {
        ok: true,
        movedCount: pool.length + (freedBelow ? 1 : 0),
        mode: freedBelow ? "stock_and_freed_card" : "stock_and_hidden"
      };
    }

    // Rare fallback: no stock, waste, or face-down cards left, yet tableau is blocked.
    if (freeNextNeededFoundationCard(state)) {
      state.moves += 1;
      return { ok: true, movedCount: 1, mode: "freed_foundation_card" };
    }

    return { ok: false, movedCount: 0, mode: "none" };
  }

  function freeNextNeededFoundationCard(state) {
    const candidates = [];
    for (let s = 0; s < SUITS.length; s++) {
      const suit = SUITS[s];
      const neededRank = state.foundations[suit].length + 1;
      if (neededRank <= 13) {
        candidates.push({ suit, rank: neededRank });
      }
    }
    candidates.sort((a, b) => a.rank - b.rank);

    for (let k = 0; k < candidates.length; k++) {
      const need = candidates[k];
      // Check tableau columns (face-down or buried face-up)
      for (let col = 0; col < 7; col++) {
        const pile = state.tableau[col];
        const idx = pile.findIndex((c) => c.suit === need.suit && c.rank === need.rank);
        if (idx >= 0 && (idx < pile.length - 1 || !pile[idx].faceUp)) {
          const card = pile.splice(idx, 1)[0];
          card.faceUp = true;
          pile.push(card);
          return true;
        }
      }
      // Check stock or waste (bring to top of waste face-up)
      const sIdx = state.stock.findIndex((c) => c.suit === need.suit && c.rank === need.rank);
      if (sIdx >= 0) {
        const card = state.stock.splice(sIdx, 1)[0];
        card.faceUp = true;
        state.waste.push(card);
        return true;
      }
      const wIdx = state.waste.findIndex((c) => c.suit === need.suit && c.rank === need.rank);
      if (wIdx >= 0 && wIdx < state.waste.length - 1) {
        const card = state.waste.splice(wIdx, 1)[0];
        card.faceUp = true;
        state.waste.push(card);
        return true;
      }
    }
    return false;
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

    function move(source, target) {
      if (!canExecuteMove(state, source, target)) {
        return { ok: false, reason: "invalid" };
      }
      const prev = snapshotState(state);
      const res = applyMove(state, source, target);
      if (res.ok) {
        history.push(prev); // Unlimited undo
      }
      return res;
    }

    function draw() {
      const prev = snapshotState(state);
      const res = drawStock(state);
      if (res.ok) {
        history.push(prev); // Unlimited undo
      }
      return res;
    }

    function recover(rng) {
      const prev = snapshotState(state);
      const res = applyRecoveryShuffle(state, rng);
      if (res.ok) {
        history.push(prev); // Even recovery shuffle can be undone!
      }
      return res;
    }

    function undo() {
      if (history.length === 0) return { ok: false };
      const prev = history.pop();
      state = restoreSnapshot(prev);
      return { ok: true, state };
    }

    function setDrawMode() {
      // Relaxing Easy Mode always draws 1 card at a time.
      if (state) state.drawCount = 1;
      if (initialSnapshot) initialSnapshot.drawCount = 1;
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
      recover,
      undo,
      setDrawMode,
      getState,
      getSnapshot,
      getInitialSnapshot,
      canUndo,
      getUndoCount,
      canMove: (source, target) => canExecuteMove(state, source, target),
      getMovableCards: (source) => getMovableCards(state, source),
      getValidTargets: (source) => getValidTargets(state, source),
      getPlayableSources: () => getPlayableSources(state),
      findBestFoundation: (card) => findBestFoundationSuitForCard(state, card),
      getFoundationMoves: (safeOnly) => getFoundationMoves(state, safeOnly),
      getNextEasyFoundationMove: (safeOnly) => getNextEasyFoundationMove(state, safeOnly),
      findHint: () => findHint(state),
      analyzeMoves: () => analyzeMoves(state),
      canAutoComplete: () => canAutoComplete(state),
      getNextAutoCompleteMove: () => getNextAutoCompleteMove(state),
      isWon: () => isGameWon(state),
      countAllCards: () => countAllCards(state),
      verifyIntegrity: () => verifyIntegrity(state)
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
    getValidTargets,
    getPlayableSources,
    findBestFoundationSuitForCard,
    getFoundationMoves,
    getNextEasyFoundationMove,
    canAutoComplete,
    getNextAutoCompleteMove,
    findHint,
    analyzeMoves,
    applyRecoveryShuffle,
    isGameWon,
    getAllCards,
    countAllCards,
    verifyIntegrity,
    formatCardName,
    formatCardAria,
    createEngine
  };
})(typeof window !== "undefined" ? window : globalThis);
