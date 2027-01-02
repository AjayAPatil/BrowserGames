/* ============================================================================
   चौका बारा (Chowka Bara) — Token Movement & Capture Engine (v2)
   Supports 5×5 & 7×7 boards, centralized rules, custom names/colors, and
   consecutive extra-throw limits. Pure & Node-testable.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const isNode = typeof module === "object" && module.exports;
  const Config = isNode ? require("./config.js") : root.ChowkaBaraConfig;
  const BoardData = isNode ? require("./board-data.js") : root.ChowkaBaraBoardData;
  const Rules = isNode ? require("./rules.js") : root.ChowkaBaraRules;
  const Cowrie = isNode ? require("./cowrie.js") : root.ChowkaBaraCowrie;
  const api = factory(Config, BoardData, Rules, Cowrie);
  if (isNode) {
    module.exports = api;
  }
  root.ChowkaBaraMovement = api;
})(typeof window !== "undefined" ? window : globalThis, function (Config, BoardData, Rules, Cowrie) {
  "use strict";

  function cloneState(state) {
    return {
      version: state.version,
      boardVariant: state.boardVariant || "5x5",
      boardVersion: state.boardVersion || 1,
      mode: state.mode,
      playerCount: state.playerCount,
      aiDifficulty: state.aiDifficulty,
      passTheDevice: Boolean(state.passTheDevice),
      privacyCover: Boolean(state.privacyCover),
      rules: Object.assign({}, state.rules, {
        shellScores: state.rules.shellScores ? Object.assign({}, state.rules.shellScores) : undefined,
        extraThrowValues: Array.isArray(state.rules.extraThrowValues) ? state.rules.extraThrowValues.slice() : undefined
      }),
      players: state.players.map((p) => ({
        seatId: p.seatId,
        colorKey: p.colorKey,
        name: p.name || "",
        type: p.type,
        tokens: p.tokens.slice(),
        captures: p.captures,
        hasCaptured: Boolean(p.hasCaptured),
        throws: p.throws,
        finishedRank: p.finishedRank || 0
      })),
      currentTurnIndex: state.currentTurnIndex,
      turnNumber: state.turnNumber,
      phase: state.phase,
      pendingRoll: state.pendingRoll
        ? {
            shells: state.pendingRoll.shells.slice(),
            shellCount: state.pendingRoll.shellCount || state.pendingRoll.shells.length,
            openCount: state.pendingRoll.openCount,
            value: state.pendingRoll.value,
            isChowka: state.pendingRoll.isChowka,
            isBara: state.pendingRoll.isBara,
            grantsExtraThrow: state.pendingRoll.grantsExtraThrow
          }
        : null,
      extraThrowsRemaining: state.extraThrowsRemaining,
      consecutiveExtraThrows: state.consecutiveExtraThrows || 0,
      winnerSeatId: state.winnerSeatId,
      startedAt: state.startedAt,
      elapsedMs: state.elapsedMs,
      totalThrows: state.totalThrows,
      totalCaptures: state.totalCaptures,
      lastEvent: state.lastEvent ? Object.assign({}, state.lastEvent) : null
    };
  }

  function sanitizePlayerName(raw) {
    if (typeof raw !== "string") return "";
    return raw.replace(/\s+/g, " ").trim().slice(0, 18);
  }

  function canGrantAnotherExtraThrow(state) {
    const rules = state.rules;
    if (rules.allowConsecutiveExtraThrows === false && (state.consecutiveExtraThrows || 0) >= 1) {
      return false;
    }
    const maxC = Number(rules.maxConsecutiveExtraThrows) || 0;
    if (maxC > 0 && (state.consecutiveExtraThrows || 0) >= maxC) {
      return false;
    }
    return true;
  }

  function createGameState(options) {
    const opts = options || {};
    const boardVariant = BoardData.isValidVariant(opts.boardVariant) ? opts.boardVariant : "5x5";
    const boardCfg = BoardData.getBoardConfig(boardVariant);
    const modeDef = Config.GAME_MODES[opts.mode] || Config.GAME_MODES.pvc;

    const requestedCount = Number(opts.playerCount);
    const useCountSeats =
      Number.isInteger(requestedCount) &&
      requestedCount >= 2 &&
      requestedCount <= 4 &&
      opts.useCustomPlayerCount;

    const seats = useCountSeats
      ? Config.SEATS_BY_COUNT[requestedCount]
      : modeDef.seats;

    const rules = Rules.sanitizeRules(opts.rules || Config.CLASSIC_RULES);
    const aiDifficulty = Config.AI_DIFFICULTIES.includes(opts.aiDifficulty)
      ? opts.aiDifficulty
      : "medium";

    // Prevent duplicate color selections across seats
    const usedColors = new Set();
    const players = seats.map((seatId) => {
      const def = Config.PLAYERS[seatId];
      let type = "human";
      if (opts.playerTypes && opts.playerTypes[seatId]) {
        type = opts.playerTypes[seatId] === "cpu" ? "cpu" : "human";
      } else if (!useCountSeats && modeDef.defaultTypes[seatId]) {
        type = modeDef.defaultTypes[seatId];
      }

      let colorKey = def.colorKey;
      if (opts.playerColors && Config.COLOR_PALETTE[opts.playerColors[seatId]]) {
        const candidate = opts.playerColors[seatId];
        if (!usedColors.has(candidate)) colorKey = candidate;
      }
      if (usedColors.has(colorKey)) {
        colorKey = Config.COLOR_ORDER.find((c) => !usedColors.has(c)) || def.colorKey;
      }
      usedColors.add(colorKey);

      const customName = opts.playerNames && opts.playerNames[seatId] !== undefined
        ? sanitizePlayerName(opts.playerNames[seatId])
        : "";

      return {
        seatId,
        colorKey,
        name: customName,
        type,
        tokens: [
          BoardData.YARD_INDEX,
          BoardData.YARD_INDEX,
          BoardData.YARD_INDEX,
          BoardData.YARD_INDEX
        ],
        captures: 0,
        hasCaptured: false,
        throws: 0,
        finishedRank: 0
      };
    });

    return {
      version: Config.SAVE_VERSION,
      boardVariant,
      boardVersion: boardCfg.version,
      mode: modeDef.id,
      playerCount: players.length,
      aiDifficulty,
      passTheDevice: Boolean(opts.passTheDevice),
      privacyCover: opts.privacyCover !== undefined ? Boolean(opts.privacyCover) : true,
      rules,
      players,
      currentTurnIndex: 0,
      turnNumber: 1,
      phase: "READY_TO_THROW",
      pendingRoll: null,
      extraThrowsRemaining: 0,
      consecutiveExtraThrows: 0,
      winnerSeatId: null,
      startedAt: Date.now(),
      elapsedMs: 0,
      totalThrows: 0,
      totalCaptures: 0,
      lastEvent: null
    };
  }

  function getCurrentPlayer(state) {
    if (!state || !Array.isArray(state.players) || state.players.length === 0) return null;
    return state.players[state.currentTurnIndex] || state.players[0];
  }

  function getPlayerBySeat(state, seatId) {
    return state.players.find((p) => p.seatId === seatId) || null;
  }

  function getPlayerCounts(player, boardVariant) {
    const boardCfg = BoardData.getBoardConfig(boardVariant || "5x5");
    let yard = 0;
    let board = 0;
    let home = 0;
    for (let i = 0; i < player.tokens.length; i++) {
      const pos = player.tokens[i];
      if (pos === BoardData.YARD_INDEX) yard++;
      else if (pos === boardCfg.homeIndex) home++;
      else board++;
    }
    return { yard, board, home };
  }

  function checkWinner(state) {
    const boardCfg = BoardData.getBoardConfig(state.boardVariant || "5x5");
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.tokens.every((pos) => pos === boardCfg.homeIndex)) {
        return p.seatId;
      }
    }
    return null;
  }

  function getStandings(state) {
    const variant = state.boardVariant || "5x5";
    return state.players
      .map((p) => {
        const counts = getPlayerCounts(p, variant);
        const progressSum = p.tokens.reduce((sum, pos) => sum + (pos < 0 ? 0 : pos + 1), 0);
        return {
          seatId: p.seatId,
          colorKey: p.colorKey,
          name: p.name || "",
          type: p.type,
          home: counts.home,
          board: counts.board,
          yard: counts.yard,
          captures: p.captures,
          throws: p.throws,
          progressSum
        };
      })
      .sort((a, b) => {
        if (b.home !== a.home) return b.home - a.home;
        if (b.progressSum !== a.progressSum) return b.progressSum - a.progressSum;
        return b.captures - a.captures;
      });
  }

  // Record a cowrie throw result into a cloned state.
  function applyThrow(state, forcedShellsOrRoll) {
    if (state.phase === "GAME_OVER" || state.winnerSeatId !== null) {
      return { ok: false, reason: "game_over", state };
    }
    const next = cloneState(state);
    const active = getCurrentPlayer(next);

    let roll;
    if (Array.isArray(forcedShellsOrRoll)) {
      roll = Cowrie.evaluateShells(forcedShellsOrRoll, next.rules);
    } else if (
      forcedShellsOrRoll &&
      typeof forcedShellsOrRoll === "object" &&
      Array.isArray(forcedShellsOrRoll.shells)
    ) {
      roll = Cowrie.evaluateShells(forcedShellsOrRoll.shells, next.rules);
    } else {
      roll = Cowrie.throwShells(next.rules);
    }

    // Consume one extra-throw charge if this throw was a bonus throw
    if (next.extraThrowsRemaining > 0) {
      next.extraThrowsRemaining--;
    }

    next.pendingRoll = roll;
    next.totalThrows++;
    active.throws++;

    // Grant extra throw immediately if the rolled value earns one and limit allows
    if (roll.grantsExtraThrow && canGrantAnotherExtraThrow(next)) {
      next.extraThrowsRemaining++;
      next.consecutiveExtraThrows = (next.consecutiveExtraThrows || 0) + 1;
    }

    const legalMoves = Rules.getLegalMoves(next, active.seatId, roll.value);

    if (legalMoves.length > 0) {
      next.phase = "AWAITING_MOVE";
      return { ok: true, state: next, roll, legalMoves, autoAction: "move", turnChanged: false };
    }

    const reasons = Rules.getIneligibleReasons(next, active.seatId, roll.value);
    if (next.extraThrowsRemaining > 0) {
      next.pendingRoll = null;
      next.phase = "READY_TO_THROW";
      next.lastEvent = {
        type: "auto_extra_throw",
        seatId: active.seatId,
        value: roll.value,
        reasons
      };
      return {
        ok: true, state: next, roll, legalMoves: [],
        autoAction: "auto_extra_throw", reasons, turnChanged: false
      };
    }

    // Advance turn to the next player
    const prevSeatId = active.seatId;
    next.pendingRoll = null;
    next.consecutiveExtraThrows = 0;
    next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
    next.turnNumber++;
    next.phase = "READY_TO_THROW";
    next.lastEvent = {
      type: "auto_pass",
      seatId: prevSeatId,
      nextSeatId: getCurrentPlayer(next).seatId,
      value: roll.value,
      reasons
    };
    return {
      ok: true, state: next, roll, legalMoves: [],
      autoAction: "auto_pass", reasons, turnChanged: true, previousSeatId: prevSeatId
    };
  }

  // Execute a legal token move for the active player.
  function executeMove(state, tokenIndex) {
    if (state.phase === "GAME_OVER" || state.winnerSeatId !== null) {
      return { ok: false, reason: "game_over", state };
    }
    if (!state.pendingRoll) {
      return { ok: false, reason: "no_throw", state };
    }
    const active = getCurrentPlayer(state);
    const move = Rules.evaluateTokenMove(state, active.seatId, tokenIndex, state.pendingRoll.value);
    if (!move.legal) {
      return { ok: false, reason: move.reason, req: move.req || null, state };
    }

    const next = cloneState(state);
    const nextActive = getCurrentPlayer(next);
    nextActive.tokens[tokenIndex] = move.toProgress;

    const capturedTokens = [];
    if (move.captures && move.captures.length > 0) {
      for (let i = 0; i < move.captures.length; i++) {
        const cap = move.captures[i];
        const victim = getPlayerBySeat(next, cap.seatId);
        if (victim) {
          victim.tokens[cap.tokenIndex] = BoardData.YARD_INDEX;
          capturedTokens.push({
            seatId: cap.seatId,
            colorKey: victim.colorKey,
            tokenIndex: cap.tokenIndex,
            fromProgress: cap.progress
          });
          nextActive.captures++;
          next.totalCaptures++;
        }
      }
      if (capturedTokens.length > 0) {
        nextActive.hasCaptured = true;
        if (next.rules.extraThrowOnCapture && canGrantAnotherExtraThrow(next)) {
          next.extraThrowsRemaining++;
          next.consecutiveExtraThrows = (next.consecutiveExtraThrows || 0) + 1;
        }
      }
    }

    if (move.reachesHome && next.rules.extraThrowOnHome && canGrantAnotherExtraThrow(next)) {
      next.extraThrowsRemaining++;
      next.consecutiveExtraThrows = (next.consecutiveExtraThrows || 0) + 1;
    }

    const rollValue = next.pendingRoll.value;
    next.pendingRoll = null;

    const winnerSeatId = checkWinner(next);
    if (winnerSeatId !== null) {
      next.winnerSeatId = winnerSeatId;
      next.phase = "GAME_OVER";
      next.extraThrowsRemaining = 0;
      next.consecutiveExtraThrows = 0;
      const standings = getStandings(next);
      standings.forEach((s, idx) => {
        const pl = getPlayerBySeat(next, s.seatId);
        if (pl) pl.finishedRank = idx + 1;
      });
      next.lastEvent = {
        type: "game_over",
        seatId: winnerSeatId,
        tokenIndex,
        value: rollValue,
        captures: capturedTokens
      };
      return {
        ok: true,
        state: next,
        move,
        captures: capturedTokens,
        extraThrowEarned: false,
        turnChanged: false,
        winnerSeatId
      };
    }

    const extraThrowEarned = next.extraThrowsRemaining > 0;
    const prevSeatId = nextActive.seatId;
    if (extraThrowEarned) {
      next.phase = "READY_TO_THROW";
    } else {
      next.consecutiveExtraThrows = 0;
      next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
      next.turnNumber++;
      next.phase = "READY_TO_THROW";
    }

    next.lastEvent = {
      type: capturedTokens.length > 0
        ? "capture"
        : (move.reachesHome ? "home" : (move.isEntry ? "entry" : "move")),
      seatId: nextActive.seatId,
      tokenIndex,
      value: rollValue,
      captures: capturedTokens,
      blockedCaptureBySafe: move.blockedCaptureBySafe,
      extraThrowEarned,
      toCoord: move.toCoord
    };

    return {
      ok: true,
      state: next,
      move,
      captures: capturedTokens,
      extraThrowEarned,
      turnChanged: !extraThrowEarned,
      previousSeatId: prevSeatId,
      winnerSeatId: null
    };
  }

  function validateState(state) {
    if (!state || typeof state !== "object") return false;
    if (!BoardData.isValidVariant(state.boardVariant || "5x5")) return false;
    const boardCfg = BoardData.getBoardConfig(state.boardVariant || "5x5");
    if (!Array.isArray(state.players) || state.players.length < 2 || state.players.length > 4) return false;
    const seenSeats = new Set();
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (!p || !Number.isInteger(p.seatId) || p.seatId < 0 || p.seatId > 3) return false;
      if (seenSeats.has(p.seatId)) return false;
      seenSeats.add(p.seatId);
      if (!Array.isArray(p.tokens) || p.tokens.length !== Config.TOKENS_PER_PLAYER) return false;
      for (let t = 0; t < p.tokens.length; t++) {
        const pos = p.tokens[t];
        if (!Number.isInteger(pos) || pos < BoardData.YARD_INDEX || pos > boardCfg.homeIndex) {
          return false;
        }
      }
    }
    if (!Number.isInteger(state.currentTurnIndex) || state.currentTurnIndex < 0 || state.currentTurnIndex >= state.players.length) {
      return false;
    }
    return true;
  }

  return {
    cloneState,
    sanitizePlayerName,
    createGameState,
    getCurrentPlayer,
    getPlayerBySeat,
    getPlayerCounts,
    checkWinner,
    getStandings,
    applyThrow,
    executeMove,
    validateState
  };
});
