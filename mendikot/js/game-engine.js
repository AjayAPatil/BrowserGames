/* ============================================================================
   Mendikot — Core Game State Machine & Controller Engine
   Manages dealing, turns, public views for fair AI, trump selection/reveal,
   pass-and-play turn privacy, trick resolution, scoring, history, & restarts.
   ============================================================================ */
(function (root, factory) {
  const cfg =
    typeof module === "object" && module.exports
      ? require("./config.js")
      : root.MendikotConfig;
  const rules =
    typeof module === "object" && module.exports
      ? require("./rules.js")
      : root.MendikotRules;
  const api = factory(cfg, rules);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MendikotEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config, Rules) {
  "use strict";

  const { SEATS, SEAT_TEAMS, DEFAULT_PLAYER_NAMES, DEFAULT_LOCAL_NAMES, SUITS } = Config;

  function buildPlayerMeta(settings) {
    const mode = settings.mode || "ai";
    const names = Array.isArray(settings.playerNames) ? settings.playerNames : DEFAULT_PLAYER_NAMES;
    const isLocal = mode === "local";
    const humanCount = isLocal ? Math.min(4, Math.max(2, Number(settings.localHumanCount) || 2)) : 1;

    // Decide which seats are human-controlled
    const humanSeats = new Set([0]);
    if (isLocal) {
      if (humanCount === 2) {
        if (settings.localPairMode === "partners") humanSeats.add(2);
        else humanSeats.add(1);
      } else if (humanCount === 3) {
        humanSeats.add(1);
        humanSeats.add(2);
      } else {
        humanSeats.add(1);
        humanSeats.add(2);
        humanSeats.add(3);
      }
    }

    return SEATS.map((seat) => {
      const isHuman = humanSeats.has(seat);
      const fallback = isLocal
        ? (isHuman ? DEFAULT_LOCAL_NAMES[seat] : `${DEFAULT_PLAYER_NAMES[seat]} (AI)`)
        : DEFAULT_PLAYER_NAMES[seat];
      const rawName = typeof names[seat] === "string" ? names[seat].trim() : "";
      const name = rawName ? rawName.slice(0, 18) : fallback;
      return {
        seat,
        team: SEAT_TEAMS[seat],
        name,
        isHuman,
        avatar: Config.AVATARS[seat]
      };
    });
  }

  function createGameState(settings, options) {
    const opts = options || {};
    const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
    const ruleset = Rules.resolveRuleset(settings.rulesetId, {
      winModeId: settings.winModeId,
      endOnFourTens: settings.endOnFourTens
    });

    const players = buildPlayerMeta(settings);
    const shuffled = Rules.shuffleDeck(Rules.createDeck(), rng);
    const dealt = Rules.dealHands(shuffled);

    // Sort hands initially for human convenience
    const hands = dealt.map((hand) => Rules.sortHand(hand, settings.sortOrder));

    // Determine dealer & first leader (clockwise from dealer)
    const dealerSeat = typeof opts.dealerSeat === "number" ? ((opts.dealerSeat % 4) + 4) % 4 : 3;
    const leadSeat = Rules.nextSeat(dealerSeat); // Seat 0 (South) leads round 1 by default!

    let trumpSuit = null;
    let trumpRevealed = false;
    let trumpSelectorSeat = null;
    let phase = "playing"; // "select-trump" | "playing" | "trick-complete" | "pass-curtain" | "round-over"

    if (ruleset.trumpMode === "fixed") {
      const chosen =
        settings.fixedTrumpSuit && SUITS.includes(settings.fixedTrumpSuit)
          ? settings.fixedTrumpSuit
          : SUITS[Math.floor(rng() * SUITS.length)];
      trumpSuit = chosen;
      trumpRevealed = true;
      trumpSelectorSeat = leadSeat;
    } else if (ruleset.trumpMode === "hidden") {
      trumpSelectorSeat = leadSeat;
      trumpRevealed = false;
      trumpSuit = null;
      phase = "select-trump";
    }

    const state = {
      roundNumber: typeof opts.roundNumber === "number" ? opts.roundNumber : 1,
      mode: settings.mode || "ai",
      difficulty: settings.difficulty || "medium",
      ruleset,
      players,
      hands,
      dealerSeat,
      leadSeat,
      currentSeat: leadSeat,
      phase,
      trumpSuit,
      trumpRevealed,
      trumpSelectorSeat,
      trumpSetInCurrentTrick: false,
      currentTrick: [],
      completedTricks: [],
      tensCaptured: { A: [], B: [] },
      tricksWon: { A: 0, B: 0 },
      voidSuitsBySeat: [[], [], [], []], // Strictly inferred from public plays!
      lastTrickResult: null,
      outcome: null,
      eventsLog: [],
      pendingPassSeat: null
    };

    // Pass-and-play privacy curtain if starting with select-trump for a human when multiple humans exist
    const humanPlayers = players.filter((p) => p.isHuman);
    if (state.mode === "local" && humanPlayers.length > 1 && state.players[leadSeat].isHuman) {
      state.pendingPassSeat = leadSeat;
      state.phase = "pass-curtain";
    }

    return state;
  }

  function getActiveTrumpForTrick(state) {
    if (!state.trumpRevealed || !state.trumpSuit) return null;
    // Respect rule toggle if cut-trump should only activate next trick
    if (
      state.ruleset.trumpMode === "cut" &&
      state.trumpSetInCurrentTrick &&
      !state.ruleset.trumpActiveOnFirstCut
    ) {
      return null;
    }
    return state.trumpSuit;
  }

  /**
   * Builds a strictly PUBLIC snapshot for an AI player or hint engine.
   * Contains NO other players' hands!
   */
  function buildPublicView(state, requestingSeat) {
    return {
      ruleset: { ...state.ruleset },
      currentTrick: state.currentTrick.map((e) => ({ seat: e.seat, card: { ...e.card } })),
      completedTricks: state.completedTricks.map((t) => ({
        leadSeat: t.leadSeat,
        winnerSeat: t.winnerSeat,
        winnerTeam: t.winnerTeam,
        activeTrump: t.activeTrump,
        cards: t.cards.map((e) => ({ seat: e.seat, card: { ...e.card } }))
      })),
      trumpSuit: state.trumpRevealed ? state.trumpSuit : null,
      trumpRevealed: Boolean(state.trumpRevealed),
      trumpSelectorSeat: state.trumpSelectorSeat,
      secretTrumpSuitKnownToSelf:
        !state.trumpRevealed && state.trumpSelectorSeat === requestingSeat
          ? state.trumpSuit
          : null,
      leadSeat: state.leadSeat,
      handCounts: state.hands.map((h) => h.length),
      tensCaptured: {
        A: state.tensCaptured.A.map((c) => ({ ...c })),
        B: state.tensCaptured.B.map((c) => ({ ...c }))
      },
      tricksWon: { A: state.tricksWon.A, B: state.tricksWon.B },
      voidSuitsBySeat: state.voidSuitsBySeat.map((arr) => arr.slice())
    };
  }

  function setHiddenTrump(state, seat, suit) {
    if (state.ruleset.trumpMode !== "hidden") {
      return { ok: false, error: "Hidden trump selection is only available in Band Hukam mode." };
    }
    if (seat !== state.trumpSelectorSeat) {
      return { ok: false, error: "Only the trump selector can choose the hidden trump." };
    }
    if (!SUITS.includes(suit)) {
      return { ok: false, error: "Invalid trump suit." };
    }
    state.trumpSuit = suit;
    state.trumpRevealed = false;
    state.phase = "playing";
    state.eventsLog.push({
      type: "hidden-trump-chosen",
      seat,
      message: `${state.players[seat].name} placed a secret trump face-down.`
    });
    return { ok: true };
  }

  function canRevealTrump(state, seat) {
    if (state.ruleset.trumpMode !== "hidden") return false;
    if (state.trumpRevealed || !state.trumpSuit) return false;
    if (state.phase !== "playing" || state.currentSeat !== seat) return false;
    const ledSuit = Rules.getLedSuit(state.currentTrick);
    if (!ledSuit) return false;
    const hand = state.hands[seat];
    return !hand.some((c) => c.suit === ledSuit);
  }

  function revealHiddenTrump(state, seat) {
    if (!canRevealTrump(state, seat)) {
      return { ok: false, error: "You can only reveal trump when you cannot follow the led suit." };
    }
    state.trumpRevealed = true;
    state.trumpSetInCurrentTrick = true;
    state.eventsLog.push({
      type: "trump-revealed",
      seat,
      suit: state.trumpSuit,
      message: `${state.players[seat].name} revealed trump: ${Config.SUIT_INFO[state.trumpSuit].name} (${Config.SUIT_INFO[state.trumpSuit].symbol})!`
    });
    return { ok: true, suit: state.trumpSuit };
  }

  function playCard(state, seat, cardId) {
    if (state.phase !== "playing") {
      return { ok: false, error: "Wait for the current action to finish." };
    }
    if (seat !== state.currentSeat) {
      return { ok: false, error: `It is ${state.players[state.currentSeat].name}'s turn.` };
    }
    const hand = state.hands[seat];
    const cardIdx = hand.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) {
      return { ok: false, error: "That card is not in your hand." };
    }
    const card = hand[cardIdx];
    const invalidMsg = Rules.validatePlayReason(hand, card, state.currentTrick);
    if (invalidMsg) {
      return { ok: false, error: invalidMsg };
    }

    // Track public void inference whenever a player fails to follow the led suit
    const ledSuit = Rules.getLedSuit(state.currentTrick);
    if (ledSuit && card.suit !== ledSuit) {
      if (!state.voidSuitsBySeat[seat].includes(ledSuit)) {
        state.voidSuitsBySeat[seat].push(ledSuit);
      }
    }

    // Check trump creation (Cut Hukam)
    const trumpUpdate = Rules.evaluateTrumpOnPlay(state, card, state.currentTrick);
    let trumpEvent = null;
    if (trumpUpdate.becameTrump) {
      state.trumpSuit = trumpUpdate.trumpSuit;
      state.trumpRevealed = trumpUpdate.trumpRevealed;
      state.trumpSetInCurrentTrick = true;
      trumpEvent = {
        type: "cut-trump-set",
        seat,
        suit: trumpUpdate.trumpSuit
      };
      state.eventsLog.push({
        type: "cut-trump-set",
        seat,
        suit: trumpUpdate.trumpSuit,
        message: `${state.players[seat].name} cut with ${Config.SUIT_INFO[trumpUpdate.trumpSuit].name} (${Config.SUIT_INFO[trumpUpdate.trumpSuit].symbol}) — now Trump!`
      });
    }

    // Remove card from hand & place on trick table
    hand.splice(cardIdx, 1);
    const entry = { seat, card };
    state.currentTrick.push(entry);

    // Check if trick is complete (4 cards played)
    if (state.currentTrick.length === 4) {
      const activeTrump = getActiveTrumpForTrick(state);
      const winnerEntry = Rules.resolveTrickWinner(state.currentTrick, activeTrump);
      const winnerSeat = winnerEntry.seat;
      const winnerTeam = Rules.getTeam(winnerSeat);
      const capturedTens = Rules.extractTens(state.currentTrick);

      state.tricksWon[winnerTeam] += 1;
      for (const t of capturedTens) {
        state.tensCaptured[winnerTeam].push(t);
      }

      const trickRecord = {
        index: state.completedTricks.length + 1,
        leadSeat: state.leadSeat,
        winnerSeat,
        winnerTeam,
        winningCard: winnerEntry.card,
        activeTrump,
        capturedTens,
        cards: state.currentTrick.slice()
      };
      state.completedTricks.push(trickRecord);
      state.lastTrickResult = trickRecord;
      state.phase = "trick-complete";

      return {
        ok: true,
        entry,
        trickComplete: true,
        trickResult: trickRecord,
        trumpEvent
      };
    }

    // Advance turn clockwise
    const next = Rules.nextSeat(seat);
    state.currentSeat = next;

    // In local multiplayer, trigger pass-and-play privacy curtain before another human plays
    const shouldShowCurtain =
      state.mode === "local" &&
      state.players.filter((p) => p.isHuman).length > 1 &&
      state.players[next].isHuman;

    if (shouldShowCurtain) {
      state.pendingPassSeat = next;
      state.phase = "pass-curtain";
    }

    return {
      ok: true,
      entry,
      trickComplete: false,
      nextSeat: next,
      needsPassCurtain: shouldShowCurtain,
      trumpEvent
    };
  }

  function advanceAfterTrick(state) {
    if (state.phase !== "trick-complete" || !state.lastTrickResult) {
      return { ok: false, error: "No completed trick to advance." };
    }

    const winnerSeat = state.lastTrickResult.winnerSeat;
    const outcome = Rules.evaluateRoundOutcome(
      state.tensCaptured,
      state.tricksWon,
      state.ruleset,
      state.completedTricks.length
    );

    if (outcome.finished) {
      state.currentTrick = [];
      state.outcome = outcome;
      state.phase = "round-over";
      return { ok: true, roundOver: true, outcome };
    }

    state.currentTrick = [];
    state.trumpSetInCurrentTrick = false;
    state.leadSeat = winnerSeat;
    state.currentSeat = winnerSeat;

    const shouldShowCurtain =
      state.mode === "local" &&
      state.players.filter((p) => p.isHuman).length > 1 &&
      state.players[winnerSeat].isHuman;

    if (shouldShowCurtain) {
      state.pendingPassSeat = winnerSeat;
      state.phase = "pass-curtain";
    } else {
      state.phase = "playing";
    }

    return {
      ok: true,
      roundOver: false,
      nextLead: winnerSeat,
      needsPassCurtain: shouldShowCurtain
    };
  }

  function confirmPassCurtain(state) {
    if (state.phase !== "pass-curtain") return { ok: false };
    state.pendingPassSeat = null;
    if (state.ruleset.trumpMode === "hidden" && !state.trumpSuit && state.currentSeat === state.trumpSelectorSeat) {
      state.phase = "select-trump";
    } else {
      state.phase = "playing";
    }
    return { ok: true, currentSeat: state.currentSeat };
  }

  function resortSeatHand(state, seat, sortOrder) {
    if (!state.hands[seat]) return;
    state.hands[seat] = Rules.sortHand(state.hands[seat], sortOrder);
  }

  function getHumanViewingSeat(state) {
    if (state.mode !== "local") return 0; // South is always the human player vs AI & in Practice
    if (state.phase === "pass-curtain") return null;
    if (state.players[state.currentSeat].isHuman) return state.currentSeat;
    // During AI turns in local multiplayer, show the last human seat or wait quietly
    const humans = state.players.filter((p) => p.isHuman);
    return humans.length === 1 ? humans[0].seat : null;
  }

  return Object.freeze({
    buildPlayerMeta,
    createGameState,
    getActiveTrumpForTrick,
    buildPublicView,
    setHiddenTrump,
    canRevealTrump,
    revealHiddenTrump,
    playCard,
    advanceAfterTrick,
    confirmPassCurtain,
    resortSeatHand,
    getHumanViewingSeat
  });
});
