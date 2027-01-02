/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — Pure Deterministic Game Logic Engine
   Zero DOM dependencies. Works in browser (window.GaayichaKhelLogic) and Node.
   Implements:
     1. Select non-empty box belonging to active (non-eliminated) player.
     2. Relay sowing 1 by 1 clockwise, SKIPPING eliminated players' boxes.
        When a lap ends, if the next ACTIVE box is NOT empty, pick up ALL
        pieces from that box and continue sowing again! Repeat until the next
        ACTIVE box IS empty. Never stop/collect mid-drop at 3.
     3. Three-piece collection (गाय नियम): AFTER all relay sowing ends, check
        all active (non-eliminated) boxes. Any box with EXACTLY 3 pieces is
        emptied and awarded to THAT box's owner.
     4. Empty-box collection: when sowing ends and next ACTIVE box is empty,
        inspect the ACTIVE box immediately AFTER that empty box. If non-empty,
        the active player collects ALL of its pieces and the turn ends.
     5. Permanent elimination: if ALL 5 boxes of any player become empty, that
        player is marked eliminated (`eliminated[p] = true`). They are NOT
        allowed in future turns AND their boxes are skipped (no longer used).
     6. Last player standing sweep:
        - 2 players: if either player is eliminated, the other collects ALL
          remaining pieces and the game ends.
        - 3–6 players: play continues among remaining active players; when only
          1 non-eliminated player remains, that player collects ALL remaining
          pieces on the board and the game ends.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const Config =
    typeof module === "object" && module.exports
      ? require("./config.js")
      : root.GaayichaKhelConfig;
  const api = factory(Config);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.GaayichaKhelLogic = api;
})(typeof window !== "undefined" ? window : globalThis, function (Config) {
  "use strict";

  const MIN_PLAYERS = Config ? Config.MIN_PLAYERS : 2;
  const MAX_PLAYERS = Config ? Config.MAX_PLAYERS : 6;
  const BOXES_PER_PLAYER = Config ? Config.BOXES_PER_PLAYER : 5;
  const INITIAL_PIECES_PER_BOX = Config ? Config.INITIAL_PIECES_PER_BOX : 5;
  const THREE_PIECE_TARGET = Config ? Config.THREE_PIECE_TARGET : 3;
  const MAX_RELAY_LAPS = 250;

  function clampPlayerCount(count) {
    const num = Math.floor(Number(count));
    if (!Number.isFinite(num)) return MIN_PLAYERS;
    return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, num));
  }

  function sanitizeName(name, playerId) {
    const fallback = "Player " + (playerId + 1);
    if (typeof name !== "string") return fallback;
    const trimmed = name.trim().slice(0, 18);
    return trimmed.length > 0 ? trimmed : fallback;
  }

  function sanitizePlayerType(type) {
    return type === "computer" ? "computer" : "human";
  }

  function sanitizeMode(mode) {
    return mode === "relaxed" ? "relaxed" : "normal";
  }

  function coordsToPosition(playerId, boxIndex, boxesPerPlayer) {
    const bpp = boxesPerPlayer || BOXES_PER_PLAYER;
    return playerId * bpp + boxIndex;
  }

  function positionToCoords(position, boxesPerPlayer) {
    const bpp = boxesPerPlayer || BOXES_PER_PLAYER;
    return {
      position,
      playerId: Math.floor(position / bpp),
      boxIndex: position % bpp
    };
  }

  function isPlayerEliminated(state, playerId) {
    return Boolean(state && Array.isArray(state.eliminated) && state.eliminated[playerId]);
  }

  function isComputerPlayer(state, playerId) {
    return Boolean(state && Array.isArray(state.playerTypes) && state.playerTypes[playerId] === "computer");
  }

  function cloneState(state) {
    const count = state.playerCount;
    return {
      playerCount: count,
      boxesPerPlayer: state.boxesPerPlayer,
      initialPiecesPerBox: state.initialPiecesPerBox,
      totalStartingPieces: state.totalStartingPieces,
      mode: state.mode,
      board: state.board.slice(),
      scores: state.scores.slice(),
      eliminated: Array.isArray(state.eliminated)
        ? state.eliminated.map(Boolean)
        : new Array(count).fill(false),
      playerNames: state.playerNames.slice(),
      playerTypes: Array.isArray(state.playerTypes)
        ? state.playerTypes.map(sanitizePlayerType)
        : new Array(count).fill("human"),
      activePlayer: state.activePlayer,
      turnNumber: state.turnNumber,
      isGameOver: Boolean(state.isGameOver),
      lastMove: state.lastMove ? JSON.parse(JSON.stringify(state.lastMove)) : null,
      sweepResult: state.sweepResult ? JSON.parse(JSON.stringify(state.sweepResult)) : null,
      stats: state.stats
        ? {
            totalThreePieceCaptures: state.stats.totalThreePieceCaptures || 0,
            totalEmptyBoxCaptures: state.stats.totalEmptyBoxCaptures || 0,
            piecesCapturedByThreeRule: state.stats.piecesCapturedByThreeRule || 0,
            piecesCapturedByEmptyRule: state.stats.piecesCapturedByEmptyRule || 0,
            piecesCapturedBySweep: state.stats.piecesCapturedBySweep || 0,
            totalMoves: state.stats.totalMoves || 0,
            totalRelayLaps: state.stats.totalRelayLaps || 0,
            perPlayerThreeCaptures: Array.isArray(state.stats.perPlayerThreeCaptures)
              ? state.stats.perPlayerThreeCaptures.slice()
              : new Array(count).fill(0),
            perPlayerEmptyCaptures: Array.isArray(state.stats.perPlayerEmptyCaptures)
              ? state.stats.perPlayerEmptyCaptures.slice()
              : new Array(count).fill(0),
            perPlayerSweepCaptures: Array.isArray(state.stats.perPlayerSweepCaptures)
              ? state.stats.perPlayerSweepCaptures.slice()
              : new Array(count).fill(0)
          }
        : {
            totalThreePieceCaptures: 0,
            totalEmptyBoxCaptures: 0,
            piecesCapturedByThreeRule: 0,
            piecesCapturedByEmptyRule: 0,
            piecesCapturedBySweep: 0,
            totalMoves: 0,
            totalRelayLaps: 0,
            perPlayerThreeCaptures: new Array(count).fill(0),
            perPlayerEmptyCaptures: new Array(count).fill(0),
            perPlayerSweepCaptures: new Array(count).fill(0)
          }
    };
  }

  function initializeBoard(playerCount, piecesPerBox) {
    const count = clampPlayerCount(playerCount);
    const initial =
      typeof piecesPerBox === "number" && Number.isFinite(piecesPerBox) && piecesPerBox >= 0
        ? Math.floor(piecesPerBox)
        : INITIAL_PIECES_PER_BOX;
    return new Array(count * BOXES_PER_PLAYER).fill(initial);
  }

  function initializeGame(playerCount, options) {
    const opts = options || {};
    const count = clampPlayerCount(playerCount);
    const piecesPerBox =
      typeof opts.piecesPerBox === "number" && Number.isFinite(opts.piecesPerBox) && opts.piecesPerBox >= 0
        ? Math.floor(opts.piecesPerBox)
        : INITIAL_PIECES_PER_BOX;
    const board = initializeBoard(count, piecesPerBox);
    const totalStartingPieces = count * BOXES_PER_PLAYER * piecesPerBox;
    const providedNames = Array.isArray(opts.playerNames) ? opts.playerNames : [];
    const providedTypes = Array.isArray(opts.playerTypes) ? opts.playerTypes : [];
    const playerNames = [];
    const playerTypes = [];
    for (let i = 0; i < count; i++) {
      playerTypes.push(sanitizePlayerType(providedTypes[i]));
      playerNames.push(sanitizeName(providedNames[i], i));
    }
    const startingPlayer =
      typeof opts.startingPlayer === "number" && opts.startingPlayer >= 0 && opts.startingPlayer < count
        ? Math.floor(opts.startingPlayer)
        : 0;

    return {
      playerCount: count,
      boxesPerPlayer: BOXES_PER_PLAYER,
      initialPiecesPerBox: piecesPerBox,
      totalStartingPieces,
      mode: sanitizeMode(opts.mode),
      board,
      scores: new Array(count).fill(0),
      eliminated: new Array(count).fill(false),
      playerNames,
      playerTypes,
      activePlayer: startingPlayer,
      turnNumber: 1,
      isGameOver: totalStartingPieces === 0,
      lastMove: null,
      sweepResult: null,
      stats: {
        totalThreePieceCaptures: 0,
        totalEmptyBoxCaptures: 0,
        piecesCapturedByThreeRule: 0,
        piecesCapturedByEmptyRule: 0,
        piecesCapturedBySweep: 0,
        totalMoves: 0,
        totalRelayLaps: 0,
        perPlayerThreeCaptures: new Array(count).fill(0),
        perPlayerEmptyCaptures: new Array(count).fill(0),
        perPlayerSweepCaptures: new Array(count).fill(0)
      }
    };
  }

  /**
   * Returns the next position clockwise.
   * When passed a `state` object (or eliminated array) as the 2nd arg,
   * automatically SKIPS every box belonging to an eliminated player!
   */
  function getNextBox(currentPosition, totalBoxesOrState) {
    if (totalBoxesOrState && typeof totalBoxesOrState === "object" && Array.isArray(totalBoxesOrState.board)) {
      const state = totalBoxesOrState;
      const total = state.board.length;
      const bpp = state.boxesPerPlayer || BOXES_PER_PLAYER;
      const startPos =
        typeof currentPosition === "number"
          ? currentPosition
          : typeof currentPosition.position === "number"
            ? currentPosition.position
            : coordsToPosition(currentPosition.playerId, currentPosition.boxIndex, bpp);

      let pos = ((Math.floor(startPos) % total) + total) % total;
      for (let step = 0; step < total; step++) {
        pos = (pos + 1) % total;
        const owner = Math.floor(pos / bpp);
        if (!isPlayerEliminated(state, owner)) {
          return typeof currentPosition === "number" ? pos : positionToCoords(pos, bpp);
        }
      }
      // Fallback if all players eliminated
      const fallback = (startPos + 1) % total;
      return typeof currentPosition === "number" ? fallback : positionToCoords(fallback, bpp);
    }

    const total = Math.max(1, Math.floor(Number(totalBoxesOrState) || BOXES_PER_PLAYER * MIN_PLAYERS));
    if (typeof currentPosition === "number") {
      return ((Math.floor(currentPosition) % total) + total + 1) % total;
    }
    if (currentPosition && typeof currentPosition === "object") {
      const pos =
        typeof currentPosition.position === "number"
          ? currentPosition.position
          : coordsToPosition(currentPosition.playerId, currentPosition.boxIndex, BOXES_PER_PLAYER);
      const nextPos = ((Math.floor(pos) % total) + total + 1) % total;
      return positionToCoords(nextPos, BOXES_PER_PLAYER);
    }
    return 0;
  }

  /**
   * Ordered list of flat box indices that are currently in play (non-eliminated owners).
   */
  function getActivePositions(state) {
    const active = [];
    for (let pos = 0; pos < state.board.length; pos++) {
      const owner = Math.floor(pos / state.boxesPerPlayer);
      if (!isPlayerEliminated(state, owner)) {
        active.push(pos);
      }
    }
    return active;
  }

  function getActivePlayers(state) {
    const alive = [];
    for (let p = 0; p < state.playerCount; p++) {
      if (!isPlayerEliminated(state, p)) alive.push(p);
    }
    return alive;
  }

  function getPlayerBoardPieces(state, playerId) {
    const start = playerId * state.boxesPerPlayer;
    let sum = 0;
    for (let b = 0; b < state.boxesPerPlayer; b++) {
      sum += state.board[start + b] || 0;
    }
    return sum;
  }

  function getTotalBoardPieces(state) {
    let sum = 0;
    for (let i = 0; i < state.board.length; i++) {
      sum += state.board[i] || 0;
    }
    return sum;
  }

  function getValidBoxesForPlayer(state, playerId) {
    const valid = [];
    if (playerId < 0 || playerId >= state.playerCount) return valid;
    if (isPlayerEliminated(state, playerId)) return valid;
    const start = playerId * state.boxesPerPlayer;
    for (let b = 0; b < state.boxesPerPlayer; b++) {
      if (state.board[start + b] > 0) valid.push(b);
    }
    return valid;
  }

  /**
   * Rule 1: Validate box selection & pick up all pieces.
   */
  function selectBox(state, playerId, boxIndex) {
    if (!state || state.isGameOver) {
      return { ok: false, reason: "game-over", message: "The game is already over." };
    }
    if (isPlayerEliminated(state, playerId)) {
      return {
        ok: false,
        reason: "player-eliminated",
        message: state.playerNames[playerId] + " is eliminated (boxes are out of play)."
      };
    }
    if (playerId !== state.activePlayer) {
      return {
        ok: false,
        reason: "not-active-player",
        message: "Only " + state.playerNames[state.activePlayer] + " can select a box right now."
      };
    }
    if (!Number.isInteger(boxIndex) || boxIndex < 0 || boxIndex >= state.boxesPerPlayer) {
      return { ok: false, reason: "invalid-box", message: "Please select a valid box." };
    }

    const pos = coordsToPosition(playerId, boxIndex, state.boxesPerPlayer);
    const pieces = state.board[pos];
    if (!pieces || pieces <= 0) {
      return { ok: false, reason: "empty-box", message: "That box is empty. Choose a box with pieces." };
    }

    const next = cloneState(state);
    next.board[pos] = 0;

    return {
      ok: true,
      state: next,
      playerId,
      boxIndex,
      position: pos,
      pickedUpCount: pieces
    };
  }

  /**
   * Rule 2: Relay Sowing (skipping eliminated players' boxes completely!).
   */
  function sowPieces(state, playerId, boxIndex, pickedUpCountOverride, options) {
    const opts = options || {};
    const allowRelay = opts.relay !== false;
    const startPos = coordsToPosition(playerId, boxIndex, state.boxesPerPlayer);
    let next = cloneState(state);
    let initialPickedUp = 0;

    if (typeof pickedUpCountOverride === "number") {
      initialPickedUp = Math.floor(pickedUpCountOverride);
    } else {
      initialPickedUp = next.board[startPos];
      if (!initialPickedUp || initialPickedUp <= 0) {
        return {
          ok: false,
          reason: "empty-box",
          message: "Cannot sow from an empty box.",
          state
        };
      }
      next.board[startPos] = 0;
    }

    const laps = [];
    const allDrops = [];
    const seenRelayStates = new Set();
    let cycleDetected = false;

    let currentPickupPos = startPos;
    let handCount = initialPickedUp;
    let cursor = startPos;
    let globalStep = 0;
    let lapIndex = 0;

    while (handCount > 0 && lapIndex < MAX_RELAY_LAPS) {
      lapIndex += 1;
      const lapCoords = positionToCoords(currentPickupPos, next.boxesPerPlayer);
      const lapDrops = [];
      cursor = currentPickupPos;

      for (let s = 1; s <= handCount; s++) {
        cursor = getNextBox(cursor, next);
        next.board[cursor] = (next.board[cursor] || 0) + 1;
        globalStep += 1;
        const c = positionToCoords(cursor, next.boxesPerPlayer);
        const dropEvent = {
          lap: lapIndex,
          stepInLap: s,
          step: globalStep,
          position: cursor,
          playerId: c.playerId,
          boxIndex: c.boxIndex,
          countAfterDrop: next.board[cursor],
          isThreeDuringSowing: next.board[cursor] === THREE_PIECE_TARGET
        };
        lapDrops.push(dropEvent);
        allDrops.push(dropEvent);
      }

      const nextPos = getNextBox(cursor, next);
      const nextCount = next.board[nextPos] || 0;
      const willRelay = allowRelay && nextCount > 0;

      laps.push({
        lap: lapIndex,
        pickupPosition: currentPickupPos,
        pickupPlayerId: lapCoords.playerId,
        pickupBoxIndex: lapCoords.boxIndex,
        pickedUpCount: handCount,
        lastPosition: cursor,
        nextPosition: nextPos,
        nextCountBeforeRelay: nextCount,
        relayed: willRelay,
        drops: lapDrops
      });

      if (!willRelay) break;

      const stateKey = next.board.join(",") + "|" + nextPos;
      if (seenRelayStates.has(stateKey)) {
        cycleDetected = true;
        laps[laps.length - 1].relayed = false;
        laps[laps.length - 1].cycleStopped = true;
        break;
      }
      seenRelayStates.add(stateKey);

      handCount = nextCount;
      next.board[nextPos] = 0;
      currentPickupPos = nextPos;
    }

    if (lapIndex >= MAX_RELAY_LAPS && laps.length > 0 && laps[laps.length - 1].relayed) {
      cycleDetected = true;
      laps[laps.length - 1].relayed = false;
      laps[laps.length - 1].cycleStopped = true;
    }

    const lastCoords = positionToCoords(cursor, next.boxesPerPlayer);
    const nextAfterEnd = getNextBox(cursor, next);
    return {
      ok: true,
      state: next,
      startPosition: startPos,
      pickedUpCount: initialPickedUp,
      lastPosition: cursor,
      lastPlayerId: lastCoords.playerId,
      lastBoxIndex: lastCoords.boxIndex,
      nextPositionAfterEnd: nextAfterEnd,
      laps,
      relayCount: Math.max(0, laps.length - 1),
      drops: allDrops,
      cycleDetected
    };
  }

  /**
   * Rule 3: Three-piece collection (गाय नियम) on active boxes after relay ends.
   */
  function collectThreePieceBoxes(state) {
    const next = cloneState(state);
    const captures = [];
    let totalCollected = 0;

    for (let pos = 0; pos < next.board.length; pos++) {
      const ownerId = Math.floor(pos / next.boxesPerPlayer);
      if (isPlayerEliminated(next, ownerId)) continue;
      if (next.board[pos] === THREE_PIECE_TARGET) {
        const coords = positionToCoords(pos, next.boxesPerPlayer);
        next.board[pos] = 0;
        next.scores[ownerId] = (next.scores[ownerId] || 0) + THREE_PIECE_TARGET;
        totalCollected += THREE_PIECE_TARGET;

        next.stats.totalThreePieceCaptures += 1;
        next.stats.piecesCapturedByThreeRule += THREE_PIECE_TARGET;
        next.stats.perPlayerThreeCaptures[ownerId] =
          (next.stats.perPlayerThreeCaptures[ownerId] || 0) + THREE_PIECE_TARGET;

        captures.push({
          position: pos,
          playerId: ownerId,
          boxIndex: coords.boxIndex,
          ownerId,
          count: THREE_PIECE_TARGET,
          ownerNewScore: next.scores[ownerId]
        });
      }
    }

    return { state: next, captures, totalCollected };
  }

  /**
   * Rule 4: Empty-box collection (skips eliminated players' boxes).
   * When sowing ends at `lastPosition` and next ACTIVE box (`emptyPos`) is empty,
   * inspect the ACTIVE box immediately AFTER `emptyPos` (`capturePos`).
   * If `capturePos` has pieces, activePlayer collects ALL of them!
   */
  function collectAfterEmptyBox(state, lastPosition, activePlayerId) {
    const next = cloneState(state);
    const collectorId =
      typeof activePlayerId === "number" ? activePlayerId : next.activePlayer;
    const totalBoxes = next.board.length;
    const safeLast = ((Math.floor(lastPosition) % totalBoxes) + totalBoxes) % totalBoxes;
    const emptyPos = getNextBox(safeLast, next);
    const capturePos = getNextBox(emptyPos, next);

    const lastCoords = positionToCoords(safeLast, next.boxesPerPlayer);
    const emptyCoords = positionToCoords(emptyPos, next.boxesPerPlayer);
    const captureCoords = positionToCoords(capturePos, next.boxesPerPlayer);

    const nextBoxIsEmpty = (next.board[emptyPos] || 0) === 0;
    if (!nextBoxIsEmpty) {
      return {
        state: next,
        triggered: false,
        captured: false,
        lastPosition: safeLast,
        lastPlayerId: lastCoords.playerId,
        lastBoxIndex: lastCoords.boxIndex,
        emptyPosition: emptyPos,
        emptyPlayerId: emptyCoords.playerId,
        emptyBoxIndex: emptyCoords.boxIndex,
        capturePosition: capturePos,
        capturePlayerId: captureCoords.playerId,
        captureBoxIndex: captureCoords.boxIndex,
        nextPosition: capturePos,
        nextPlayerId: captureCoords.playerId,
        nextBoxIndex: captureCoords.boxIndex,
        collectorId,
        collectedCount: 0,
        collectorNewScore: next.scores[collectorId]
      };
    }

    const followingPieces = next.board[capturePos] || 0;
    if (followingPieces > 0) {
      next.board[capturePos] = 0;
      next.scores[collectorId] = (next.scores[collectorId] || 0) + followingPieces;
      next.stats.totalEmptyBoxCaptures += 1;
      next.stats.piecesCapturedByEmptyRule += followingPieces;
      next.stats.perPlayerEmptyCaptures[collectorId] =
        (next.stats.perPlayerEmptyCaptures[collectorId] || 0) + followingPieces;

      return {
        state: next,
        triggered: true,
        captured: true,
        lastPosition: safeLast,
        lastPlayerId: lastCoords.playerId,
        lastBoxIndex: lastCoords.boxIndex,
        emptyPosition: emptyPos,
        emptyPlayerId: emptyCoords.playerId,
        emptyBoxIndex: emptyCoords.boxIndex,
        capturePosition: capturePos,
        capturePlayerId: captureCoords.playerId,
        captureBoxIndex: captureCoords.boxIndex,
        nextPosition: capturePos,
        nextPlayerId: captureCoords.playerId,
        nextBoxIndex: captureCoords.boxIndex,
        collectorId,
        collectedCount: followingPieces,
        collectorNewScore: next.scores[collectorId]
      };
    }

    return {
      state: next,
      triggered: true,
      captured: false,
      lastPosition: safeLast,
      lastPlayerId: lastCoords.playerId,
      lastBoxIndex: lastCoords.boxIndex,
      emptyPosition: emptyPos,
      emptyPlayerId: emptyCoords.playerId,
      emptyBoxIndex: emptyCoords.boxIndex,
      capturePosition: capturePos,
      capturePlayerId: captureCoords.playerId,
      captureBoxIndex: captureCoords.boxIndex,
      nextPosition: capturePos,
      nextPlayerId: captureCoords.playerId,
      nextBoxIndex: captureCoords.boxIndex,
      collectorId,
      collectedCount: 0,
      collectorNewScore: next.scores[collectorId]
    };
  }

  /**
   * Rule 5: Mark any player whose 5 boxes are ALL empty as permanently eliminated.
   */
  function updateEliminatedPlayers(state) {
    const next = cloneState(state);
    const newlyEliminated = [];
    for (let p = 0; p < next.playerCount; p++) {
      if (!next.eliminated[p] && getPlayerBoardPieces(next, p) === 0) {
        next.eliminated[p] = true;
        newlyEliminated.push(p);
      }
    }
    return { state: next, newlyEliminated };
  }

  /**
   * Rule 6: Last-player-standing sweep!
   * When only ONE non-eliminated player remains (Case 1: 2P -> 1 left;
   * Case 2: 3P -> 2 eliminated, 1 left; etc.), that remaining player collects
   * ALL remaining pieces on the board and the game ends immediately!
   */
  function sweepRemainingToSurvivor(state) {
    const alive = getActivePlayers(state);
    if (alive.length !== 1) {
      return {
        state,
        swept: false,
        survivorId: null,
        collectedCount: 0,
        capturedBoxes: []
      };
    }

    const next = cloneState(state);
    const survivorId = alive[0];
    let collectedCount = 0;
    const capturedBoxes = [];

    for (let pos = 0; pos < next.board.length; pos++) {
      const cnt = next.board[pos] || 0;
      if (cnt > 0) {
        next.board[pos] = 0;
        collectedCount += cnt;
        capturedBoxes.push({ position: pos, count: cnt });
      }
    }

    if (collectedCount > 0) {
      next.scores[survivorId] = (next.scores[survivorId] || 0) + collectedCount;
      next.stats.piecesCapturedBySweep = (next.stats.piecesCapturedBySweep || 0) + collectedCount;
      next.stats.perPlayerSweepCaptures[survivorId] =
        (next.stats.perPlayerSweepCaptures[survivorId] || 0) + collectedCount;
    }

    next.sweepResult = {
      survivorId,
      survivorName: next.playerNames[survivorId],
      collectedCount,
      capturedBoxes
    };
    next.isGameOver = true;

    return {
      state: next,
      swept: true,
      survivorId,
      collectedCount,
      capturedBoxes
    };
  }

  function calculatePlayerScores(state) {
    const players = [];
    for (let i = 0; i < state.playerCount; i++) {
      const captured = state.scores[i] || 0;
      const onBoard = getPlayerBoardPieces(state, i);
      const eliminated = isPlayerEliminated(state, i);
      players.push({
        playerId: i,
        name: state.playerNames[i] || "Player " + (i + 1),
        type: isComputerPlayer(state, i) ? "computer" : "human",
        captured,
        onBoard,
        eliminated,
        totalOwnedNow: captured + onBoard,
        hasValidMove: !eliminated && onBoard > 0,
        threeRulePieces: (state.stats && state.stats.perPlayerThreeCaptures[i]) || 0,
        emptyRulePieces: (state.stats && state.stats.perPlayerEmptyCaptures[i]) || 0,
        sweepPieces: (state.stats && state.stats.perPlayerSweepCaptures && state.stats.perPlayerSweepCaptures[i]) || 0
      });
    }

    const totalOnBoard = getTotalBoardPieces(state);
    const totalCollected = state.scores.reduce((acc, s) => acc + (s || 0), 0);

    return {
      players,
      totalStartingPieces: state.totalStartingPieces,
      totalOnBoard,
      totalCollected
    };
  }

  /**
   * Game ends when:
   *  - All boxes are empty, OR
   *  - Only 1 (or 0) non-eliminated player remains (last survivor sweeps all!).
   */
  function checkGameOver(state) {
    if (getTotalBoardPieces(state) === 0) return true;
    const alive = getActivePlayers(state);
    if (alive.length <= 1) return true;
    for (const p of alive) {
      if (getPlayerBoardPieces(state, p) > 0) return false;
    }
    return true;
  }

  function getNextPlayer(state) {
    if (checkGameOver(state)) {
      return {
        nextPlayer: state.activePlayer,
        skippedPlayers: [],
        allEmpty: true
      };
    }

    const skippedPlayers = [];
    let candidate = (state.activePlayer + 1) % state.playerCount;
    for (let step = 0; step < state.playerCount; step++) {
      if (!isPlayerEliminated(state, candidate) && getPlayerBoardPieces(state, candidate) > 0) {
        return {
          nextPlayer: candidate,
          skippedPlayers,
          allEmpty: false
        };
      }
      skippedPlayers.push(candidate);
      candidate = (candidate + 1) % state.playerCount;
    }

    return {
      nextPlayer: state.activePlayer,
      skippedPlayers,
      allEmpty: true
    };
  }

  function getWinner(state) {
    const scoreSummary = calculatePlayerScores(state);
    const rankings = scoreSummary.players
      .slice()
      .sort((a, b) => b.captured - a.captured || a.playerId - b.playerId);

    const highestScore = rankings.length > 0 ? rankings[0].captured : 0;
    const winners = rankings.filter((p) => p.captured === highestScore);
    const isTie = winners.length > 1;

    let currentRank = 1;
    rankings.forEach((p, idx) => {
      if (idx > 0 && p.captured < rankings[idx - 1].captured) {
        currentRank = idx + 1;
      }
      p.rank = currentRank;
    });

    return {
      isGameOver: checkGameOver(state),
      isTie,
      highestScore,
      winners,
      rankings,
      sweepResult: state.sweepResult || null
    };
  }

  function validatePieceConservation(state) {
    if (!state || !Array.isArray(state.board) || !Array.isArray(state.scores)) {
      return { valid: false, error: "Invalid state structure." };
    }
    const expectedBoxes = state.playerCount * state.boxesPerPlayer;
    if (state.board.length !== expectedBoxes) {
      return {
        valid: false,
        error: "Expected " + expectedBoxes + " boxes, found " + state.board.length
      };
    }
    if (state.scores.length !== state.playerCount) {
      return {
        valid: false,
        error: "Expected " + state.playerCount + " scores, found " + state.scores.length
      };
    }

    let onBoard = 0;
    for (let i = 0; i < state.board.length; i++) {
      const val = state.board[i];
      if (!Number.isInteger(val) || val < 0) {
        return { valid: false, error: "Invalid piece count in box " + i + ": " + val };
      }
      onBoard += val;
    }

    let collected = 0;
    for (let p = 0; p < state.scores.length; p++) {
      const val = state.scores[p];
      if (!Number.isInteger(val) || val < 0) {
        return { valid: false, error: "Invalid score for player " + p + ": " + val };
      }
      collected += val;
    }

    const total = onBoard + collected;
    const valid = total === state.totalStartingPieces;
    return {
      valid,
      expected: state.totalStartingPieces,
      onBoard,
      collected,
      total,
      error: valid
        ? null
        : "Conservation failed: expected " +
          state.totalStartingPieces +
          ", got " +
          total +
          " (" +
          onBoard +
          " on board + " +
          collected +
          " collected)"
    };
  }

  /**
   * Executes one complete atomic turn deterministically:
   *  1. Select box
   *  2. Relay sow skipping eliminated players' boxes
   *  3. Post-relay गाय नियम (3-piece capture) on active boxes
   *  4. Empty-box collection (box after empty active box -> active player)
   *  5. Eliminate any player whose 5 boxes are all empty
   *  6. If only 1 non-eliminated player remains -> sweep ALL remaining pieces & end game!
   *  7. Otherwise advance to next active player.
   */
  function executeTurn(state, playerId, boxIndex) {
    const selected = selectBox(state, playerId, boxIndex);
    if (!selected.ok) {
      return {
        ok: false,
        reason: selected.reason,
        message: selected.message,
        state
      };
    }

    const preBoard = state.board.slice();
    const preScores = state.scores.slice();
    const preEliminated = Array.isArray(state.eliminated)
      ? state.eliminated.slice()
      : new Array(state.playerCount).fill(false);

    // Step 2: Relay sowing (skips eliminated players' boxes)
    const sowed = sowPieces(selected.state, playerId, boxIndex, selected.pickedUpCount, { relay: true });
    const boardAfterSow = sowed.state.board.slice();

    // Step 3: Post-relay three-piece collection (गाय नियम)
    const threeResult = collectThreePieceBoxes(sowed.state);
    const boardAfterThree = threeResult.state.board.slice();
    const scoresAfterThree = threeResult.state.scores.slice();

    // Step 4: Empty-box collection (box immediately AFTER empty active box)
    const emptyResult = collectAfterEmptyBox(
      threeResult.state,
      sowed.lastPosition,
      playerId
    );
    let nextState = emptyResult.state;

    // Step 5: Permanent elimination check
    const elimResult = updateEliminatedPlayers(nextState);
    nextState = elimResult.state;

    // Step 6: Last-player-standing sweep (Cases 1 & 2 for 2..6 players)
    const sweepResult = sweepRemainingToSurvivor(nextState);
    nextState = sweepResult.state;

    // Step 7: Update stats & turn flow
    nextState.stats.totalMoves += 1;
    nextState.stats.totalRelayLaps += sowed.relayCount;

    const gameOver = sweepResult.swept || checkGameOver(nextState);
    nextState.isGameOver = gameOver;

    let skippedPlayers = [];
    let nextPlayer = playerId;
    if (!gameOver) {
      const turnInfo = getNextPlayer(nextState);
      nextPlayer = turnInfo.nextPlayer;
      skippedPlayers = turnInfo.skippedPlayers;
      nextState.activePlayer = nextPlayer;
      nextState.turnNumber += 1;
    }

    const winner = gameOver ? getWinner(nextState) : null;
    const conservation = validatePieceConservation(nextState);

    const events = {
      turnNumber: state.turnNumber,
      actorId: playerId,
      actorName: state.playerNames[playerId],
      selectedPosition: selected.position,
      selectedBoxIndex: boxIndex,
      pickedUpCount: selected.pickedUpCount,
      preBoard,
      preScores,
      preEliminated,
      laps: sowed.laps,
      relayCount: sowed.relayCount,
      cycleDetected: sowed.cycleDetected,
      drops: sowed.drops,
      lastPosition: sowed.lastPosition,
      lastPlayerId: sowed.lastPlayerId,
      lastBoxIndex: sowed.lastBoxIndex,
      boardAfterSow,
      threePieceCaptures: threeResult.captures,
      totalThreeCollected: threeResult.totalCollected,
      boardAfterThree,
      scoresAfterThree,
      emptyBoxCheck: {
        triggered: emptyResult.triggered,
        captured: emptyResult.captured,
        lastPosition: emptyResult.lastPosition,
        lastPlayerId: emptyResult.lastPlayerId,
        lastBoxIndex: emptyResult.lastBoxIndex,
        emptyPosition: emptyResult.emptyPosition,
        emptyPlayerId: emptyResult.emptyPlayerId,
        emptyBoxIndex: emptyResult.emptyBoxIndex,
        capturePosition: emptyResult.capturePosition,
        capturePlayerId: emptyResult.capturePlayerId,
        captureBoxIndex: emptyResult.captureBoxIndex,
        nextPosition: emptyResult.capturePosition,
        nextPlayerId: emptyResult.capturePlayerId,
        nextBoxIndex: emptyResult.captureBoxIndex,
        collectorId: emptyResult.collectorId,
        collectedCount: emptyResult.collectedCount
      },
      newlyEliminated: elimResult.newlyEliminated,
      sweep: sweepResult.swept
        ? {
            survivorId: sweepResult.survivorId,
            survivorName: nextState.playerNames[sweepResult.survivorId],
            collectedCount: sweepResult.collectedCount,
            capturedBoxes: sweepResult.capturedBoxes
          }
        : null,
      skippedPlayers,
      nextPlayer,
      isGameOver: gameOver,
      winner
    };

    nextState.lastMove = {
      turnNumber: state.turnNumber,
      actorId: playerId,
      boxIndex,
      pickedUpCount: selected.pickedUpCount,
      relayCount: sowed.relayCount,
      lastPosition: sowed.lastPosition,
      emptyPosition: emptyResult.triggered ? emptyResult.emptyPosition : null,
      threeCaptureCount: threeResult.captures.length,
      threeCollectedTotal: threeResult.totalCollected,
      emptyCollected: emptyResult.collectedCount,
      emptyTargetPosition: emptyResult.captured ? emptyResult.capturePosition : null,
      newlyEliminated: elimResult.newlyEliminated,
      sweepCollected: sweepResult.swept ? sweepResult.collectedCount : 0,
      sweepSurvivorId: sweepResult.swept ? sweepResult.survivorId : null,
      skippedPlayers
    };

    return {
      ok: true,
      state: nextState,
      events,
      conservation
    };
  }

  function sanitizeSavedState(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const playerCount = Number(raw.playerCount);
    if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
      return null;
    }
    const boxesPerPlayer = BOXES_PER_PLAYER;
    const expectedBoxes = playerCount * boxesPerPlayer;
    if (!Array.isArray(raw.board) || raw.board.length !== expectedBoxes) return null;
    if (!Array.isArray(raw.scores) || raw.scores.length !== playerCount) return null;

    const board = [];
    for (let i = 0; i < expectedBoxes; i++) {
      const v = Number(raw.board[i]);
      if (!Number.isInteger(v) || v < 0) return null;
      board.push(v);
    }

    const scores = [];
    for (let i = 0; i < playerCount; i++) {
      const v = Number(raw.scores[i]);
      if (!Number.isInteger(v) || v < 0) return null;
      scores.push(v);
    }

    const initialPiecesPerBox =
      Number.isInteger(raw.initialPiecesPerBox) && raw.initialPiecesPerBox > 0
        ? raw.initialPiecesPerBox
        : INITIAL_PIECES_PER_BOX;
    const totalStartingPieces = playerCount * boxesPerPlayer * initialPiecesPerBox;

    const onBoard = board.reduce((a, b) => a + b, 0);
    const collected = scores.reduce((a, b) => a + b, 0);
    if (onBoard + collected !== totalStartingPieces) return null;

    const eliminated = [];
    const rawElim = Array.isArray(raw.eliminated) ? raw.eliminated : [];
    for (let i = 0; i < playerCount; i++) {
      let sum = 0;
      for (let b = 0; b < boxesPerPlayer; b++) sum += board[i * boxesPerPlayer + b];
      eliminated.push(Boolean(rawElim[i]) || sum === 0);
    }

    const playerNames = [];
    const rawNames = Array.isArray(raw.playerNames) ? raw.playerNames : [];
    for (let i = 0; i < playerCount; i++) {
      playerNames.push(sanitizeName(rawNames[i], i));
    }

    const playerTypes = [];
    const rawTypes = Array.isArray(raw.playerTypes) ? raw.playerTypes : [];
    for (let i = 0; i < playerCount; i++) {
      playerTypes.push(sanitizePlayerType(rawTypes[i]));
    }

    const activePlayer =
      Number.isInteger(raw.activePlayer) && raw.activePlayer >= 0 && raw.activePlayer < playerCount
        ? raw.activePlayer
        : 0;
    const turnNumber = Number.isInteger(raw.turnNumber) && raw.turnNumber >= 1 ? raw.turnNumber : 1;

    const restored = {
      playerCount,
      boxesPerPlayer,
      initialPiecesPerBox,
      totalStartingPieces,
      mode: sanitizeMode(raw.mode),
      board,
      scores,
      eliminated,
      playerNames,
      playerTypes,
      activePlayer,
      turnNumber,
      isGameOver: false,
      lastMove: raw.lastMove && typeof raw.lastMove === "object" ? raw.lastMove : null,
      sweepResult: raw.sweepResult && typeof raw.sweepResult === "object" ? raw.sweepResult : null,
      stats: {
        totalThreePieceCaptures: Math.max(0, Math.floor(Number(raw.stats && raw.stats.totalThreePieceCaptures) || 0)),
        totalEmptyBoxCaptures: Math.max(0, Math.floor(Number(raw.stats && raw.stats.totalEmptyBoxCaptures) || 0)),
        piecesCapturedByThreeRule: Math.max(0, Math.floor(Number(raw.stats && raw.stats.piecesCapturedByThreeRule) || 0)),
        piecesCapturedByEmptyRule: Math.max(0, Math.floor(Number(raw.stats && raw.stats.piecesCapturedByEmptyRule) || 0)),
        piecesCapturedBySweep: Math.max(0, Math.floor(Number(raw.stats && raw.stats.piecesCapturedBySweep) || 0)),
        totalMoves: Math.max(0, Math.floor(Number(raw.stats && raw.stats.totalMoves) || 0)),
        totalRelayLaps: Math.max(0, Math.floor(Number(raw.stats && raw.stats.totalRelayLaps) || 0)),
        perPlayerThreeCaptures: Array.from({ length: playerCount }, (_, i) =>
          Math.max(0, Math.floor(Number(raw.stats && raw.stats.perPlayerThreeCaptures && raw.stats.perPlayerThreeCaptures[i]) || 0))
        ),
        perPlayerEmptyCaptures: Array.from({ length: playerCount }, (_, i) =>
          Math.max(0, Math.floor(Number(raw.stats && raw.stats.perPlayerEmptyCaptures && raw.stats.perPlayerEmptyCaptures[i]) || 0))
        ),
        perPlayerSweepCaptures: Array.from({ length: playerCount }, (_, i) =>
          Math.max(0, Math.floor(Number(raw.stats && raw.stats.perPlayerSweepCaptures && raw.stats.perPlayerSweepCaptures[i]) || 0))
        )
      }
    };

    restored.isGameOver = checkGameOver(restored);
    if (!restored.isGameOver && (isPlayerEliminated(restored, restored.activePlayer) || getPlayerBoardPieces(restored, restored.activePlayer) === 0)) {
      const turnInfo = getNextPlayer(restored);
      restored.activePlayer = turnInfo.nextPlayer;
    }

    return restored;
  }

  return {
    MIN_PLAYERS,
    MAX_PLAYERS,
    BOXES_PER_PLAYER,
    INITIAL_PIECES_PER_BOX,
    THREE_PIECE_TARGET,
    clampPlayerCount,
    sanitizeName,
    sanitizePlayerType,
    sanitizeMode,
    coordsToPosition,
    positionToCoords,
    isPlayerEliminated,
    isComputerPlayer,
    cloneState,
    initializeBoard,
    initializeGame,
    getNextBox,
    getActivePositions,
    getActivePlayers,
    getPlayerBoardPieces,
    getTotalBoardPieces,
    getValidBoxesForPlayer,
    selectBox,
    sowPieces,
    collectThreePieceBoxes,
    collectAfterEmptyBox,
    updateEliminatedPlayers,
    sweepRemainingToSurvivor,
    calculatePlayerScores,
    getNextPlayer,
    checkGameOver,
    getWinner,
    validatePieceConservation,
    executeTurn,
    sanitizeSavedState
  };
});
