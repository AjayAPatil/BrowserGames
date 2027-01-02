/* ============================================================================
   Teen Patti (तीन पत्ती) — Independent Card Deck & Hand Ranking Engine
   Pure, reusable, zero-DOM module (CommonJS-compatible for automated tests).
   ============================================================================ */
(function (root, factory) {
  const config =
    (typeof require === "function" && typeof module === "object" && module.exports
      ? require("./config.js")
      : root && root.TeenPattiConfig) || null;
  const api = factory(config);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TeenPattiRules = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config) {
  "use strict";

  const SUITS = Config.SUITS;
  const RANKS = Config.RANKS;
  const RANK_VALUE = Config.RANK_VALUE;
  const HAND_CATEGORIES = Config.HAND_CATEGORIES;

  /**
   * Generates a uniform float in [0, 1). Uses Web Crypto when available for
   * strong randomness; falls back cleanly to Math.random (or injected rng).
   */
  function defaultRng() {
    const c = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    if (c && typeof c.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      c.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  }

  /**
   * Creates a standard 52-card deck with no jokers.
   */
  function createDeck() {
    const deck = [];
    for (let s = 0; s < SUITS.length; s++) {
      const suit = SUITS[s];
      for (let r = 0; r < RANKS.length; r++) {
        const rank = RANKS[r];
        deck.push({
          id: rank + "_" + suit,
          suit: suit,
          rank: rank,
          value: RANK_VALUE[rank]
        });
      }
    }
    return deck;
  }

  /**
   * Unbiased Fisher-Yates shuffle returning a new array.
   */
  function shuffleDeck(deck, rng) {
    const arr = deck.slice();
    const randomFn = typeof rng === "function" ? rng : defaultRng;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(randomFn() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Deals 3 cards round-robin to `playerCount` players from the top of `deck`.
   */
  function dealCards(deck, playerCount, cardsPerPlayer) {
    const count = Math.max(2, Math.min(6, Number(playerCount) || 2));
    const per = Number(cardsPerPlayer) || 3;
    if (!Array.isArray(deck) || deck.length < count * per) {
      throw new Error("Deck does not have enough cards to deal");
    }
    const hands = [];
    for (let p = 0; p < count; p++) {
      hands.push([]);
    }
    let idx = 0;
    for (let round = 0; round < per; round++) {
      for (let p = 0; p < count; p++) {
        hands[p].push(deck[idx++]);
      }
    }
    return {
      hands: hands,
      remaining: deck.slice(idx)
    };
  }

  /**
   * Verifies deck/hand integrity (no duplicate cards, valid suits/ranks).
   */
  function verifyNoDuplicates(hands) {
    const seen = new Set();
    const validSuits = new Set(SUITS);
    const validRanks = new Set(RANKS);
    for (let p = 0; p < hands.length; p++) {
      const hand = hands[p];
      if (!Array.isArray(hand)) {
        return { ok: false, error: "Player hand is not an array at index " + p };
      }
      for (let c = 0; c < hand.length; c++) {
        const card = hand[c];
        if (!card || !validSuits.has(card.suit) || !validRanks.has(card.rank)) {
          return { ok: false, error: "Invalid card encountered: " + JSON.stringify(card) };
        }
        const key = card.rank + "_" + card.suit;
        if (seen.has(key)) {
          return { ok: false, error: "Duplicate card dealt: " + key };
        }
        seen.add(key);
      }
    }
    return { ok: true, count: seen.size };
  }

  /**
   * Sorts a 3-card hand nicely for display (descending rank, then suit order).
   */
  function sortCards(cards) {
    if (!Array.isArray(cards)) return [];
    const suitOrder = { spades: 0, hearts: 1, diamonds: 2, clubs: 3 };
    return cards.slice().sort(function (a, b) {
      if (b.value !== a.value) return b.value - a.value;
      return (suitOrder[a.suit] || 0) - (suitOrder[b.suit] || 0);
    });
  }

  /**
   * Checks whether 3 sorted-descending values form a valid Teen Patti sequence.
   * Returns { isSequence: boolean, seqRank: number, isA23: boolean, isAKQ: boolean }.
   *
   * seqRank encodes exact relative sequence strength across all 12 sequences:
   *   In "a23-second" (default Indian Teen Patti):
   *     A-K-Q = 14, A-2-3 = 13.5, K-Q-J = 13, Q-J-10 = 12, ..., 4-3-2 = 4
   *   In "a23-highest":
   *     A-2-3 = 15, A-K-Q = 14, K-Q-J = 13, ..., 4-3-2 = 4
   *   In "a23-lowest":
   *     A-K-Q = 14, K-Q-J = 13, ..., 4-3-2 = 4, A-2-3 = 3
   * Note: K-A-2 and Q-K-A wrap-around runs are NOT valid sequences in Teen Patti.
   */
  function analyzeSequence(descValues, a23Rule) {
    const v0 = descValues[0];
    const v1 = descValues[1];
    const v2 = descValues[2];
    const rule = a23Rule || "a23-second";

    // A-2-3 => [14, 3, 2]
    if (v0 === 14 && v1 === 3 && v2 === 2) {
      let rankScore = 13.5;
      if (rule === "a23-highest") rankScore = 15;
      else if (rule === "a23-lowest") rankScore = 3;
      return { isSequence: true, seqRank: rankScore, isA23: true, isAKQ: false };
    }

    // Standard consecutive run (including A-K-Q => [14, 13, 12])
    if (v0 - v1 === 1 && v1 - v2 === 1) {
      return {
        isSequence: true,
        seqRank: v0,
        isA23: false,
        isAKQ: v0 === 14 && v1 === 13 && v2 === 12
      };
    }

    return { isSequence: false, seqRank: 0, isA23: false, isAKQ: false };
  }

  function rankLabel(val) {
    const map = { 14: "A", 13: "K", 12: "Q", 11: "J" };
    return map[val] || String(val);
  }

  /**
   * Evaluates a 3-card Teen Patti hand.
   * Returns a structured object with category, code, name, hindi, kickers
   * (comparable descending tuple), normalized strength (0..1), and summary.
   */
  function evaluateHand(cards, options) {
    if (!Array.isArray(cards) || cards.length !== 3) {
      throw new Error("Teen Patti hand evaluation requires exactly 3 cards");
    }
    const opts = options || {};
    const a23Rule = opts.a23Rule || "a23-second";

    const sorted = sortCards(cards);
    const vals = [sorted[0].value, sorted[1].value, sorted[2].value];
    const isFlush = sorted[0].suit === sorted[1].suit && sorted[1].suit === sorted[2].suit;
    const isTrail = vals[0] === vals[1] && vals[1] === vals[2];
    const seq = analyzeSequence(vals, a23Rule);

    let category;
    let kickers;
    let label;

    if (isTrail) {
      category = HAND_CATEGORIES.TRAIL;
      kickers = [vals[0]];
      label = "Trail of " + rankLabel(vals[0]) + "s";
    } else if (isFlush && seq.isSequence) {
      category = HAND_CATEGORIES.PURE_SEQUENCE;
      kickers = [seq.seqRank];
      label = seq.isA23
        ? "Pure Seq (A-2-3)"
        : "Pure Seq (" + rankLabel(vals[0]) + "-" + rankLabel(vals[1]) + "-" + rankLabel(vals[2]) + ")";
    } else if (seq.isSequence) {
      category = HAND_CATEGORIES.SEQUENCE;
      kickers = [seq.seqRank];
      label = seq.isA23
        ? "Sequence (A-2-3)"
        : "Sequence (" + rankLabel(vals[0]) + "-" + rankLabel(vals[1]) + "-" + rankLabel(vals[2]) + ")";
    } else if (isFlush) {
      category = HAND_CATEGORIES.COLOR;
      kickers = vals.slice();
      const suitName = Config.SUIT_INFO[sorted[0].suit].name;
      label = "Color (" + suitName + ", " + rankLabel(vals[0]) + " high)";
    } else if (vals[0] === vals[1] || vals[1] === vals[2]) {
      const pairVal = vals[0] === vals[1] ? vals[0] : vals[1];
      const kickerVal = vals[0] === vals[1] ? vals[2] : vals[0];
      category = HAND_CATEGORIES.PAIR;
      kickers = [pairVal, kickerVal];
      label = "Pair of " + rankLabel(pairVal) + "s (" + rankLabel(kickerVal) + " kicker)";
    } else {
      category = HAND_CATEGORIES.HIGH_CARD;
      kickers = vals.slice();
      label = "High Card (" + rankLabel(vals[0]) + "-" + rankLabel(vals[1]) + "-" + rankLabel(vals[2]) + ")";
    }

    const strength = computeNormalizedStrength(category.code, kickers);

    return {
      category: category.id,
      categoryCode: category.code,
      categoryName: category.name,
      categoryHindi: category.hindi,
      categoryShort: category.short,
      label: label,
      kickers: kickers,
      sortedCards: sorted,
      isA23: seq.isA23,
      isAKQ: seq.isAKQ,
      a23Rule: a23Rule,
      strength: strength
    };
  }

  /**
   * Computes a smooth 0..1 percentile-like strength score used by AI & Practice hints.
   * Monotonic with actual hand ranking across all categories and tie-breakers.
   */
  function computeNormalizedStrength(code, kickers) {
    if (code === 6) {
      // Trail: 0.94 -> 1.00
      return 0.94 + ((kickers[0] - 2) / 12) * 0.06;
    }
    if (code === 5) {
      // Pure Sequence: 0.86 -> 0.935
      return 0.86 + (Math.max(0, Math.min(12, kickers[0] - 3)) / 12) * 0.075;
    }
    if (code === 4) {
      // Sequence: 0.74 -> 0.855
      return 0.74 + (Math.max(0, Math.min(12, kickers[0] - 3)) / 12) * 0.115;
    }
    if (code === 3) {
      // Color (Flush): 0.60 -> 0.735
      const score = ((kickers[0] - 5) * 169 + (kickers[1] - 3) * 13 + (kickers[2] - 2)) / (9 * 169 + 10 * 13 + 9);
      return 0.60 + Math.max(0, Math.min(1, score)) * 0.135;
    }
    if (code === 2) {
      // Pair: 0.36 -> 0.595
      const pairNorm = ((kickers[0] - 2) * 13 + (kickers[1] - 2)) / (12 * 13 + 12);
      return 0.36 + Math.max(0, Math.min(1, pairNorm)) * 0.235;
    }
    // High Card: 0.02 -> 0.355
    const hiNorm = ((kickers[0] - 5) * 169 + (kickers[1] - 3) * 13 + (kickers[2] - 2)) / (9 * 169 + 10 * 13 + 9);
    return 0.02 + Math.max(0, Math.min(1, hiNorm)) * 0.335;
  }

  /**
   * Compares two evaluated hands OR two raw 3-card arrays.
   * Returns:
   *   > 0 if handA is stronger than handB
   *   < 0 if handB is stronger than handA
   *   0 if exact tie in rank and tie-breakers
   */
  function compareHands(handA, handB, options) {
    const evalA = Array.isArray(handA) ? evaluateHand(handA, options) : handA;
    const evalB = Array.isArray(handB) ? evaluateHand(handB, options) : handB;

    if (evalA.categoryCode !== evalB.categoryCode) {
      return evalA.categoryCode > evalB.categoryCode ? 1 : -1;
    }
    const len = Math.max(evalA.kickers.length, evalB.kickers.length);
    for (let i = 0; i < len; i++) {
      const ka = evalA.kickers[i] || 0;
      const kb = evalB.kickers[i] || 0;
      if (ka !== kb) {
        return ka > kb ? 1 : -1;
      }
    }
    return 0;
  }

  /**
   * Given a blind stake unit (`currentStake`), calculates exact legal amounts.
   * - Blind player: call = currentStake, raise = currentStake * 2
   * - Seen player:  call = currentStake * 2, raise = currentStake * 4
   */
  function getBetAmounts(currentStake, isSeen, maxBetLimit) {
    const stake = Math.max(1, Math.floor(Number(currentStake) || 1));
    const maxLimit = Number(maxBetLimit) > 0 ? Math.floor(Number(maxBetLimit)) : Infinity;
    const minCall = isSeen ? stake * 2 : stake;
    const raiseAmount = isSeen ? stake * 4 : stake * 2;
    const canRaise = raiseAmount <= maxLimit && raiseAmount > minCall;
    return {
      callAmount: minCall,
      raiseAmount: canRaise ? raiseAmount : minCall,
      canRaise: canRaise,
      nextStakeOnCall: stake,
      nextStakeOnRaise: canRaise ? stake * 2 : stake,
      maxBetLimit: maxLimit
    };
  }

  /**
   * Returns a concise, friendly explanation of a hand for Practice Mode.
   */
  function describeHandTip(evaluation) {
    if (!evaluation) return "";
    switch (evaluation.categoryCode) {
      case 6:
        return "Unbeatable powerhouse! A Trail is the strongest category in Teen Patti. Raise confidently or slow-play to build the pot.";
      case 5:
        return "Monster hand! Only a Trail or a higher Pure Sequence beats this. Stay in and extract value.";
      case 4:
        return "Very strong hand. A Sequence wins most showdowns—raise selectively unless multiple opponents keep escalating.";
      case 3:
        return "Solid hand (Color/Flush). Great for calling Chaal or requesting a Sideshow if the pot grows large.";
      case 2:
        return evaluation.kickers[0] >= 11
          ? "High Pair! Strong in head-to-head play. Consider a Sideshow to thin the field."
          : "Low-to-mid Pair. Worth defending moderately, but be cautious against repeated raises.";
      default:
        return evaluation.kickers[0] === 14
          ? "Ace High can beat bluffs or weak hands, especially early. Avoid paying huge raises with many players left."
          : "Weak High Card. Consider packing against big raises, or stay blind/bluff sparingly if stakes are low.";
    }
  }

  /**
   * Returns the complete hand-ranking reference table for Rules & Practice modal.
   */
  function getRankingGuide(a23Rule) {
    const seqEx = a23Rule === "a23-highest" ? "A\u2660 2\u2665 3\u2666 > A\u2660 K\u2665 Q\u2666" : a23Rule === "a23-lowest" ? "A\u2660 K\u2665 Q\u2666 > 4\u2660 3\u2665 2\u2666 > A\u2660 2\u2665 3\u2666" : "A\u2660 K\u2665 Q\u2666 > A\u2660 2\u2665 3\u2666 > K\u2660 Q\u2665 J\u2666";
    return [
      { rank: 1, name: "Trail / Three of a Kind", hindi: "ट्रेल", example: "A\u2660 A\u2665 A\u2666", desc: "Three cards of the same rank. Highest rank wins (AAA strongest, 222 lowest)." },
      { rank: 2, name: "Pure Sequence", hindi: "पक्की रन", example: "A\u2660 K\u2660 Q\u2660", desc: "Three consecutive cards of the same suit. Follows selected A-2-3 rule." },
      { rank: 3, name: "Sequence / Run", hindi: "रन", example: "A\u2660 K\u2665 Q\u2666", desc: "Three consecutive cards of mixed suits. " + seqEx + "." },
      { rank: 4, name: "Color / Flush", hindi: "कलर", example: "A\u2660 J\u2660 7\u2660", desc: "Three cards of the same suit, not consecutive. Highest card breaks ties." },
      { rank: 5, name: "Pair", hindi: "जोड़ी", example: "K\u2660 K\u2665 7\u2666", desc: "Two cards of the same rank. Higher pair wins; third card breaks ties." },
      { rank: 6, name: "High Card", hindi: "हाई कार्ड", example: "A\u2660 J\u2665 8\u2666", desc: "No pair, flush, or sequence. Compare highest card, then second, then third." }
    ];
  }

  return Object.freeze({
    createDeck,
    shuffleDeck,
    dealCards,
    verifyNoDuplicates,
    sortCards,
    analyzeSequence,
    evaluateHand,
    compareHands,
    getBetAmounts,
    describeHandTip,
    getRankingGuide
  });
});
