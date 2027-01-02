/* ============================================================================
   चौका बारा (Chowka Bara) — Configurable Rule Engine
   Supports Classic Chowka Bara and Custom Rules profiles without assuming
   every regional or household variant is identical.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const isNode = typeof module === "object" && module.exports;
  const Config = isNode ? require("./config.js") : root.ChowkaBaraConfig;
  const BoardData = isNode ? require("./board-data.js") : root.ChowkaBaraBoardData;
  const api = factory(Config, BoardData);
  if (isNode) {
    module.exports = api;
  }
  root.ChowkaBaraRules = api;
})(typeof window !== "undefined" ? window : globalThis, function (Config, BoardData) {
  "use strict";

  const VALID_ENTRY = ["four_or_eight", "four_only", "eight_only", "any"];
  const VALID_CAPTURE_MODES = ["all_on_square", "single"];

  function sanitizeRules(input) {
    const base = Config.CLASSIC_RULES;
    const src = input && typeof input === "object" ? input : {};
    const profile = src.profile === "custom" ? "custom" : "classic";
    if (profile === "classic") {
      return Object.assign({}, base, { profile: "classic" });
    }
    return {
      profile: "custom",
      entryRequirement: VALID_ENTRY.includes(src.entryRequirement) ? src.entryRequirement : base.entryRequirement,
      extraThrowOnFour: typeof src.extraThrowOnFour === "boolean" ? src.extraThrowOnFour : base.extraThrowOnFour,
      extraThrowOnEight: typeof src.extraThrowOnEight === "boolean" ? src.extraThrowOnEight : base.extraThrowOnEight,
      extraThrowOnCapture: typeof src.extraThrowOnCapture === "boolean" ? src.extraThrowOnCapture : base.extraThrowOnCapture,
      extraThrowOnHome: typeof src.extraThrowOnHome === "boolean" ? src.extraThrowOnHome : base.extraThrowOnHome,
      useOuterSafeSquares: typeof src.useOuterSafeSquares === "boolean" ? src.useOuterSafeSquares : base.useOuterSafeSquares,
      useInnerSafeSquares: typeof src.useInnerSafeSquares === "boolean" ? src.useInnerSafeSquares : base.useInnerSafeSquares,
      capturesEnabled: typeof src.capturesEnabled === "boolean" ? src.capturesEnabled : base.capturesEnabled,
      captureMode: VALID_CAPTURE_MODES.includes(src.captureMode) ? src.captureMode : base.captureMode,
      exactHomeEntry: typeof src.exactHomeEntry === "boolean" ? src.exactHomeEntry : base.exactHomeEntry,
      allowStacking: typeof src.allowStacking === "boolean" ? src.allowStacking : base.allowStacking,
      requireCaptureForInner: typeof src.requireCaptureForInner === "boolean" ? src.requireCaptureForInner : base.requireCaptureForInner
    };
  }

  function canEnterWithValue(value, rules) {
    const req = (rules && rules.entryRequirement) || "any";
    if (req === "any") return value > 0;
    if (req === "four_only") return value === 4;
    if (req === "eight_only") return value === 8;
    return value === 4 || value === 8;
  }

  function getEntryRequirementText(rules) {
    const req = (rules && rules.entryRequirement) || "any";
    if (req === "any") return "1–8";
    if (req === "four_only") return "4";
    if (req === "eight_only") return "8";
    return "4 / 8";
  }

  function getOccupantsAtCoord(state, targetCoordKey) {
    const result = [];
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      for (let t = 0; t < p.tokens.length; t++) {
        const prog = p.tokens[t];
        if (prog < 0 || prog >= BoardData.HOME_INDEX) continue;
        const key = BoardData.getCoordKeyForProgress(p.seatId, prog);
        if (key === targetCoordKey) {
          result.push({ seatId: p.seatId, tokenIndex: t, progress: prog });
        }
      }
    }
    return result;
  }

  // Evaluate whether a single token of `seatId` can move with `rollValue`.
  function evaluateTokenMove(state, seatId, tokenIndex, rollValue) {
    const rules = state.rules;
    const player = state.players.find((p) => p.seatId === seatId);
    if (!player) return { legal: false, reason: "invalid_player" };
    if (tokenIndex < 0 || tokenIndex >= player.tokens.length) {
      return { legal: false, reason: "invalid_token" };
    }
    if (!Number.isFinite(rollValue) || rollValue <= 0) {
      return { legal: false, reason: "no_throw" };
    }

    const fromProgress = player.tokens[tokenIndex];
    if (fromProgress === BoardData.HOME_INDEX) {
      return { legal: false, reason: "already_home" };
    }

    // 1. Entering board from outside yard (-1 -> 0)
    if (fromProgress === BoardData.YARD_INDEX) {
      if (!canEnterWithValue(rollValue, rules)) {
        return {
          legal: false,
          reason: "need_entry_roll",
          req: getEntryRequirementText(rules)
        };
      }
      const targetProgress = 0;
      const targetCoord = BoardData.getCoordForProgress(seatId, targetProgress);
      const targetKey = BoardData.coordKey(targetCoord);
      const occupants = getOccupantsAtCoord(state, targetKey);
      const ownHere = occupants.filter((o) => o.seatId === seatId);
      const oppHere = occupants.filter((o) => o.seatId !== seatId);
      const isSafe = BoardData.isSafeCoord(targetCoord, rules);

      if (!rules.allowStacking && ownHere.length > 0) {
        return { legal: false, reason: "blocked_by_own" };
      }

      // Entry squares are safe under classic rules; only capture if outer safe squares are turned OFF
      const canCapture = Boolean(rules.capturesEnabled && !isSafe && oppHere.length > 0);
      const captures = canCapture
        ? (rules.captureMode === "single" ? [oppHere[oppHere.length - 1]] : oppHere)
        : [];

      return {
        legal: true,
        seatId,
        tokenIndex,
        isEntry: true,
        fromProgress,
        toProgress: targetProgress,
        toCoord: [targetCoord[0], targetCoord[1]],
        toKey: targetKey,
        reachesHome: false,
        isSafeSquare: isSafe,
        blockedCaptureBySafe: Boolean(rules.capturesEnabled && isSafe && oppHere.length > 0),
        captures,
        rollValue,
        stepPath: [[targetCoord[0], targetCoord[1]]]
      };
    }

    // 2. Normal movement on board (0..23 -> up to 24)
    let toProgress = fromProgress + rollValue;

    if (toProgress > BoardData.HOME_INDEX) {
      if (rules.exactHomeEntry) {
        return { legal: false, reason: "overshoot_home" };
      }
      toProgress = BoardData.HOME_INDEX;
    }

    // Optional regional rule: must capture at least once before entering inner ring
    if (
      rules.requireCaptureForInner &&
      fromProgress < BoardData.INNER_RING_START_INDEX &&
      toProgress >= BoardData.INNER_RING_START_INDEX &&
      !player.hasCaptured
    ) {
      return { legal: false, reason: "need_capture" };
    }

    const reachesHome = toProgress === BoardData.HOME_INDEX;
    const targetCoord = BoardData.getCoordForProgress(seatId, toProgress);
    const targetKey = BoardData.coordKey(targetCoord);
    const isSafe = BoardData.isSafeCoord(targetCoord, rules);

    let captures = [];
    let blockedCaptureBySafe = false;

    if (!reachesHome) {
      const occupants = getOccupantsAtCoord(state, targetKey);
      const ownHere = occupants.filter((o) => o.seatId === seatId);
      const oppHere = occupants.filter((o) => o.seatId !== seatId);

      if (!rules.allowStacking && ownHere.length > 0) {
        return { legal: false, reason: "blocked_by_own" };
      }

      if (oppHere.length > 0) {
        if (rules.capturesEnabled && !isSafe) {
          captures = rules.captureMode === "single" ? [oppHere[oppHere.length - 1]] : oppHere;
        } else if (rules.capturesEnabled && isSafe) {
          blockedCaptureBySafe = true;
        }
      }
    }

    const stepPath = [];
    for (let s = fromProgress + 1; s <= toProgress; s++) {
      const c = BoardData.getCoordForProgress(seatId, s);
      stepPath.push([c[0], c[1]]);
    }

    return {
      legal: true,
      seatId,
      tokenIndex,
      isEntry: false,
      fromProgress,
      toProgress,
      toCoord: [targetCoord[0], targetCoord[1]],
      toKey: targetKey,
      reachesHome,
      isSafeSquare: isSafe,
      blockedCaptureBySafe,
      captures,
      rollValue,
      stepPath
    };
  }

  function getLegalMoves(state, seatId, rollValue) {
    const player = state.players.find((p) => p.seatId === seatId);
    if (!player) return [];
    const moves = [];
    for (let t = 0; t < player.tokens.length; t++) {
      const res = evaluateTokenMove(state, seatId, t, rollValue);
      if (res.legal) moves.push(res);
    }
    return moves;
  }

  function getIneligibleReasons(state, seatId, rollValue) {
    const player = state.players.find((p) => p.seatId === seatId);
    if (!player) return [];
    const reasons = [];
    for (let t = 0; t < player.tokens.length; t++) {
      const res = evaluateTokenMove(state, seatId, t, rollValue);
      if (!res.legal && res.reason !== "already_home") {
        reasons.push({ tokenIndex: t, reason: res.reason, req: res.req || null });
      }
    }
    return reasons;
  }

  function doesThrowGrantExtra(value, rules) {
    return Boolean(
      (value === 4 && rules.extraThrowOnFour) ||
      (value === 8 && rules.extraThrowOnEight)
    );
  }

  return {
    sanitizeRules,
    canEnterWithValue,
    getEntryRequirementText,
    getOccupantsAtCoord,
    evaluateTokenMove,
    getLegalMoves,
    getIneligibleReasons,
    doesThrowGrantExtra
  };
});
