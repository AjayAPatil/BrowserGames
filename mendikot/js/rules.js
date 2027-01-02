/* ============================================================================
   Mendikot — Configurable Rules Engine
   Pure, deterministic helpers for deck creation, shuffling, dealing, sorting,
   legal-move validation, trump resolution, trick winner calculation, and
   round scoring/victory detection.
   ============================================================================ */
(function (root, factory) {
  const cfg =
    typeof module === "object" && module.exports
      ? require("./config.js")
      : root.MendikotConfig;
  const api = factory(cfg);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MendikotRules = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config) {
  "use strict";

  const { SUITS, SUIT_INFO, RANKS, RANK_VALUE, SEAT_TEAMS, RULESETS, WIN_MODES } = Config;

  function cardId(suit, rank) {
    return `${rank}_${suit}`;
  }

  function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({
          id: cardId(suit, rank),
          suit,
          rank,
          value: RANK_VALUE[rank],
          isTen: rank === "10"
        });
      }
    }
    return deck;
  }

  function shuffleDeck(deck, rng) {
    const copy = deck.slice();
    const randomFn = typeof rng === "function" ? rng : Math.random;
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(randomFn() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function dealHands(shuffledDeck) {
    if (!Array.isArray(shuffledDeck) || shuffledDeck.length !== 52) {
      throw new Error("Mendikot requires a standard 52-card deck.");
    }
    const hands = [[], [], [], []];
    for (let i = 0; i < 52; i++) {
      hands[i % 4].push(shuffledDeck[i]);
    }
    return hands;
  }

  function sortHand(hand, sortOrder) {
    const copy = hand.slice();
    const mode = sortOrder || "suit-desc";
    copy.sort((a, b) => {
      if (mode === "rank-desc") {
        if (b.value !== a.value) return b.value - a.value;
        return SUIT_INFO[a.suit].order - SUIT_INFO[b.suit].order;
      }
      if (mode === "rank-asc") {
        if (a.value !== b.value) return a.value - b.value;
        return SUIT_INFO[a.suit].order - SUIT_INFO[b.suit].order;
      }
      if (mode === "suit-asc") {
        if (SUIT_INFO[a.suit].order !== SUIT_INFO[b.suit].order) {
          return SUIT_INFO[a.suit].order - SUIT_INFO[b.suit].order;
        }
        return a.value - b.value;
      }
      // Default: "suit-desc" (alternating visual clarity: spades, hearts, clubs, diamonds)
      if (SUIT_INFO[a.suit].order !== SUIT_INFO[b.suit].order) {
        return SUIT_INFO[a.suit].order - SUIT_INFO[b.suit].order;
      }
      return b.value - a.value;
    });
    return copy;
  }

  function resolveRuleset(rulesetId, overrides) {
    const base = RULESETS[rulesetId] || RULESETS["cut-trump"];
    const ov = overrides && typeof overrides === "object" ? overrides : {};
    const winModeId = WIN_MODES[ov.winModeId] ? ov.winModeId : base.winMode;
    return {
      ...base,
      winMode: winModeId,
      endOnFourTens: typeof ov.endOnFourTens === "boolean" ? ov.endOnFourTens : base.endOnFourTens,
      trumpActiveOnFirstCut:
        typeof ov.trumpActiveOnFirstCut === "boolean"
          ? ov.trumpActiveOnFirstCut
          : base.trumpActiveOnFirstCut
    };
  }

  function getTeam(seat) {
    return SEAT_TEAMS[seat];
  }

  function getPartner(seat) {
    return (seat + 2) % 4;
  }

  function nextSeat(seat) {
    return (seat + 1) % 4;
  }

  function getLedSuit(currentTrick) {
    if (!Array.isArray(currentTrick) || currentTrick.length === 0) return null;
    return currentTrick[0].card.suit;
  }

  /**
   * Returns all legal cards a player may play given their hand and the current trick.
   * Follow-suit rule: if leading, any card is legal. If following, must play the led suit
   * when holding at least one card of that suit; otherwise any card in hand is legal.
   */
  function getLegalCards(hand, currentTrick) {
    if (!Array.isArray(hand) || hand.length === 0) return [];
    const ledSuit = getLedSuit(currentTrick);
    if (!ledSuit) return hand.slice();
    const matching = hand.filter((c) => c.suit === ledSuit);
    return matching.length > 0 ? matching : hand.slice();
  }

  function isLegalPlay(hand, card, currentTrick) {
    if (!card) return false;
    const legal = getLegalCards(hand, currentTrick);
    return legal.some((c) => c.id === card.id);
  }

  function validatePlayReason(hand, card, currentTrick) {
    if (!card) return "Select a card first.";
    if (!hand.some((c) => c.id === card.id)) return "That card is not in your hand.";
    const ledSuit = getLedSuit(currentTrick);
    if (ledSuit && card.suit !== ledSuit && hand.some((c) => c.suit === ledSuit)) {
      const info = SUIT_INFO[ledSuit];
      return `You must follow suit: play a ${info.name} (${info.symbol}) card.`;
    }
    return null;
  }

  /**
   * Determines whether a play changes trump state under the active ruleset.
   * Returns { trumpSuit, trumpRevealed, becameTrump, event }
   */
  function evaluateTrumpOnPlay(state, playCard, currentTrick) {
    const ruleset = state.ruleset;
    let trumpSuit = state.trumpSuit || null;
    let trumpRevealed = Boolean(state.trumpRevealed);
    let becameTrump = false;
    let event = null;

    if (ruleset.trumpMode === "none") {
      return { trumpSuit: null, trumpRevealed: false, becameTrump: false, event: null };
    }

    if (ruleset.trumpMode === "fixed") {
      return { trumpSuit, trumpRevealed: true, becameTrump: false, event: null };
    }

    const ledSuit = getLedSuit(currentTrick);
    if (!ledSuit || playCard.suit === ledSuit) {
      return { trumpSuit, trumpRevealed, becameTrump: false, event: null };
    }

    // Player is void in led suit and played an off-suit card!
    if (ruleset.trumpMode === "cut" && !trumpSuit) {
      trumpSuit = playCard.suit;
      trumpRevealed = true;
      becameTrump = true;
      event = "cut-trump-set";
      return { trumpSuit, trumpRevealed, becameTrump, event };
    }

    // In hidden trump mode, reveal happens explicitly via revealTrump() OR automatically
    // if the player who is void plays the action flag (handled by engine).
    return { trumpSuit, trumpRevealed, becameTrump: false, event: null };
  }

  /**
   * Determines the winning entry of a trick (partial or full).
   * Respects led suit and active trump suit (if revealed and active for this trick).
   */
  function resolveTrickWinner(trick, activeTrumpSuit) {
    if (!Array.isArray(trick) || trick.length === 0) return null;
    const ledSuit = trick[0].card.suit;
    const trump = activeTrumpSuit || null;

    let best = trick[0];
    for (let i = 1; i < trick.length; i++) {
      const challenger = trick[i];
      const bestIsTrump = trump && best.card.suit === trump;
      const chalIsTrump = trump && challenger.card.suit === trump;

      if (chalIsTrump && !bestIsTrump) {
        best = challenger;
      } else if (chalIsTrump && bestIsTrump) {
        if (challenger.card.value > best.card.value) {
          best = challenger;
        }
      } else if (!chalIsTrump && !bestIsTrump) {
        const chalFollows = challenger.card.suit === ledSuit;
        const bestFollows = best.card.suit === ledSuit;
        if (chalFollows && !bestFollows) {
          best = challenger;
        } else if (chalFollows && bestFollows && challenger.card.value > best.card.value) {
          best = challenger;
        }
      }
    }
    return best;
  }

  function extractTens(trick) {
    return trick.filter((entry) => entry.card.isTen).map((entry) => entry.card);
  }

  /**
   * Evaluates whether the round has ended early (all 4 tens captured) or at 13 tricks,
   * and returns the outcome object.
   */
  function evaluateRoundOutcome(tensCaptured, tricksWon, ruleset, totalTricksPlayed) {
    const tensA = tensCaptured.A.length;
    const tensB = tensCaptured.B.length;
    const tricksA = tricksWon.A;
    const tricksB = tricksWon.B;
    const mode = ruleset.winMode || "four-tens-or-majority";

    const roundComplete = totalTricksPlayed >= 13;
    const earlyMendikot =
      ruleset.endOnFourTens &&
      mode !== "tens-and-tricks-points" &&
      (tensA === 4 || tensB === 4);

    if (!roundComplete && !earlyMendikot) {
      return { finished: false };
    }

    const scoreA = tensA * 10 + tricksA + (tensA === 4 ? 20 : 0);
    const scoreB = tensB * 10 + tricksB + (tensB === 4 ? 20 : 0);

    let winner = null; // "A" | "B" | "draw"
    let resultType = "win"; // "black-coat" | "mendikot" | "tens-win" | "tricks-win" | "points-win" | "draw"
    let headline = "";
    let detail = "";

    if (mode === "exact-four-tens") {
      if (tensA === 4) {
        winner = "A";
        resultType = tricksA === 13 ? "black-coat" : "mendikot";
        headline = resultType === "black-coat" ? "Team A — Black Coat! (13–0)" : "Team A Wins Mendikot!";
        detail = `Captured all 4 tens (${tricksA} tricks won).`;
      } else if (tensB === 4) {
        winner = "B";
        resultType = tricksB === 13 ? "black-coat" : "mendikot";
        headline = resultType === "black-coat" ? "Team B — Black Coat! (13–0)" : "Team B Wins Mendikot!";
        detail = `Captured all 4 tens (${tricksB} tricks won).`;
      } else {
        winner = "draw";
        resultType = "draw";
        headline = "Round Drawn";
        detail = `Neither team captured all 4 tens (Team A: ${tensA}, Team B: ${tensB}).`;
      }
    } else if (mode === "tens-and-tricks-points") {
      if (scoreA > scoreB) {
        winner = "A";
        resultType = tensA === 4 ? "mendikot" : "points-win";
        headline = tensA === 4 ? "Team A Wins Mendikot!" : "Team A Wins on Points!";
      } else if (scoreB > scoreA) {
        winner = "B";
        resultType = tensB === 4 ? "mendikot" : "points-win";
        headline = tensB === 4 ? "Team B Wins Mendikot!" : "Team B Wins on Points!";
      } else {
        winner = "draw";
        resultType = "draw";
        headline = "Round Tied on Points";
      }
      detail = `Points: Team A ${scoreA} vs Team B ${scoreB} (10s: ${tensA}–${tensB}, Tricks: ${tricksA}–${tricksB}).`;
    } else {
      // Classic: "four-tens-or-majority"
      if (tensA === 4) {
        winner = "A";
        resultType = tricksA === 13 ? "black-coat" : "mendikot";
        headline = resultType === "black-coat" ? "Team A — Super Mendikot!" : "Team A Wins Mendikot!";
        detail = earlyMendikot && !roundComplete
          ? `Captured all four 10s in ${totalTricksPlayed} tricks!`
          : `Captured all four 10s (${tricksA}–${tricksB} tricks)!`;
      } else if (tensB === 4) {
        winner = "B";
        resultType = tricksB === 13 ? "black-coat" : "mendikot";
        headline = resultType === "black-coat" ? "Team B — Super Mendikot!" : "Team B Wins Mendikot!";
        detail = earlyMendikot && !roundComplete
          ? `Captured all four 10s in ${totalTricksPlayed} tricks!`
          : `Captured all four 10s (${tricksB}–${tricksA} tricks)!`;
      } else if (tensA > tensB) {
        winner = "A";
        resultType = "tens-win";
        headline = "Team A Wins!";
        detail = `More 10s captured: ${tensA}–${tensB} (Tricks: ${tricksA}–${tricksB}).`;
      } else if (tensB > tensA) {
        winner = "B";
        resultType = "tens-win";
        headline = "Team B Wins!";
        detail = `More 10s captured: ${tensB}–${tensA} (Tricks: ${tricksB}–${tricksA}).`;
      } else if (tricksA > tricksB) {
        winner = "A";
        resultType = "tricks-win";
        headline = "Team A Wins on Tricks!";
        detail = `Tied 2–2 on 10s. Tie-breaker tricks: ${tricksA}–${tricksB}.`;
      } else if (tricksB > tricksA) {
        winner = "B";
        resultType = "tricks-win";
        headline = "Team B Wins on Tricks!";
        detail = `Tied 2–2 on 10s. Tie-breaker tricks: ${tricksB}–${tricksA}.`;
      } else {
        winner = "draw";
        resultType = "draw";
        headline = "Round Drawn!";
        detail = `Tied on both 10s (${tensA}–${tensB}) and tricks (${tricksA}–${tricksB}).`;
      }
    }

    return {
      finished: true,
      earlyMendikot: Boolean(earlyMendikot && !roundComplete),
      winner,
      resultType,
      headline,
      detail,
      tensA,
      tensB,
      tricksA,
      tricksB,
      scoreA,
      scoreB,
      totalTricksPlayed
    };
  }

  function verifyDeckIntegrity(hands) {
    if (!Array.isArray(hands) || hands.length !== 4) return { ok: false, error: "Expected 4 hands" };
    const seen = new Set();
    for (let s = 0; s < 4; s++) {
      if (!Array.isArray(hands[s]) || hands[s].length !== 13) {
        return { ok: false, error: `Seat ${s} has ${hands[s] ? hands[s].length : 0} cards (expected 13)` };
      }
      for (const c of hands[s]) {
        if (seen.has(c.id)) return { ok: false, error: `Duplicate card ${c.id}` };
        seen.add(c.id);
      }
    }
    if (seen.size !== 52) return { ok: false, error: `Expected 52 unique cards, got ${seen.size}` };
    return { ok: true, error: null };
  }

  return Object.freeze({
    cardId,
    createDeck,
    shuffleDeck,
    dealHands,
    sortHand,
    resolveRuleset,
    getTeam,
    getPartner,
    nextSeat,
    getLedSuit,
    getLegalCards,
    isLegalPlay,
    validatePlayReason,
    evaluateTrumpOnPlay,
    resolveTrickWinner,
    extractTens,
    evaluateRoundOutcome,
    verifyDeckIntegrity
  });
});
