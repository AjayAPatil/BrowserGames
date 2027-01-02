/* ============================================================================
   Teen Patti (तीन पत्ती) — Centralized Game State & Validation Engine
   Manages dealing, betting, blind/seen state, sideshow, show, side pots,
   turn progression, bluff detection, and public AI views (zero cheating).
   Pure, zero-DOM module (CommonJS-compatible for automated tests).
   ============================================================================ */
(function (root, factory) {
  let config = root && root.TeenPattiConfig;
  let rules = root && root.TeenPattiRules;
  if (typeof require === "function" && typeof module === "object" && module.exports) {
    config = config || require("./config.js");
    rules = rules || require("./rules.js");
  }
  const api = factory(config, rules);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TeenPattiEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config, Rules) {
  "use strict";

  function cloneRules(rawRules) {
    const def = Config.DEFAULT_RULES;
    const r = rawRules && typeof rawRules === "object" ? rawRules : {};
    const validA23 = Object.keys(Config.A23_RULES);
    return {
      a23Rule: validA23.includes(r.a23Rule) ? r.a23Rule : def.a23Rule,
      blindEnabled: typeof r.blindEnabled === "boolean" ? r.blindEnabled : def.blindEnabled,
      maxConsecutiveBlinds: [0, 2, 4, 6].includes(Number(r.maxConsecutiveBlinds))
        ? Number(r.maxConsecutiveBlinds)
        : def.maxConsecutiveBlinds,
      sideshowEnabled: typeof r.sideshowEnabled === "boolean" ? r.sideshowEnabled : def.sideshowEnabled,
      sideshowCanDecline: typeof r.sideshowCanDecline === "boolean" ? r.sideshowCanDecline : def.sideshowCanDecline,
      showEnabled: typeof r.showEnabled === "boolean" ? r.showEnabled : def.showEnabled,
      allowSeenShowAgainstBlind:
        typeof r.allowSeenShowAgainstBlind === "boolean"
          ? r.allowSeenShowAgainstBlind
          : def.allowSeenShowAgainstBlind,
      allInEnabled: typeof r.allInEnabled === "boolean" ? r.allInEnabled : def.allInEnabled,
      maxBetMultiplier: Math.max(8, Math.min(512, Number(r.maxBetMultiplier) || def.maxBetMultiplier)),
      potLimitMultiplier:
        r.potLimitMultiplier === 0 ? 0 : Math.max(64, Number(r.potLimitMultiplier) || def.potLimitMultiplier),
      tieBreaker: "requester-loses",
      turnTimeoutAction: r.turnTimeoutAction === "auto-call" ? "auto-call" : "pack"
    };
  }

  /**
   * Builds a fresh session state with 2–6 players and equal starting virtual chips.
   */
  function createSession(settings) {
    const cfg = settings || Config.DEFAULT_SETTINGS;
    const mode = ["ai", "local", "practice"].includes(cfg.mode) ? cfg.mode : "ai";
    const difficulty = ["easy", "medium", "hard"].includes(cfg.difficulty) ? cfg.difficulty : "medium";
    const rules = cloneRules(cfg.rules);
    const startingChips = Math.max(100, Math.floor(Number(cfg.startingChips) || Config.DEFAULT_SETTINGS.startingChips));
    const maxBoot = Math.max(1, Math.floor(startingChips / 5));
    const bootAmount = Math.max(1, Math.min(maxBoot, Math.floor(Number(cfg.bootAmount) || Config.DEFAULT_SETTINGS.bootAmount)));

    const totalPlayers =
      mode === "local"
        ? Math.max(2, Math.min(6, Math.floor(Number(cfg.localPlayerCount) || 4)))
        : Math.max(3, Math.min(6, Math.floor(Number(cfg.aiCount) || 3) + 1));

    const players = [];
    for (let i = 0; i < totalPlayers; i++) {
      if (mode === "local") {
        const name = (cfg.localNames && cfg.localNames[i]) || "Player " + (i + 1);
        players.push({
          seat: i,
          name: String(name).slice(0, 18),
          avatar: Config.LOCAL_AVATARS[i % Config.LOCAL_AVATARS.length],
          isHuman: true,
          personality: null,
          chips: startingChips,
          startingChips: startingChips,
          hand: [],
          hasSeen: false,
          blindTurns: 0,
          folded: false,
          allIn: false,
          eliminated: false,
          roundContribution: 0,
          lastBet: 0,
          lastAction: "",
          actionsThisRound: 0,
          raisesThisRound: 0,
          totalRaises: 0,
          totalFolds: 0,
          roundsPlayed: 0,
          bluffedThisRound: false,
          revealedAtShow: false,
          isWinner: false,
          winAmount: 0,
          handEval: null
        });
      } else if (i === 0) {
        players.push({
          seat: 0,
          name: (cfg.playerName && String(cfg.playerName).trim().slice(0, 18)) || "You",
          avatar: Config.HUMAN_AVATAR,
          isHuman: true,
          personality: null,
          chips: startingChips,
          startingChips: startingChips,
          hand: [],
          hasSeen: false,
          blindTurns: 0,
          folded: false,
          allIn: false,
          eliminated: false,
          roundContribution: 0,
          lastBet: 0,
          lastAction: "",
          actionsThisRound: 0,
          raisesThisRound: 0,
          totalRaises: 0,
          totalFolds: 0,
          roundsPlayed: 0,
          bluffedThisRound: false,
          revealedAtShow: false,
          isWinner: false,
          winAmount: 0,
          handEval: null
        });
      } else {
        const roster = Config.AI_ROSTER[(i - 1) % Config.AI_ROSTER.length];
        players.push({
          seat: i,
          name: roster.name,
          avatar: roster.avatar,
          isHuman: false,
          personality: roster.personality,
          chips: startingChips,
          startingChips: startingChips,
          hand: [],
          hasSeen: false,
          blindTurns: 0,
          folded: false,
          allIn: false,
          eliminated: false,
          roundContribution: 0,
          lastBet: 0,
          lastAction: "",
          actionsThisRound: 0,
          raisesThisRound: 0,
          totalRaises: 0,
          totalFolds: 0,
          roundsPlayed: 0,
          bluffedThisRound: false,
          revealedAtShow: false,
          isWinner: false,
          winAmount: 0,
          handEval: null
        });
      }
    }

    return {
      mode: mode,
      difficulty: difficulty,
      rules: rules,
      bootAmount: bootAmount,
      startingChips: startingChips,
      maxBetLimit: bootAmount * rules.maxBetMultiplier,
      potLimit: rules.potLimitMultiplier > 0 ? bootAmount * rules.potLimitMultiplier : 0,
      players: players,
      dealerSeat: totalPlayers - 1,
      currentSeat: 0,
      roundNumber: 0,
      turnNumber: 0,
      phase: "setup", // "setup" | "playing" | "sideshow-pending" | "round-end" | "game-over"
      currentStake: bootAmount, // Base blind unit
      pot: 0,
      sidePots: [],
      pendingSideshow: null,
      lastSideshowResult: null,
      actionLog: [],
      outcome: null,
      privacyReadySeat: null,
      activeDeckCount: 0,
      lastActionId: 0
    };
  }

  function isPlayerInRound(player) {
    return Boolean(player && !player.eliminated && !player.folded);
  }

  function canPlayerAct(player) {
    return Boolean(player && !player.eliminated && !player.folded && !player.allIn && player.chips > 0);
  }

  function getActivePlayers(state) {
    return state.players.filter(isPlayerInRound);
  }

  function getActablePlayers(state) {
    return state.players.filter(canPlayerAct);
  }

  function nextSeatClockwise(state, fromSeat, predicate) {
    const n = state.players.length;
    const fn = predicate || isPlayerInRound;
    for (let step = 1; step <= n; step++) {
      const seat = (fromSeat + step) % n;
      if (fn(state.players[seat])) return seat;
    }
    return -1;
  }

  function prevSeatClockwise(state, fromSeat, predicate) {
    const n = state.players.length;
    const fn = predicate || isPlayerInRound;
    for (let step = 1; step <= n; step++) {
      const seat = (fromSeat - step + n) % n;
      if (fn(state.players[seat])) return seat;
    }
    return -1;
  }

  /**
   * Computes exact pot and side-pot partitions from every player's roundContribution.
   * Ensures folded players' dead money contributes to the pots, while only active
   * (non-folded) players whose contribution reaches a tier's cap can win that tier.
   */
  function computeSidePots(players) {
    const contribMap = players
      .filter((p) => p.roundContribution > 0)
      .map((p) => ({ seat: p.seat, amount: p.roundContribution, active: isPlayerInRound(p) }));

    if (contribMap.length === 0) return [];

    const uniqueLevels = Array.from(new Set(contribMap.map((c) => c.amount))).sort((a, b) => a - b);
    const pots = [];
    let prevLevel = 0;

    for (let i = 0; i < uniqueLevels.length; i++) {
      const level = uniqueLevels[i];
      const delta = level - prevLevel;
      let potAmount = 0;
      const eligibleSeats = [];
      for (let j = 0; j < contribMap.length; j++) {
        if (contribMap[j].amount >= level) {
          potAmount += delta;
          if (contribMap[j].active) {
            eligibleSeats.push(contribMap[j].seat);
          }
        }
      }
      if (potAmount > 0 && eligibleSeats.length > 0) {
        pots.push({
          amount: potAmount,
          capPerPlayer: level,
          eligibleSeats: eligibleSeats
        });
      } else if (potAmount > 0 && pots.length > 0) {
        // Dead money from a higher-contributing folded player joins the last eligible pot
        pots[pots.length - 1].amount += potAmount;
      }
      prevLevel = level;
    }

    return pots;
  }

  function pushLog(state, text, seat, type) {
    state.actionLog.unshift({
      id: ++state.lastActionId,
      round: state.roundNumber,
      seat: typeof seat === "number" ? seat : -1,
      type: type || "info",
      text: text
    });
    if (state.actionLog.length > 40) state.actionLog.length = 40;
  }

  function deductChips(state, player, requestedAmount) {
    const safeReq = Math.max(0, Math.floor(Number(requestedAmount) || 0));
    const paid = Math.min(player.chips, safeReq);
    player.chips -= paid;
    if (player.chips < 0) player.chips = 0;
    player.roundContribution += paid;
    player.lastBet = paid;
    state.pot += paid;
    if (player.chips === 0) {
      player.allIn = true;
    }
    state.sidePots = computeSidePots(state.players);
    return paid;
  }

  /**
   * Starts a new round: shuffles deck (Fisher-Yates), collects boot from active
   * players with chips, deals 3 cards each, and advances turn clockwise from dealer.
   */
  function startRound(state, rng) {
    // Eliminate players who ran out of chips (in Practice mode, auto-refill human!)
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.chips <= 0) {
        if (state.mode === "practice" && p.seat === 0) {
          p.chips = state.startingChips;
          p.eliminated = false;
        } else {
          p.eliminated = true;
        }
      } else {
        p.eliminated = false;
      }
    }

    const alive = state.players.filter((p) => !p.eliminated);
    if (alive.length < 2) {
      state.phase = "game-over";
      state.outcome = {
        reason: "last-standing",
        winners: alive.map((p) => ({ seat: p.seat, name: p.name, amount: 0 })),
        message: alive.length === 1 ? alive[0].name + " wins the table!" : "Game over."
      };
      return { ok: false, error: "Not enough players with chips", gameOver: true };
    }

    state.roundNumber += 1;
    state.turnNumber = 0;
    state.currentStake = state.bootAmount;
    state.pot = 0;
    state.sidePots = [];
    state.pendingSideshow = null;
    state.lastSideshowResult = null;
    state.outcome = null;

    // Advance dealer clockwise among non-eliminated players
    const nextDealer = nextSeatClockwise(state, state.dealerSeat, (p) => !p.eliminated);
    state.dealerSeat = nextDealer >= 0 ? nextDealer : alive[0].seat;

    const deck = Rules.shuffleDeck(Rules.createDeck(), rng);
    const dealt = Rules.dealCards(deck, alive.length, 3);
    const integrity = Rules.verifyNoDuplicates(dealt.hands);
    if (!integrity.ok) {
      throw new Error("Deck integrity failure: " + integrity.error);
    }
    state.activeDeckCount = integrity.count;

    // Reset all players for the new round
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      p.hand = [];
      p.hasSeen = !state.rules.blindEnabled;
      p.blindTurns = 0;
      p.folded = p.eliminated;
      p.allIn = false;
      p.roundContribution = 0;
      p.lastBet = 0;
      p.lastAction = p.eliminated ? "Out" : "";
      p.actionsThisRound = 0;
      p.raisesThisRound = 0;
      p.bluffedThisRound = false;
      p.revealedAtShow = false;
      p.isWinner = false;
      p.winAmount = 0;
      p.handEval = null;
    }

    // Assign cards and collect boot amount
    for (let k = 0; k < alive.length; k++) {
      const p = alive[k];
      p.hand = dealt.hands[k];
      p.roundsPlayed += 1;
      const bootPaid = deductChips(state, p, state.bootAmount);
      p.lastAction = bootPaid < state.bootAmount ? "Boot (All-in)" : "Boot " + bootPaid;
      // Pre-evaluate privately inside engine (never exposed via getPlayerView unless seen!)
      p.handEval = Rules.evaluateHand(p.hand, { a23Rule: state.rules.a23Rule });
    }

    state.currentSeat = nextSeatClockwise(state, state.dealerSeat, canPlayerAct);
    state.phase = "playing";
    state.privacyReadySeat = state.mode === "local" ? state.currentSeat : null;

    pushLog(state, "Round " + state.roundNumber + " started. Boot: " + state.bootAmount + " chips.", -1, "round");

    // If everyone went all-in on the boot, immediately settle showdown
    if (getActablePlayers(state).length === 0) {
      return settleShowdown(state, "auto-all-in", -1);
    }

    return { ok: true, roundNumber: state.roundNumber, dealerSeat: state.dealerSeat, currentSeat: state.currentSeat };
  }

  /**
   * Returns exact legal actions & chip costs for `seat` at this moment.
   */
  function getLegalActions(state, seat) {
    const empty = {
      canSee: false,
      canBlind: false,
      canChaal: false,
      canRaise: false,
      canPack: false,
      canSideshow: false,
      canShow: false,
      canAllIn: false,
      callAmount: 0,
      raiseAmount: 0,
      showCost: 0,
      sideshowTargetSeat: -1,
      mustSee: false,
      isBlindTurn: false,
      reason: ""
    };

    if (!state || (state.phase !== "playing" && state.phase !== "sideshow-pending")) {
      return empty;
    }

    const player = state.players[seat];
    if (!player || !isPlayerInRound(player)) return empty;

    if (state.phase === "sideshow-pending") {
      const pending = state.pendingSideshow;
      if (pending && pending.targetSeat === seat) {
        return {
          ...empty,
          canAcceptSideshow: true,
          canDeclineSideshow: state.rules.sideshowCanDecline,
          requesterSeat: pending.requesterSeat
        };
      }
      return empty;
    }

    if (state.currentSeat !== seat || !canPlayerAct(player)) return empty;

    const active = getActivePlayers(state);
    const bets = Rules.getBetAmounts(state.currentStake, player.hasSeen, state.maxBetLimit);
    const blindLimitHit =
      !player.hasSeen &&
      state.rules.maxConsecutiveBlinds > 0 &&
      player.blindTurns >= state.rules.maxConsecutiveBlinds;

    const canSee = !player.hasSeen && state.rules.blindEnabled;
    const isShortForCall = player.chips < bets.callAmount;
    const canAllIn = isShortForCall && state.rules.allInEnabled && player.chips > 0;
    const callAmount = isShortForCall ? (canAllIn ? player.chips : bets.callAmount) : bets.callAmount;
    const canRaise =
      !blindLimitHit &&
      bets.canRaise &&
      player.chips >= bets.raiseAmount &&
      (!state.potLimit || state.pot + bets.raiseAmount <= state.potLimit);

    const canBlind = !player.hasSeen && !blindLimitHit && (!isShortForCall || canAllIn);
    const canChaal = player.hasSeen && (!isShortForCall || canAllIn);

    // Sideshow eligibility: 3+ active players, requester is Seen, previous active player is Seen & not eliminated
    let canSideshow = false;
    let sideshowTargetSeat = -1;
    if (
      state.rules.sideshowEnabled &&
      player.hasSeen &&
      active.length >= 3 &&
      player.chips >= callAmount
    ) {
      const prevSeat = prevSeatClockwise(state, seat, isPlayerInRound);
      if (prevSeat >= 0 && prevSeat !== seat && state.players[prevSeat].hasSeen) {
        canSideshow = true;
        sideshowTargetSeat = prevSeat;
      }
    }

    // Show eligibility: exactly 2 active players left
    let canShow = false;
    let showCost = 0;
    if (state.rules.showEnabled && active.length === 2) {
      const oppSeat = nextSeatClockwise(state, seat, isPlayerInRound);
      const opp = state.players[oppSeat];
      if (!player.hasSeen) {
        // Blind player can always ask for Show paying 1x current stake
        showCost = Math.min(player.chips, state.currentStake);
        canShow = player.chips >= state.currentStake || (state.rules.allInEnabled && player.chips > 0);
      } else if (opp.hasSeen || opp.allIn) {
        // Seen vs Seen (or all-in opponent)
        showCost = Math.min(player.chips, state.currentStake * 2);
        canShow = player.chips >= state.currentStake * 2 || (state.rules.allInEnabled && player.chips > 0);
      } else if (state.rules.allowSeenShowAgainstBlind) {
        // House rule: Seen pays 4x stake to force show against Blind
        showCost = Math.min(player.chips, state.currentStake * 4);
        canShow = player.chips >= state.currentStake * 4 || (state.rules.allInEnabled && player.chips > 0);
      }
    }

    return {
      canSee: canSee,
      canBlind: canBlind,
      canChaal: canChaal,
      canRaise: canRaise,
      canPack: true,
      canSideshow: canSideshow,
      canShow: canShow,
      canAllIn: canAllIn,
      callAmount: callAmount,
      raiseAmount: bets.raiseAmount,
      minFullCall: bets.callAmount,
      showCost: showCost,
      sideshowTargetSeat: sideshowTargetSeat,
      mustSee: blindLimitHit,
      isBlindTurn: !player.hasSeen,
      reason: blindLimitHit ? "Max consecutive blind turns reached. Please see your cards or pack." : ""
    };
  }

  /**
   * Player peeks at their own 3 cards (transitions from Blind to Seen).
   * Viewing cards does NOT consume a turn in Teen Patti.
   */
  function seeCards(state, seat) {
    if (state.phase !== "playing") return { ok: false, error: "Cannot see cards right now." };
    const player = state.players[seat];
    if (!player || !isPlayerInRound(player)) return { ok: false, error: "Player is not active in this round." };
    if (player.hasSeen) return { ok: true, alreadySeen: true, hand: player.hand.slice() };
    if (state.currentSeat !== seat) return { ok: false, error: "You can only see your cards on your turn." };

    player.hasSeen = true;
    player.lastAction = "Seen";
    pushLog(state, player.name + " saw their cards.", seat, "seen");
    return {
      ok: true,
      seat: seat,
      hand: player.hand.slice(),
      handEval: player.handEval
    };
  }

  /**
   * Advances turn to next actable player, or triggers automatic showdown if no
   * betting action remains (e.g., all remaining players are all-in or pot limit hit).
   */
  function advanceTurn(state, fromSeat) {
    const active = getActivePlayers(state);
    if (active.length <= 1) {
      return settleLastPlayerStanding(state);
    }
    if (state.potLimit > 0 && state.pot >= state.potLimit) {
      pushLog(state, "Pot limit reached (" + state.potLimit + "). Automatic showdown!", -1, "show");
      return settleShowdown(state, "pot-limit", -1);
    }
    const actable = getActablePlayers(state);
    if (actable.length === 0) {
      return settleShowdown(state, "all-in", -1);
    }
    if (actable.length === 1 && active.length >= 2) {
      // Only one player still has chips left while all other active players are all-in.
      // That player can stop betting or settle showdown immediately once they've matched or gone ahead.
      const lone = actable[0];
      const maxOtherContrib = Math.max(
        ...active.filter((p) => p.seat !== lone.seat).map((p) => p.roundContribution)
      );
      if (lone.roundContribution >= maxOtherContrib) {
        return settleShowdown(state, "all-in", -1);
      }
    }

    const next = nextSeatClockwise(state, fromSeat, canPlayerAct);
    if (next < 0) {
      return settleShowdown(state, "all-in", -1);
    }
    state.currentSeat = next;
    state.turnNumber += 1;
    if (state.mode === "local") {
      state.privacyReadySeat = next;
    }
    return { ok: true, nextSeat: next };
  }

  /**
   * Settles the round when only one player remains un-folded (no reveal required).
   */
  function settleLastPlayerStanding(state) {
    const active = getActivePlayers(state);
    if (active.length !== 1) return { ok: false, error: "Expected exactly one active player." };

    const winner = active[0];
    const potWon = state.pot;
    winner.chips += potWon;
    winner.isWinner = true;
    winner.winAmount = potWon;

    const bluffWin =
      winner.raisesThisRound > 0 &&
      winner.handEval &&
      winner.handEval.categoryCode <= 1 &&
      winner.handEval.kickers[0] <= 12;

    if (bluffWin) winner.bluffedThisRound = true;

    state.phase = "round-end";
    state.outcome = {
      reason: "fold-win",
      pot: potWon,
      requesterSeat: -1,
      winners: [
        {
          seat: winner.seat,
          name: winner.name,
          amount: potWon,
          handEval: null,
          revealed: false,
          bluffWin: bluffWin
        }
      ],
      pots: [{ amount: potWon, eligibleSeats: [winner.seat], winnerSeats: [winner.seat] }],
      message: winner.name + " wins " + potWon + " chips (everyone else packed)!"
    };
    pushLog(state, state.outcome.message, winner.seat, "win");
    checkSessionGameOver(state);
    return { ok: true, roundEnded: true, outcome: state.outcome };
  }

  /**
   * Resolves a showdown (2-player Show, multi-way all-in, or pot limit),
   * distributing main pot and any side pots accurately.
   */
  function settleShowdown(state, reason, requesterSeat) {
    const active = getActivePlayers(state);
    if (active.length === 0) return { ok: false, error: "No active players for showdown." };
    if (active.length === 1) return settleLastPlayerStanding(state);

    for (let i = 0; i < active.length; i++) {
      active[i].revealedAtShow = true;
      active[i].handEval = Rules.evaluateHand(active[i].hand, { a23Rule: state.rules.a23Rule });
    }

    // On a standard non-all-in 2-player Show, the Show fee belongs to the main
    // contested pot — NOT an unmatched side-pot tier refunded to the requester.
    const anyAllIn = active.some((p) => p.allIn);
    const pots =
      reason === "show" && active.length === 2 && !anyAllIn
        ? [{ amount: state.pot, capPerPlayer: Infinity, eligibleSeats: active.map((p) => p.seat) }]
        : computeSidePots(state.players);
    const totalPot = state.pot;
    const payoutBySeat = new Map();
    const settledPots = [];

    for (let pIdx = 0; pIdx < pots.length; pIdx++) {
      const pot = pots[pIdx];
      const candidates = pot.eligibleSeats.map((s) => state.players[s]);
      // Sort descending by hand strength
      candidates.sort((a, b) => Rules.compareHands(b.handEval, a.handEval, { a23Rule: state.rules.a23Rule }));
      const best = candidates[0];
      const tied = candidates.filter(
        (c) => Rules.compareHands(c.handEval, best.handEval, { a23Rule: state.rules.a23Rule }) === 0
      );

      let winners = tied;
      // Standard Teen Patti rule: on a requested 2-player Show, an exact tie means requester loses
      if (
        reason === "show" &&
        tied.length === 2 &&
        requesterSeat >= 0 &&
        state.rules.tieBreaker === "requester-loses" &&
        tied.some((w) => w.seat === requesterSeat)
      ) {
        winners = tied.filter((w) => w.seat !== requesterSeat);
      }

      const share = Math.floor(pot.amount / winners.length);
      let remainder = pot.amount - share * winners.length;

      // Order winners clockwise from dealer for deterministic odd-chip award
      winners.sort((a, b) => {
        const da = (a.seat - state.dealerSeat + state.players.length) % state.players.length;
        const db = (b.seat - state.dealerSeat + state.players.length) % state.players.length;
        return da - db;
      });

      const winnerSeats = [];
      for (let w = 0; w < winners.length; w++) {
        const extra = remainder > 0 ? 1 : 0;
        if (remainder > 0) remainder -= 1;
        const award = share + extra;
        payoutBySeat.set(winners[w].seat, (payoutBySeat.get(winners[w].seat) || 0) + award);
        winnerSeats.push(winners[w].seat);
      }

      settledPots.push({
        amount: pot.amount,
        eligibleSeats: pot.eligibleSeats.slice(),
        winnerSeats: winnerSeats
      });
    }

    const winnersSummary = [];
    payoutBySeat.forEach((amount, seat) => {
      const p = state.players[seat];
      p.chips += amount;
      p.isWinner = true;
      p.winAmount = amount;
      winnersSummary.push({
        seat: seat,
        name: p.name,
        amount: amount,
        handEval: p.handEval,
        revealed: true,
        bluffWin: false
      });
    });
    winnersSummary.sort((a, b) => b.amount - a.amount);

    const primary = winnersSummary[0];
    const tieTag =
      reason === "show" &&
      active.length === 2 &&
      Rules.compareHands(active[0].handEval, active[1].handEval, { a23Rule: state.rules.a23Rule }) === 0
        ? " (wins tie as non-requester!)"
        : "";

    let message;
    if (winnersSummary.length === 1) {
      message = primary.name + " wins " + totalPot + " chips with " + primary.handEval.label + tieTag + "!";
    } else {
      message =
        winnersSummary.map((w) => w.name + " (" + w.amount + ")").join(" & ") +
        " win pots totaling " +
        totalPot +
        " chips!";
    }

    state.phase = "round-end";
    state.sidePots = settledPots;
    state.outcome = {
      reason: reason || "show",
      pot: totalPot,
      requesterSeat: requesterSeat,
      winners: winnersSummary,
      pots: settledPots,
      message: message
    };

    pushLog(state, message, primary.seat, "win");
    checkSessionGameOver(state);
    return { ok: true, roundEnded: true, outcome: state.outcome };
  }

  function checkSessionGameOver(state) {
    // Only mark game over if fewer than 2 players still have chips
    // (In Practice mode, human auto-refills on next round so never locks them out!)
    const funded = state.players.filter((p) => p.chips > 0);
    if (funded.length < 2 && state.mode !== "practice") {
      state.sessionOver = true;
    } else if (state.mode !== "practice" && state.mode === "ai" && state.players[0].chips <= 0) {
      // Allow rebuy or restart cleanly without blocking UI
      state.humanBusted = true;
    }
  }

  /**
   * Executes a validated player action:
   *   type: "blind" | "chaal" | "raise" | "pack" | "sideshow" | "show" | "all-in"
   */
  function performAction(state, seat, type) {
    if (state.phase !== "playing") {
      return { ok: false, error: "Action not allowed in phase: " + state.phase };
    }
    if (state.currentSeat !== seat) {
      return { ok: false, error: "It is not this player's turn." };
    }
    const player = state.players[seat];
    const legal = getLegalActions(state, seat);

    if (type === "pack") {
      player.folded = true;
      player.totalFolds += 1;
      player.actionsThisRound += 1;
      player.lastAction = "Packed";
      pushLog(state, player.name + " packed.", seat, "pack");
      return advanceTurn(state, seat);
    }

    if (type === "blind") {
      if (!legal.canBlind) {
        return { ok: false, error: legal.reason || "Blind action is not legal right now." };
      }
      const paid = deductChips(state, player, legal.callAmount);
      player.blindTurns += 1;
      player.actionsThisRound += 1;
      player.lastAction = player.allIn ? "Blind All-in " + paid : "Blind " + paid;
      pushLog(state, player.name + " played Blind (" + paid + ").", seat, "bet");
      return advanceTurn(state, seat);
    }

    if (type === "chaal" || type === "call") {
      if (!legal.canChaal) {
        return { ok: false, error: legal.reason || "Chaal action is not legal right now." };
      }
      const paid = deductChips(state, player, legal.callAmount);
      player.actionsThisRound += 1;
      player.lastAction = player.allIn ? "All-in " + paid : "Chaal " + paid;
      pushLog(state, player.name + (player.allIn ? " went All-in (" : " played Chaal (") + paid + ").", seat, "bet");
      return advanceTurn(state, seat);
    }

    if (type === "all-in") {
      if (!legal.canAllIn) {
        return { ok: false, error: "All-in is not available right now." };
      }
      const paid = deductChips(state, player, player.chips);
      if (!player.hasSeen) player.blindTurns += 1;
      player.actionsThisRound += 1;
      player.lastAction = "All-in " + paid;
      pushLog(state, player.name + " went All-in (" + paid + ")!", seat, "raise");
      return advanceTurn(state, seat);
    }

    if (type === "raise") {
      if (!legal.canRaise) {
        return { ok: false, error: "Raise is not legal right now (bet limit reached or insufficient chips)." };
      }
      const bets = Rules.getBetAmounts(state.currentStake, player.hasSeen, state.maxBetLimit);
      const paid = deductChips(state, player, bets.raiseAmount);
      state.currentStake = bets.nextStakeOnRaise;
      if (!player.hasSeen) player.blindTurns += 1;
      player.actionsThisRound += 1;
      player.raisesThisRound += 1;
      player.totalRaises += 1;
      if (player.handEval && player.handEval.categoryCode <= 1) {
        player.bluffedThisRound = true;
      }
      player.lastAction = (player.hasSeen ? "Raise " : "Blind 2x ") + paid;
      pushLog(
        state,
        player.name + (player.hasSeen ? " raised Chaal to " : " doubled Blind to ") + paid + "!",
        seat,
        "raise"
      );
      return advanceTurn(state, seat);
    }

    if (type === "sideshow") {
      if (!legal.canSideshow) {
        return { ok: false, error: "Sideshow is not legal right now." };
      }
      const paid = deductChips(state, player, legal.callAmount);
      player.actionsThisRound += 1;
      player.lastAction = "Sideshow (" + paid + ")";
      const targetSeat = legal.sideshowTargetSeat;
      state.pendingSideshow = {
        requesterSeat: seat,
        targetSeat: targetSeat,
        costPaid: paid
      };
      state.phase = "sideshow-pending";
      pushLog(
        state,
        player.name + " paid " + paid + " and asked " + state.players[targetSeat].name + " for a Sideshow.",
        seat,
        "sideshow"
      );

      // If declining is disabled by house rules, auto-accept immediately
      if (!state.rules.sideshowCanDecline) {
        return resolveSideshow(state, targetSeat, true);
      }

      return {
        ok: true,
        sideshowPending: true,
        requesterSeat: seat,
        targetSeat: targetSeat
      };
    }

    if (type === "show") {
      if (!legal.canShow) {
        return { ok: false, error: "Show is not legal right now." };
      }
      const paid = deductChips(state, player, legal.showCost);
      player.actionsThisRound += 1;
      player.lastAction = "Show (" + paid + ")";
      pushLog(state, player.name + " paid " + paid + " and called SHOW!", seat, "show");
      return settleShowdown(state, "show", seat);
    }

    return { ok: false, error: "Unknown action: " + String(type) };
  }

  /**
   * Resolves a pending sideshow request.
   * Only the target seat may respond. On exact tie, requester packs.
   */
  function resolveSideshow(state, targetSeat, accepted) {
    if (state.phase !== "sideshow-pending" || !state.pendingSideshow) {
      return { ok: false, error: "No pending sideshow to resolve." };
    }
    const pending = state.pendingSideshow;
    if (pending.targetSeat !== targetSeat) {
      return { ok: false, error: "Only the challenged player can respond to this sideshow." };
    }

    const req = state.players[pending.requesterSeat];
    const tgt = state.players[pending.targetSeat];
    state.pendingSideshow = null;
    state.phase = "playing";

    if (!accepted) {
      tgt.lastAction = "Declined Sideshow";
      state.lastSideshowResult = {
        accepted: false,
        requesterSeat: req.seat,
        targetSeat: tgt.seat,
        loserSeat: -1,
        message: tgt.name + " declined " + req.name + "'s Sideshow request."
      };
      pushLog(state, state.lastSideshowResult.message, tgt.seat, "sideshow");
      const adv = advanceTurn(state, req.seat);
      return { ok: true, accepted: false, result: state.lastSideshowResult, next: adv };
    }

    // Accepted: compare cards
    const cmp = Rules.compareHands(req.handEval, tgt.handEval, { a23Rule: state.rules.a23Rule });
    // On exact tie (cmp === 0), requester packs per standard Indian Teen Patti rules
    const loser = cmp > 0 ? tgt : req;
    const winner = loser.seat === req.seat ? tgt : req;

    loser.folded = true;
    loser.lastAction = "Lost Sideshow";
    winner.lastAction = "Won Sideshow";

    state.lastSideshowResult = {
      accepted: true,
      requesterSeat: req.seat,
      targetSeat: tgt.seat,
      winnerSeat: winner.seat,
      loserSeat: loser.seat,
      isTie: cmp === 0,
      requesterHand: req.hand.slice(),
      targetHand: tgt.hand.slice(),
      requesterEval: req.handEval,
      targetEval: tgt.handEval,
      message:
        cmp === 0
          ? "Sideshow tie! " + req.name + " (requester) must pack."
          : "Sideshow: " + loser.name + " had the weaker hand and packed."
    };

    pushLog(
      state,
      cmp === 0
        ? "Sideshow tie between " + req.name + " and " + tgt.name + ". " + req.name + " packs."
        : "Sideshow complete: " + loser.name + " packed.",
      loser.seat,
      "sideshow"
    );

    const adv = advanceTurn(state, req.seat);
    return { ok: true, accepted: true, result: state.lastSideshowResult, next: adv };
  }

  /**
   * Produces a strictly sanitized view for a specific player (used by AI and
   * local multiplayer UI). Opponents' hidden cards are NEVER included!
   */
  function createPlayerView(state, viewerSeat) {
    const me = state.players[viewerSeat];
    const showOwnCards = Boolean(me && (me.hasSeen || state.phase === "round-end"));
    const legal = getLegalActions(state, viewerSeat);

    return {
      mode: state.mode,
      difficulty: state.difficulty,
      roundNumber: state.roundNumber,
      turnNumber: state.turnNumber,
      phase: state.phase,
      bootAmount: state.bootAmount,
      currentStake: state.currentStake,
      maxBetLimit: state.maxBetLimit,
      potLimit: state.potLimit,
      pot: state.pot,
      dealerSeat: state.dealerSeat,
      currentSeat: state.currentSeat,
      viewerSeat: viewerSeat,
      rules: Object.assign({}, state.rules),
      legal: legal,
      ownHand: showOwnCards && me ? me.hand.slice() : null,
      ownHandEval: showOwnCards && me ? me.handEval : null,
      activeCount: getActivePlayers(state).length,
      pendingSideshow: state.pendingSideshow ? Object.assign({}, state.pendingSideshow) : null,
      players: state.players.map((p) => {
        const exposeCards =
          state.phase === "round-end" && (p.revealedAtShow || (state.outcome && state.outcome.reason !== "fold-win" && isPlayerInRound(p)));
        return {
          seat: p.seat,
          name: p.name,
          isHuman: p.isHuman,
          personality: p.personality,
          chips: p.chips,
          hasSeen: p.hasSeen,
          blindTurns: p.blindTurns,
          folded: p.folded,
          allIn: p.allIn,
          eliminated: p.eliminated,
          roundContribution: p.roundContribution,
          lastBet: p.lastBet,
          lastAction: p.lastAction,
          actionsThisRound: p.actionsThisRound,
          raisesThisRound: p.raisesThisRound,
          totalRaises: p.totalRaises,
          totalFolds: p.totalFolds,
          roundsPlayed: p.roundsPlayed,
          // NEVER leak hidden opponent cards!
          cards: p.seat === viewerSeat && showOwnCards ? p.hand.slice() : exposeCards ? p.hand.slice() : null
        };
      })
    };
  }

  return Object.freeze({
    cloneRules,
    createSession,
    isPlayerInRound,
    canPlayerAct,
    getActivePlayers,
    getActablePlayers,
    nextSeatClockwise,
    prevSeatClockwise,
    computeSidePots,
    startRound,
    getLegalActions,
    seeCards,
    performAction,
    resolveSideshow,
    settleShowdown,
    createPlayerView
  });
});
