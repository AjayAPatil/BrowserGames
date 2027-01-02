/* ============================================================================
   Pallanguzhi (पल्लांगुळी / பல்லாங்குழி) — Deterministic Game Logic Engine
   Zero DOM / timer / animation coupling. Works in browser & Node.js.

   Board indexing (counter-clockwise circular loop):
     Let N = pitsPerPlayer (7 in Traditional Pallanguzhi).
     - Player 0 (bottom row, left → right): indices 0 .. N - 1
     - Player 1 (top row, right → left):   indices N .. 2N - 1
       (Rendered left → right on screen as 2N - 1, 2N - 2, ..., N.)
     Counter-clockwise sowing advances (index + 1) % (2N), skipping only
     blocked/burnt pits created during multi-round refill.

   Selected Traditional Variant:
     Classic Tamil Nadu Pallanguzhi (7 pits × 6 seeds = 84 seeds)
     - Relay sowing: if the pit immediately AFTER the last drop is non-empty,
       scoop all its seeds and continue sowing. Stop when the next pit is empty.
     - Gap capture: when sowing stops because the next pit is empty, inspect
       the pit immediately following that empty pit and capture all seeds in it
       for the active player.
     - Pasu (பசு / Cow, optional, ON by default): when a pit reaches exactly
       4 seeds during sowing, immediately harvest those 4 seeds to the row
       owner (default "row_owner") or active player (configurable).
     - Round end: when the active player has no valid move (or the board is
       empty), remaining seeds in each row are swept to that row's owner.
       In "multi_round" mode, players refill their pits left-to-right from
       captured seeds; unfilled pits are burnt/blocked until reopened in a
       future round. If a player cannot fill even 1 pit, the game ends.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    const Config = require("./config.js");
    module.exports = factory(Config);
  } else {
    root.PallanguzhiLogic = factory(root.PallanguzhiConfig);
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config) {
  "use strict";

  const TRAD = (Config && Config.TRADITIONAL) || {
    pitsPerPlayer: 7,
    seedsPerPit: 6,
    totalPits: 14,
    totalSeeds: 84,
    pasuEnabled: true,
    pasuCount: 4,
    pasuOwner: "row_owner",
    captureVariant: "gap_capture",
    roundVariant: "multi_round",
    maxRelaySteps: 500,
    maxRounds: 25
  };

  const LIMITS = (Config && Config.CUSTOM_LIMITS) || {
    minPitsPerPlayer: 3,
    maxPitsPerPlayer: 9,
    minSeedsPerPit: 2,
    maxSeedsPerPit: 10
  };

  function clampInt(val, fallback, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  }

  function cloneState(state) {
    return {
      version: state.version,
      mode: state.mode,
      variant: state.variant,
      pitsPerPlayer: state.pitsPerPlayer,
      seedsPerPit: state.seedsPerPit,
      totalPits: state.totalPits,
      totalStartingSeeds: state.totalStartingSeeds,
      board: state.board.slice(),
      blocked: state.blocked.slice(),
      scores: state.scores.slice(),
      playerNames: state.playerNames.slice(),
      playerTypes: state.playerTypes.slice(),
      activePlayer: state.activePlayer,
      turnNumber: state.turnNumber,
      roundNumber: state.roundNumber,
      isGameOver: state.isGameOver,
      winner: state.winner,
      isTie: state.isTie,
      rules: Object.assign({}, state.rules),
      stats: {
        totalCaptures: state.stats.totalCaptures.slice(),
        pasuCount: state.stats.pasuCount.slice(),
        longestRelay: state.stats.longestRelay,
        roundsCompleted: state.stats.roundsCompleted
      },
      lastMove: state.lastMove ? JSON.parse(JSON.stringify(state.lastMove)) : null,
      lastRoundSummary: state.lastRoundSummary ? JSON.parse(JSON.stringify(state.lastRoundSummary)) : null
    };
  }

  /**
   * Create the circular pit array filled with seedsPerPit seeds in every pit.
   */
  function initializeBoard(pitsPerPlayer, seedsPerPit) {
    const n = clampInt(pitsPerPlayer, TRAD.pitsPerPlayer, LIMITS.minPitsPerPlayer, LIMITS.maxPitsPerPlayer);
    const s = clampInt(seedsPerPit, TRAD.seedsPerPit, LIMITS.minSeedsPerPit, LIMITS.maxSeedsPerPit);
    const totalPits = n * 2;
    const board = new Array(totalPits).fill(s);
    return board;
  }

  /**
   * Initialize a complete Pallanguzhi game state.
   */
  function initializeGame(options) {
    const opts = options || {};
    const variant = opts.variant === "custom" ? "custom" : "traditional";
    const mode = opts.mode === "relaxed" || opts.mode === "practice" ? opts.mode : "traditional";

    const pitsPerPlayer = variant === "traditional"
      ? TRAD.pitsPerPlayer
      : clampInt(opts.pitsPerPlayer, TRAD.pitsPerPlayer, LIMITS.minPitsPerPlayer, LIMITS.maxPitsPerPlayer);
    const seedsPerPit = variant === "traditional"
      ? TRAD.seedsPerPit
      : clampInt(opts.seedsPerPit, TRAD.seedsPerPit, LIMITS.minSeedsPerPit, LIMITS.maxSeedsPerPit);

    const totalPits = pitsPerPlayer * 2;
    const totalStartingSeeds = totalPits * seedsPerPit;
    const board = initializeBoard(pitsPerPlayer, seedsPerPit);
    const blocked = new Array(totalPits).fill(false);

    const p0Name = typeof opts.playerNames?.[0] === "string" && opts.playerNames[0].trim()
      ? opts.playerNames[0].trim().slice(0, 18)
      : "Player 1";
    const p1Name = typeof opts.playerNames?.[1] === "string" && opts.playerNames[1].trim()
      ? opts.playerNames[1].trim().slice(0, 18)
      : (opts.opponent === "cpu" ? "Computer" : "Player 2");

    const pasuEnabled = typeof opts.pasuEnabled === "boolean" ? opts.pasuEnabled : TRAD.pasuEnabled;
    const pasuOwner = opts.pasuOwner === "active_player" ? "active_player" : "row_owner";
    const captureVariant = opts.captureVariant === "none" ? "none" : "gap_capture";
    const roundVariant = opts.roundVariant === "single_round" ? "single_round" : "multi_round";

    const startingPlayer = opts.startingPlayer === 1 ? 1 : 0;

    return {
      version: (Config && Config.SAVE_VERSION) || 1,
      mode,
      variant,
      pitsPerPlayer,
      seedsPerPit,
      totalPits,
      totalStartingSeeds,
      board,
      blocked,
      scores: [0, 0],
      playerNames: [p0Name, p1Name],
      playerTypes: ["human", opts.opponent === "cpu" ? "cpu" : "human"],
      activePlayer: startingPlayer,
      turnNumber: 1,
      roundNumber: 1,
      isGameOver: false,
      winner: null,
      isTie: false,
      rules: {
        pasuEnabled,
        pasuCount: TRAD.pasuCount,
        pasuOwner,
        captureVariant,
        roundVariant,
        maxRelaySteps: TRAD.maxRelaySteps,
        maxRounds: TRAD.maxRounds
      },
      stats: {
        totalCaptures: [0, 0],
        pasuCount: [0, 0],
        longestRelay: 0,
        roundsCompleted: 0
      },
      lastMove: null,
      lastRoundSummary: null
    };
  }

  function ownerOfPit(pitIndex, pitsPerPlayer) {
    return pitIndex < pitsPerPlayer ? 0 : 1;
  }

  /**
   * Return the pit indices owned by a player in counter-clockwise sowing order.
   * For Player 0 (bottom row): 0, 1, ..., N-1 (left → right)
   * For Player 1 (top row):    N, N+1, ..., 2N-1 (right → left visually)
   */
  function getPlayerPitIndices(state, playerId) {
    const start = playerId === 0 ? 0 : state.pitsPerPlayer;
    const indices = [];
    for (let i = 0; i < state.pitsPerPlayer; i++) {
      indices.push(start + i);
    }
    return indices;
  }

  /**
   * Advance one pit counter-clockwise, skipping blocked/burnt pits.
   * Returns -1 if no unblocked pit exists.
   */
  function getNextPit(state, index) {
    const total = state.totalPits;
    if (!total || !Array.isArray(state.board)) return -1;
    let cursor = ((index % total) + total) % total;
    for (let step = 0; step < total; step++) {
      cursor = (cursor + 1) % total;
      if (!state.blocked || !state.blocked[cursor]) {
        return cursor;
      }
    }
    return -1;
  }

  function getValidMoves(state, playerId) {
    if (!state || state.isGameOver) return [];
    const pid = typeof playerId === "number" ? playerId : state.activePlayer;
    if (pid !== 0 && pid !== 1) return [];
    const indices = getPlayerPitIndices(state, pid);
    const valid = [];
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      if (!state.blocked[idx] && state.board[idx] > 0) {
        valid.push(idx);
      }
    }
    return valid;
  }

  function getBoardSeedCount(state) {
    let sum = 0;
    for (let i = 0; i < state.board.length; i++) {
      sum += state.board[i] || 0;
    }
    return sum;
  }

  /**
   * Validate whether playerId may select pitIndex (global index 0..2N-1).
   */
  function selectPit(state, playerId, pitIndex) {
    if (!state || state.isGameOver) {
      return { ok: false, reason: "game_over", message: "The game is already over." };
    }
    if (playerId !== state.activePlayer) {
      return { ok: false, reason: "wrong_turn", message: "It is not this player's turn." };
    }
    if (!Number.isInteger(pitIndex) || pitIndex < 0 || pitIndex >= state.totalPits) {
      return { ok: false, reason: "invalid_pit", message: "Invalid pit index." };
    }
    if (ownerOfPit(pitIndex, state.pitsPerPlayer) !== playerId) {
      return { ok: false, reason: "opponent_pit", message: "Select a pit on your own row." };
    }
    if (state.blocked[pitIndex]) {
      return { ok: false, reason: "blocked_pit", message: "That pit is burnt (blocked) this round." };
    }
    if (state.board[pitIndex] <= 0) {
      return { ok: false, reason: "empty_pit", message: "Cannot select an empty pit." };
    }
    return { ok: true, pitIndex, seedCount: state.board[pitIndex] };
  }

  /**
   * Pick up all seeds from pitIndex, mutating the given working state.
   */
  function pickUpSeeds(state, pitIndex) {
    const seeds = state.board[pitIndex] || 0;
    state.board[pitIndex] = 0;
    return { pitIndex, seeds };
  }

  /**
   * Check and apply the optional Pasu (பசு / Cow) rule on pitIndex.
   * When a pit contains exactly pasuCount (4) seeds, harvest them immediately.
   * Regional owner option:
   *   - "row_owner" (default, Tamil Nadu): owner of that pit's row receives the 4 seeds.
   *   - "active_player": the active player receives the 4 seeds.
   */
  function applyPasuRule(state, pitIndex, activePlayer) {
    if (!state.rules || !state.rules.pasuEnabled) {
      return { triggered: false, pitIndex, seeds: 0, awardedTo: null };
    }
    const targetCount = state.rules.pasuCount || TRAD.pasuCount;
    if (state.board[pitIndex] !== targetCount) {
      return { triggered: false, pitIndex, seeds: 0, awardedTo: null };
    }
    const seeds = state.board[pitIndex];
    state.board[pitIndex] = 0;
    const awardedTo = state.rules.pasuOwner === "active_player"
      ? activePlayer
      : ownerOfPit(pitIndex, state.pitsPerPlayer);
    state.scores[awardedTo] += seeds;
    state.stats.pasuCount[awardedTo] += 1;
    return {
      triggered: true,
      pitIndex,
      seeds,
      awardedTo,
      ownerMode: state.rules.pasuOwner
    };
  }

  /**
   * Sow `seeds` one by one starting AFTER `startIndex` in counter-clockwise order.
   * Applies Pasu immediately whenever a pit reaches exactly 4 seeds (if enabled).
   * Mutates the provided working state.
   */
  function sowSeeds(state, startIndex, seeds, options) {
    const opts = options || {};
    const activePlayer = typeof opts.activePlayer === "number" ? opts.activePlayer : state.activePlayer;
    const recordSteps = Array.isArray(opts.steps) ? opts.steps : null;
    const pasuEvents = [];
    const drops = [];

    let cursor = startIndex;
    let remaining = seeds;
    let lastPit = startIndex;

    while (remaining > 0) {
      cursor = getNextPit(state, cursor);
      if (cursor === -1) break;
      state.board[cursor] += 1;
      remaining -= 1;
      lastPit = cursor;

      const countAfter = state.board[cursor];
      drops.push({ pitIndex: cursor, countAfter });
      if (recordSteps) {
        recordSteps.push({
          type: "drop",
          pitIndex: cursor,
          countAfter,
          handRemaining: remaining,
          playerId: activePlayer
        });
      }

      const pasu = applyPasuRule(state, cursor, activePlayer);
      if (pasu.triggered) {
        pasuEvents.push(pasu);
        if (recordSteps) {
          recordSteps.push({
            type: "pasu",
            pitIndex: cursor,
            seeds: pasu.seeds,
            awardedTo: pasu.awardedTo,
            countAfter: 0,
            scores: state.scores.slice()
          });
        }
      }
    }

    return { lastPit, drops, pasuEvents, unplacedSeeds: remaining };
  }

  /**
   * Perform full relay sowing from startPitIndex on the provided working state:
   * - Pick up all seeds from startPitIndex and sow them.
   * - Inspect nextPit = getNextPit(state, lastPit).
   * - While board[nextPit] > 0, scoop all seeds from nextPit and continue sowing.
   * - Stop when board[nextPit] === 0 (or safety cycle guard reached).
   */
  function performRelaySowing(state, startPitIndex, options) {
    const opts = options || {};
    const activePlayer = typeof opts.activePlayer === "number" ? opts.activePlayer : state.activePlayer;
    const steps = Array.isArray(opts.steps) ? opts.steps : [];
    const maxRelaySteps = (state.rules && state.rules.maxRelaySteps) || TRAD.maxRelaySteps;

    const allPasuEvents = [];
    const visitedRelayPits = [];
    let relayCount = 0;
    let cycleGuardTriggered = false;

    const initialPick = pickUpSeeds(state, startPitIndex);
    steps.push({
      type: "pickup",
      pitIndex: startPitIndex,
      seeds: initialPick.seeds,
      playerId: activePlayer
    });

    let sowResult = sowSeeds(state, startPitIndex, initialPick.seeds, {
      activePlayer,
      steps
    });
    allPasuEvents.push.apply(allPasuEvents, sowResult.pasuEvents);

    let lastPit = sowResult.lastPit;
    let nextPit = getNextPit(state, lastPit);

    while (nextPit !== -1 && state.board[nextPit] > 0) {
      if (relayCount >= maxRelaySteps) {
        cycleGuardTriggered = true;
        break;
      }
      relayCount += 1;
      visitedRelayPits.push(nextPit);
      const relayPick = pickUpSeeds(state, nextPit);
      steps.push({
        type: "relay_pickup",
        pitIndex: nextPit,
        seeds: relayPick.seeds,
        relayCount,
        playerId: activePlayer
      });

      sowResult = sowSeeds(state, nextPit, relayPick.seeds, {
        activePlayer,
        steps
      });
      allPasuEvents.push.apply(allPasuEvents, sowResult.pasuEvents);

      lastPit = sowResult.lastPit;
      nextPit = getNextPit(state, lastPit);
    }

    steps.push({
      type: "stop_empty",
      lastPit,
      emptyPit: nextPit,
      playerId: activePlayer
    });

    return {
      startPit: startPitIndex,
      lastPit,
      emptyPit: nextPit,
      relayCount,
      visitedRelayPits,
      pasuEvents: allPasuEvents,
      cycleGuardTriggered
    };
  }

  /**
   * Traditional Gap Capture (isolated from other rules for future variants):
   * When sowing stops because `nextPit` (the pit immediately following `lastPit`)
   * is empty, inspect `capturePit = getNextPit(state, nextPit)`.
   * If `capturePit` contains seeds, capture them all to the active player's store.
   * Mutates the provided working state.
   */
  function checkCapture(state, lastPitIndex) {
    if (state.rules && state.rules.captureVariant === "none") {
      return { captured: false, emptyPit: -1, capturePit: -1, seeds: 0, awardedTo: null, skippedByVariant: true };
    }

    const emptyPit = getNextPit(state, lastPitIndex);
    if (emptyPit === -1 || state.board[emptyPit] > 0) {
      return { captured: false, emptyPit, capturePit: -1, seeds: 0, awardedTo: null };
    }

    const capturePit = getNextPit(state, emptyPit);
    if (capturePit === -1 || capturePit === emptyPit) {
      return { captured: false, emptyPit, capturePit, seeds: 0, awardedTo: null };
    }

    const seeds = state.board[capturePit] || 0;
    if (seeds <= 0) {
      return { captured: false, emptyPit, capturePit, seeds: 0, awardedTo: null };
    }

    state.board[capturePit] = 0;
    state.scores[state.activePlayer] += seeds;
    state.stats.totalCaptures[state.activePlayer] += seeds;

    return {
      captured: true,
      emptyPit,
      capturePit,
      seeds,
      awardedTo: state.activePlayer
    };
  }

  /**
   * Switch active player between 0 and 1. Mutates working state and increments turnNumber.
   */
  function switchPlayer(state) {
    state.activePlayer = state.activePlayer === 0 ? 1 : 0;
    state.turnNumber += 1;
    return state.activePlayer;
  }

  /**
   * Check whether the current round has ended (board empty or active player cannot move).
   */
  function checkRoundEnd(state) {
    if (!state || state.isGameOver) {
      return { ended: true, reason: "game_over", emptyPlayerId: null };
    }
    if (getBoardSeedCount(state) === 0) {
      return { ended: true, reason: "board_empty", emptyPlayerId: state.activePlayer };
    }
    const valid = getValidMoves(state, state.activePlayer);
    if (valid.length === 0) {
      return { ended: true, reason: "no_valid_moves", emptyPlayerId: state.activePlayer };
    }
    return { ended: false, reason: null, emptyPlayerId: null };
  }

  /**
   * Sweep all remaining seeds sitting on each player's row into that owner's store.
   * Mutates the provided working state.
   */
  function sweepRemainingSeeds(state) {
    const swept = [0, 0];
    const sweptPits = [];
    for (let pid = 0; pid < 2; pid++) {
      const indices = getPlayerPitIndices(state, pid);
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        const count = state.board[idx] || 0;
        if (count > 0) {
          state.board[idx] = 0;
          state.scores[pid] += count;
          swept[pid] += count;
          sweptPits.push({ pitIndex: idx, seeds: count, awardedTo: pid });
        }
      }
    }
    return { swept, sweptPits };
  }

  /**
   * Refill both players' pits left-to-right from their captured stores.
   * Unfilled pits become burnt/blocked for the new round.
   * Re-opening previously burnt pits occurs naturally if a player regains enough seeds.
   */
  function startNextRound(state) {
    const s = cloneState(state);
    const n = s.pitsPerPlayer;
    const perPit = s.seedsPerPit;
    const filledCounts = [0, 0];
    const blockedCounts = [0, 0];

    for (let pid = 0; pid < 2; pid++) {
      const indices = getPlayerPitIndices(s, pid);
      for (let i = 0; i < n; i++) {
        const idx = indices[i];
        if (s.scores[pid] >= perPit) {
          s.scores[pid] -= perPit;
          s.board[idx] = perPit;
          s.blocked[idx] = false;
          filledCounts[pid] += 1;
        } else {
          s.board[idx] = 0;
          s.blocked[idx] = true;
          blockedCounts[pid] += 1;
        }
      }
    }

    s.roundNumber += 1;
    // Choose next starter: player with more seeds (or current active player if equal)
    const p0Total = s.scores[0] + filledCounts[0] * perPit;
    const p1Total = s.scores[1] + filledCounts[1] * perPit;
    s.activePlayer = p0Total > p1Total ? 0 : (p1Total > p0Total ? 1 : s.activePlayer);

    return {
      state: s,
      filledCounts,
      blockedCounts
    };
  }

  /**
   * Check whether the game has reached its final condition.
   */
  function checkGameOver(state) {
    if (!state) return true;
    if (state.isGameOver) return true;
    const boardSeeds = getBoardSeedCount(state);
    if (boardSeeds === 0) {
      if (state.rules.roundVariant === "single_round") return true;
      const perPit = state.seedsPerPit;
      if (state.scores[0] < perPit || state.scores[1] < perPit) return true;
      if (state.roundNumber >= (state.rules.maxRounds || TRAD.maxRounds)) return true;
    }
    return false;
  }

  function calculateScores(state) {
    const p0OnBoard = getPlayerPitIndices(state, 0).reduce((acc, idx) => acc + (state.board[idx] || 0), 0);
    const p1OnBoard = getPlayerPitIndices(state, 1).reduce((acc, idx) => acc + (state.board[idx] || 0), 0);
    return {
      captured: [state.scores[0] || 0, state.scores[1] || 0],
      onBoard: [p0OnBoard, p1OnBoard],
      totalOnBoard: p0OnBoard + p1OnBoard,
      totals: [(state.scores[0] || 0) + p0OnBoard, (state.scores[1] || 0) + p1OnBoard]
    };
  }

  function getWinner(state) {
    if (!state) return { winner: null, isTie: false, scores: [0, 0] };
    const s0 = state.scores[0] || 0;
    const s1 = state.scores[1] || 0;
    if (s0 > s1) return { winner: 0, isTie: false, scores: [s0, s1] };
    if (s1 > s0) return { winner: 1, isTie: false, scores: [s0, s1] };
    return { winner: null, isTie: true, scores: [s0, s1] };
  }

  /**
   * Verify that zero seeds have been created or lost anywhere on board or stores.
   */
  function validateSeedConservation(state) {
    if (!state || !Array.isArray(state.board) || !Array.isArray(state.scores)) {
      return { valid: false, expected: 0, actual: 0, boardSeeds: 0, storeSeeds: 0, reason: "invalid_state" };
    }
    let boardSeeds = 0;
    for (let i = 0; i < state.board.length; i++) {
      const c = state.board[i];
      if (!Number.isInteger(c) || c < 0) {
        return { valid: false, expected: state.totalStartingSeeds, actual: -1, boardSeeds, storeSeeds: 0, reason: "negative_or_nonint_pit" };
      }
      boardSeeds += c;
    }
    let storeSeeds = 0;
    for (let p = 0; p < state.scores.length; p++) {
      const sc = state.scores[p];
      if (!Number.isInteger(sc) || sc < 0) {
        return { valid: false, expected: state.totalStartingSeeds, actual: -1, boardSeeds, storeSeeds, reason: "negative_or_nonint_score" };
      }
      storeSeeds += sc;
    }
    const actual = boardSeeds + storeSeeds;
    const expected = state.totalStartingSeeds;
    return {
      valid: actual === expected,
      expected,
      actual,
      boardSeeds,
      storeSeeds,
      reason: actual === expected ? null : "sum_mismatch"
    };
  }

  /**
   * Execute a full deterministic player turn (pure: does not mutate input state).
   * Returns { ok, state, events, steps, conservation }.
   */
  function executeTurn(inputState, playerId, pitIndex) {
    const check = selectPit(inputState, playerId, pitIndex);
    if (!check.ok) {
      return { ok: false, reason: check.reason, message: check.message, state: inputState };
    }

    let state = cloneState(inputState);
    const steps = [];
    const actingPlayer = state.activePlayer;

    // 1. Relay sowing (with immediate Pasu rule inside sowSeeds if enabled)
    const relay = performRelaySowing(state, pitIndex, { activePlayer: actingPlayer, steps });
    if (relay.relayCount > state.stats.longestRelay) {
      state.stats.longestRelay = relay.relayCount;
    }

    // 2. Traditional gap capture when sowing stops because next pit is empty
    const capture = relay.cycleGuardTriggered
      ? { captured: false, emptyPit: relay.emptyPit, capturePit: -1, seeds: 0, awardedTo: null, cycleGuardTriggered: true }
      : checkCapture(state, relay.lastPit);

    if (capture.captured) {
      steps.push({
        type: "capture",
        emptyPit: capture.emptyPit,
        capturePit: capture.capturePit,
        seeds: capture.seeds,
        awardedTo: capture.awardedTo,
        scores: state.scores.slice()
      });
    } else {
      steps.push({
        type: "no_capture",
        emptyPit: capture.emptyPit,
        capturePit: capture.capturePit
      });
    }

    // 3. Switch turn to the other player
    const prevTurnNumber = state.turnNumber;
    switchPlayer(state);

    // 4. Record turn summary
    state.lastMove = {
      turnNumber: prevTurnNumber,
      roundNumber: state.roundNumber,
      playerId: actingPlayer,
      startPit: pitIndex,
      lastPit: relay.lastPit,
      emptyPit: relay.emptyPit,
      relayCount: relay.relayCount,
      visitedRelayPits: relay.visitedRelayPits.slice(),
      pasuEvents: relay.pasuEvents.slice(),
      capture,
      cycleGuardTriggered: Boolean(relay.cycleGuardTriggered)
    };

    // 5. Check round end & game progression
    const roundCheck = checkRoundEnd(state);
    let roundEvent = null;
    let gameOverEvent = null;

    if (roundCheck.ended) {
      const preSweepScores = state.scores.slice();
      const sweep = sweepRemainingSeeds(state);
      state.stats.roundsCompleted += 1;

      steps.push({
        type: "sweep",
        reason: roundCheck.reason,
        emptyPlayerId: roundCheck.emptyPlayerId,
        swept: sweep.swept.slice(),
        sweptPits: sweep.sweptPits,
        scores: state.scores.slice()
      });

      const finishedRound = state.roundNumber;
      const shouldEndGame = checkGameOver(state);

      if (shouldEndGame) {
        const result = getWinner(state);
        state.isGameOver = true;
        state.winner = result.winner;
        state.isTie = result.isTie;
        roundEvent = {
          roundNumber: finishedRound,
          reason: roundCheck.reason,
          emptyPlayerId: roundCheck.emptyPlayerId,
          preSweepScores,
          swept: sweep.swept.slice(),
          postSweepScores: state.scores.slice(),
          nextRoundStarted: false
        };
        gameOverEvent = {
          winner: result.winner,
          isTie: result.isTie,
          scores: result.scores.slice(),
          roundNumber: finishedRound
        };
        state.lastRoundSummary = roundEvent;
        steps.push({
          type: "game_over",
          winner: result.winner,
          isTie: result.isTie,
          scores: result.scores.slice(),
          roundNumber: finishedRound
        });
      } else {
        const postSweepScores = state.scores.slice();
        const refill = startNextRound(state);
        state = refill.state;
        roundEvent = {
          roundNumber: finishedRound,
          nextRoundNumber: state.roundNumber,
          reason: roundCheck.reason,
          emptyPlayerId: roundCheck.emptyPlayerId,
          preSweepScores,
          swept: sweep.swept.slice(),
          postSweepScores,
          filledCounts: refill.filledCounts,
          blockedCounts: refill.blockedCounts,
          nextRoundStarted: true
        };
        state.lastRoundSummary = roundEvent;
        steps.push({
          type: "round_refill",
          roundNumber: finishedRound,
          nextRoundNumber: state.roundNumber,
          filledCounts: refill.filledCounts,
          blockedCounts: refill.blockedCounts,
          board: state.board.slice(),
          blocked: state.blocked.slice(),
          scores: state.scores.slice(),
          activePlayer: state.activePlayer
        });
      }
    }

    const conservation = validateSeedConservation(state);
    return {
      ok: true,
      state,
      events: {
        relay,
        capture,
        pasu: relay.pasuEvents,
        round: roundEvent,
        gameOver: gameOverEvent
      },
      steps,
      conservation
    };
  }

  /**
   * Preview what selecting pitIndex will do without mutating state (for Practice Mode).
   */
  function previewMove(state, playerId, pitIndex) {
    const res = executeTurn(state, playerId, pitIndex);
    if (!res.ok) return null;
    const m = res.state.lastMove;
    const myPasuSeeds = (m.pasuEvents || [])
      .filter((p) => p.awardedTo === playerId)
      .reduce((acc, p) => acc + p.seeds, 0);
    const oppPasuSeeds = (m.pasuEvents || [])
      .filter((p) => p.awardedTo !== playerId)
      .reduce((acc, p) => acc + p.seeds, 0);
    return {
      pitIndex,
      seedsPicked: state.board[pitIndex],
      relayCount: m.relayCount,
      visitedRelayPits: m.visitedRelayPits,
      lastPit: m.lastPit,
      emptyPit: m.emptyPit,
      capture: m.capture,
      pasuEvents: m.pasuEvents,
      myPasuSeeds,
      oppPasuSeeds,
      totalMyGain: (m.capture.captured ? m.capture.seeds : 0) + myPasuSeeds,
      endsRound: Boolean(res.events.round),
      endsGame: Boolean(res.events.gameOver)
    };
  }

  return {
    cloneState,
    initializeBoard,
    initializeGame,
    ownerOfPit,
    getPlayerPitIndices,
    getNextPit,
    getValidMoves,
    getBoardSeedCount,
    selectPit,
    pickUpSeeds,
    sowSeeds,
    performRelaySowing,
    checkCapture,
    applyPasuRule,
    switchPlayer,
    checkRoundEnd,
    sweepRemainingSeeds,
    startNextRound,
    checkGameOver,
    calculateScores,
    getWinner,
    validateSeedConservation,
    executeTurn,
    previewMove
  };
});
