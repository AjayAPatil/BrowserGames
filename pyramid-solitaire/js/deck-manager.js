/* ============================================================================
   Pyramid Solitaire — Deck Manager
   Standard 52-card deck creation (no jokers), value mapping (A=1..K=13),
   Fisher-Yates shuffle, deterministic seeded PRNG, and integrity verification.
   Zero DOM dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const SUITS = ["hearts", "diamonds", "clubs", "spades"];
  const SUIT_META = {
    hearts: { symbol: "\u2665", color: "red", label: "Hearts", short: "H" },
    diamonds: { symbol: "\u2666", color: "red", label: "Diamonds", short: "D" },
    clubs: { symbol: "\u2663", color: "black", label: "Clubs", short: "C" },
    spades: { symbol: "\u2660", color: "black", label: "Spades", short: "S" }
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

  const RANK_NAMES = {
    1: "Ace",
    2: "2",
    3: "3",
    4: "4",
    5: "5",
    6: "6",
    7: "7",
    8: "8",
    9: "9",
    10: "10",
    11: "Jack",
    12: "Queen",
    13: "King"
  };

  const PYRAMID_ROWS = 7;
  const PYRAMID_CARD_COUNT = 28; // 1 + 2 + 3 + 4 + 5 + 6 + 7
  const STOCK_CARD_COUNT = 24;   // 52 - 28
  const TARGET_SUM = 13;

  function getCardValue(cardOrRank) {
    const rank = typeof cardOrRank === "object" && cardOrRank !== null
      ? Number(cardOrRank.rank)
      : Number(cardOrRank);
    if (!Number.isInteger(rank) || rank < 1 || rank > 13) return 0;
    return rank;
  }

  function createCard(suit, rank, faceUp) {
    if (!SUIT_META[suit]) throw new Error("Invalid suit: " + suit);
    const r = Number(rank);
    if (!Number.isInteger(r) || r < 1 || r > 13) {
      throw new Error("Invalid rank: " + rank);
    }
    const meta = SUIT_META[suit];
    return {
      id: meta.short + r,
      suit: suit,
      rank: r,
      value: r,
      color: meta.color,
      faceUp: Boolean(faceUp)
    };
  }

  function cloneCard(card) {
    if (!card) return null;
    return {
      id: card.id,
      suit: card.suit,
      rank: card.rank,
      value: getCardValue(card.rank),
      color: card.color || (SUIT_META[card.suit] ? SUIT_META[card.suit].color : "black"),
      faceUp: Boolean(card.faceUp)
    };
  }

  function createDeck(faceUp) {
    const deck = [];
    for (let s = 0; s < SUITS.length; s++) {
      const suit = SUITS[s];
      for (let rank = 1; rank <= 13; rank++) {
        deck.push(createCard(suit, rank, Boolean(faceUp)));
      }
    }
    return deck;
  }

  /**
   * Deterministic Mulberry32 PRNG for reproducible deals & 50 curated levels.
   */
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

  function dealPyramid(deck) {
    if (!Array.isArray(deck) || deck.length !== 52) {
      throw new Error("Pyramid Solitaire requires a standard 52-card deck.");
    }
    const pyramid = [];
    let cursor = 0;
    for (let r = 0; r < PYRAMID_ROWS; r++) {
      const row = [];
      for (let c = 0; c <= r; c++) {
        const card = cloneCard(deck[cursor++]);
        card.faceUp = true;
        row.push({
          row: r,
          col: c,
          card: card,
          removed: false
        });
      }
      pyramid.push(row);
    }
    const stock = deck.slice(cursor).map((c) => {
      const copy = cloneCard(c);
      copy.faceUp = false;
      return copy;
    });
    return {
      pyramid: pyramid,
      stock: stock,
      waste: []
    };
  }

  function verifyDeck(deck) {
    if (!Array.isArray(deck)) return { ok: false, count: 0, unique: 0, error: "Deck is not an array" };
    const seen = new Set();
    let validValues = true;
    for (let i = 0; i < deck.length; i++) {
      const c = deck[i];
      if (!c || !SUIT_META[c.suit] || !Number.isInteger(c.rank) || c.rank < 1 || c.rank > 13) {
        validValues = false;
        continue;
      }
      if (getCardValue(c) !== c.rank) validValues = false;
      seen.add(c.id);
    }
    const ok = deck.length === 52 && seen.size === 52 && validValues;
    return {
      ok: ok,
      count: deck.length,
      unique: seen.size,
      validValues: validValues,
      error: ok ? null : "Expected 52 unique standard cards with valid values 1-13."
    };
  }

  function verifyGameStateIntegrity(state) {
    if (!state || !Array.isArray(state.pyramid)) {
      return { ok: false, count: 0, unique: 0, error: "Invalid state" };
    }
    const duplicates = [];
    const activeIds = new Set();
    const removedPyramidIds = new Set();
    let pyramidSlots = 0;
    let pyramidRemaining = 0;
    let activeTotal = 0;

    function addActive(card) {
      if (!card) return;
      activeTotal++;
      if (activeIds.has(card.id)) duplicates.push(card.id);
      activeIds.add(card.id);
    }

    for (let r = 0; r < state.pyramid.length; r++) {
      const row = state.pyramid[r];
      if (!Array.isArray(row) || row.length !== r + 1) {
        return { ok: false, count: 0, unique: 0, error: "Invalid pyramid row " + r };
      }
      for (let c = 0; c < row.length; c++) {
        pyramidSlots++;
        const slot = row[c];
        if (!slot || !slot.card) {
          return { ok: false, count: 0, unique: 0, error: "Missing card at " + r + "," + c };
        }
        if (slot.removed) {
          if (removedPyramidIds.has(slot.card.id)) duplicates.push(slot.card.id);
          removedPyramidIds.add(slot.card.id);
        } else {
          pyramidRemaining++;
          addActive(slot.card);
        }
      }
    }

    const stock = Array.isArray(state.stock) ? state.stock : [];
    const waste = Array.isArray(state.waste) ? state.waste : [];
    const removed = Array.isArray(state.removed) ? state.removed : [];

    for (let i = 0; i < stock.length; i++) addActive(stock[i]);
    for (let i = 0; i < waste.length; i++) addActive(waste[i]);

    const removedSet = new Set();
    for (let i = 0; i < removed.length; i++) {
      const id = removed[i].id;
      if (activeIds.has(id) || removedSet.has(id)) {
        duplicates.push(id);
      }
      removedSet.add(id);
    }
    // Every removed pyramid card must also not be active
    removedPyramidIds.forEach((id) => {
      if (activeIds.has(id)) duplicates.push(id);
      removedSet.add(id);
    });

    const uniqueTotal = activeIds.size + removedSet.size;
    const allOk = pyramidSlots === PYRAMID_CARD_COUNT &&
      activeTotal === activeIds.size &&
      uniqueTotal === 52 &&
      duplicates.length === 0;

    return {
      ok: allOk,
      count: uniqueTotal,
      unique: uniqueTotal,
      pyramidSlots: pyramidSlots,
      pyramidRemaining: pyramidRemaining,
      stockCount: stock.length,
      wasteCount: waste.length,
      removedCount: removedSet.size,
      duplicates: duplicates,
      error: allOk ? null : "Card integrity mismatch"
    };
  }

  const api = {
    SUITS: SUITS,
    SUIT_META: SUIT_META,
    RANK_LABELS: RANK_LABELS,
    RANK_NAMES: RANK_NAMES,
    PYRAMID_ROWS: PYRAMID_ROWS,
    PYRAMID_CARD_COUNT: PYRAMID_CARD_COUNT,
    STOCK_CARD_COUNT: STOCK_CARD_COUNT,
    TARGET_SUM: TARGET_SUM,
    getCardValue: getCardValue,
    createCard: createCard,
    cloneCard: cloneCard,
    createDeck: createDeck,
    createSeededRng: createSeededRng,
    shuffleDeck: shuffleDeck,
    dealPyramid: dealPyramid,
    verifyDeck: verifyDeck,
    verifyGameStateIntegrity: verifyGameStateIntegrity
  };

  root.PyramidDeckManager = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
