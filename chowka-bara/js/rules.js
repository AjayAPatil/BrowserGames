/* ============================================================================
   चौका बारा (Chowka Bara) — Centralized Configuration-Driven Rule Engine
   Supports Classic Chowka Bara, Easy Rules, and validated Custom Rules across
   both 5×5 and 7×7 board configurations.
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

  const VALID_ENTRY = ["any", "four_or_eight", "four_only", "eight_only"];
  const VALID_CAPTURE_MODES = ["all_on_square", "single"];

  function sanitizeShellScores(input, shellCount) {
    const defaults = shellCount === 5 ? Config.DEFAULT_SHELL_SCORES_5 : Config.DEFAULT_SHELL_SCORES_4;
    const out = {};
    for (let k = 0; k <= shellCount; k++) {
      const raw = input && typeof input === "object" ? Number(input[k]) : NaN;
      const val = Math.floor(raw);
      out[k] = Number.isFinite(val) && val >= 1 && val <= 16 ? val : defaults[k];
    }
    return out;
  }

  function sanitizeExtraThrowValues(src, shellCount, extraFour, extraEight) {
    const out = new Set();
    if (Array.isArray(src)) {
      src.forEach((v) => {
        const n = Math.floor(Number(v));
        if (Number.isFinite(n) && n >= 1 && n <= 16) out.add(n);
      });
    }
    if (extraFour) out.add(4);
    else out.delete(4);
    if (extraEight) out.add(shellCount === 5 ? 10 : 8);
    else out.delete(8);
    if (shellCount === 5 && extraEight) out.add(5);
    return Array.from(out).sort((a, b) => a - b);
  }

  function getPresetRules(profile) {
    if (profile === "easy") {
      return Object.assign({}, Config.EASY_RULES, {
        profile: "easy",
        shellScores: Object.assign({}, Config.DEFAULT_SHELL_SCORES_4),
        extraThrowValues: [4, 8]
      });
    }
    return Object.assign({}, Config.CLASSIC_RULES, {
      profile: "classic",
      shellScores: Object.assign({}, Config.DEFAULT_SHELL_SCORES_4),
      extraThrowValues: [4, 8]
    });
  }

  // Validate and normalize any rule configuration object to prevent contradictory settings
  function sanitizeRules(input) {
    const src = input && typeof input === "object" ? input : {};
    const profile = Config.RULE_PROFILES.includes(src.profile) ? src.profile : "classic";
    if (profile === "classic" || profile === "easy") {
      return getPresetRules(profile);
    }

    const base = Config.CLASSIC_RULES;
    const shellCount = Number(src.shellCount) === 5 ? 5 : 4;
    const shellScores = sanitizeShellScores(src.shellScores, shellCount);
    const extraThrowOnFour = typeof src.extraThrowOnFour === "boolean" ? src.extraThrowOnFour : base.extraThrowOnFour;
    const extraThrowOnEight = typeof src.extraThrowOnEight === "boolean" ? src.extraThrowOnEight : base.extraThrowOnEight;
    const extraThrowValues = sanitizeExtraThrowValues(src.extraThrowValues, shellCount, extraThrowOnFour, extraThrowOnEight);
    const maxConsecutiveRaw = Math.floor(Number(src.maxConsecutiveExtraThrows));
    const maxConsecutiveExtraThrows = Number.isFinite(maxConsecutiveRaw) && maxConsecutiveRaw >= 0
      ? Math.min(10, maxConsecutiveRaw)
      : 0;

    // Prevent impossible entry condition if selected shell count cannot produce it
    let entryRequirement = VALID_ENTRY.includes(src.entryRequirement) ? src.entryRequirement : base.entryRequirement;
    const possibleValues = new Set(Object.values(shellScores));
    if (entryRequirement === "four_only" && !possibleValues.has(4)) entryRequirement = "any";
    if (entryRequirement === "eight_only" && !possibleValues.has(8)) entryRequirement = "any";
    if (entryRequirement === "four_or_eight" && !possibleValues.has(4) && !possibleValues.has(8)) {
      entryRequirement = "any";
    }

    const safeSquaresEnabled = typeof src.safeSquaresEnabled === "boolean" ? src.safeSquaresEnabled : true;
    const capturesEnabled = typeof src.capturesEnabled === "boolean" ? src.capturesEnabled : base.capturesEnabled;

    return {
      profile: "custom",
      entryRequirement,
      shellCount,
      shellScores,
      extraThrowValues,
      extraThrowOnFour,
      extraThrowOnEight,
      allowConsecutiveExtraThrows: typeof src.allowConsecutiveExtraThrows === "boolean"
        ? src.allowConsecutiveExtraThrows
        : base.allowConsecutiveExtraThrows,
      maxConsecutiveExtraThrows,
      extraThrowOnCapture: capturesEnabled
        ? (typeof src.extraThrowOnCapture === "boolean" ? src.extraThrowOnCapture : base.extraThrowOnCapture)
        : false,
      extraThrowOnHome: typeof src.extraThrowOnHome === "boolean" ? src.extraThrowOnHome : base.extraThrowOnHome,
      safeSquaresEnabled,
      useOuterSafeSquares: safeSquaresEnabled
        ? (typeof src.useOuterSafeSquares === "boolean" ? src.useOuterSafeSquares : base.useOuterSafeSquares)
        : false,
      useMiddleSafeSquares: safeSquaresEnabled
        ? (typeof src.useMiddleSafeSquares === "boolean" ? src.useMiddleSafeSquares : base.useMiddleSafeSquares)
        : false,
      useInnerSafeSquares: safeSquaresEnabled
        ? (typeof src.useInnerSafeSquares === "boolean" ? src.useInnerSafeSquares : base.useInnerSafeSquares)
        : false,
      sharedSafeSquares: typeof src.sharedSafeSquares === "boolean" ? src.sharedSafeSquares : base.sharedSafeSquares,
      capturesEnabled,
      captureMode: VALID_CAPTURE_MODES.includes(src.captureMode) ? src.captureMode : base.captureMode,
      allowStacking: typeof src.allowStacking === "boolean" ? src.allowStacking : base.allowStacking,
      allowPassThrough: typeof src.allowPassThrough === "boolean" ? src.allowPassThrough : base.allowPassThrough,
      blockByOwnStack: typeof src.blockByOwnStack === "boolean" ? src.blockByOwnStack : base.blockByOwnStack,
      requireCaptureForInner: capturesEnabled
        ? (typeof src.requireCaptureForInner === "boolean" ? src.requireCaptureForInner : base.requireCaptureForInner)
        : false,
      exactHomeEntry: typeof src.exactHomeEntry === "boolean" ? src.exactHomeEntry : base.exactHomeEntry
    };
  }

  function validateRuleConfig(rules) {
    const errors = [];
    if (!rules || typeof rules !== "object") {
      return { valid: false, errors: ["Rules must be an object"] };
    }
    const sc = Number(rules.shellCount || 4);
    if (sc !== 4 && sc !== 5) errors.push("shellCount must be 4 or 5");
    if (rules.shellScores && typeof rules.shellScores === "object") {
      for (let k = 0; k <= sc; k++) {
        const v = Number(rules.shellScores[k]);
        if (!Number.isFinite(v) || v < 1 || v > 16) {
          errors.push(`shellScores[${k}] must be between 1 and 16`);
        }
      }
    }
    if (rules.maxConsecutiveExtraThrows !== undefined && Number(rules.maxConsecutiveExtraThrows) < 0) {
      errors.push("maxConsecutiveExtraThrows cannot be negative");
    }
    return { valid: errors.length === 0, errors };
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
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    const result = [];
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      for (let t = 0; t < p.tokens.length; t++) {
        const prog = p.tokens[t];
        if (prog < 0 || prog >= boardCfg.homeIndex) continue;
        const key = BoardData.getCoordKeyForProgress(p.seatId, prog, variant);
        if (key === targetCoordKey) {
          result.push({ seatId: p.seatId, tokenIndex: t, progress: prog });
        }
      }
    }
    return result;
  }

  // Centralized move evaluation for any board variant (5×5 or 7×7) and rule profile
  function evaluateTokenMove(state, seatId, tokenIndex, rollValue) {
    const rules = state.rules;
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    const player = state.players.find((p) => p.seatId === seatId);
    if (!player) return { legal: false, reason: "invalid_player" };
    if (tokenIndex < 0 || tokenIndex >= player.tokens.length) {
      return { legal: false, reason: "invalid_token" };
    }
    if (!Number.isFinite(rollValue) || rollValue <= 0) {
      return { legal: false, reason: "no_throw" };
    }

    const fromProgress = player.tokens[tokenIndex];
    if (fromProgress === boardCfg.homeIndex) {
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
      const targetCoord = BoardData.getCoordForProgress(seatId, targetProgress, variant);
      const targetKey = BoardData.coordKey(targetCoord);
      const occupants = getOccupantsAtCoord(state, targetKey);
      const ownHere = occupants.filter((o) => o.seatId === seatId);
      const oppHere = occupants.filter((o) => o.seatId !== seatId);
      const isSafe = BoardData.isSafeCoord(targetCoord, rules, variant);

      if (!rules.allowStacking && ownHere.length > 0) {
        return { legal: false, reason: "blocked_by_own" };
      }
      if (isSafe && rules.sharedSafeSquares === false && oppHere.length > 0) {
        return { legal: false, reason: "blocked_safe_square" };
      }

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

    // 2. Normal movement on board (0..homeIndex-1 -> up to homeIndex)
    let toProgress = fromProgress + rollValue;

    if (toProgress > boardCfg.homeIndex) {
      if (rules.exactHomeEntry) {
        return { legal: false, reason: "overshoot_home" };
      }
      toProgress = boardCfg.homeIndex;
    }

    // Optional regional rule: must capture at least once before leaving outer ring
    if (
      rules.requireCaptureForInner &&
      fromProgress < boardCfg.innerRingStartIndex &&
      toProgress >= boardCfg.innerRingStartIndex &&
      !player.hasCaptured
    ) {
      return { legal: false, reason: "need_capture" };
    }

    // Optional blocking / pass-through check on intermediate squares
    const stepPath = [];
    for (let s = fromProgress + 1; s <= toProgress; s++) {
      const c = BoardData.getCoordForProgress(seatId, s, variant);
      stepPath.push([c[0], c[1]]);
      if (s < toProgress && (rules.allowPassThrough === false || rules.blockByOwnStack)) {
        const occ = getOccupantsAtCoord(state, BoardData.coordKey(c));
        const oppCount = occ.filter((o) => o.seatId !== seatId).length;
        const ownCount = occ.filter((o) => o.seatId === seatId).length;
        if (rules.allowPassThrough === false && oppCount > 0) {
          return { legal: false, reason: "blocked_path" };
        }
        if (rules.blockByOwnStack && ownCount >= 2) {
          return { legal: false, reason: "blocked_by_own" };
        }
      }
    }

    const reachesHome = toProgress === boardCfg.homeIndex;
    const targetCoord = BoardData.getCoordForProgress(seatId, toProgress, variant);
    const targetKey = BoardData.coordKey(targetCoord);
    const isSafe = BoardData.isSafeCoord(targetCoord, rules, variant);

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
        if (isSafe) {
          if (rules.sharedSafeSquares === false) {
            return { legal: false, reason: "blocked_safe_square" };
          }
          if (rules.capturesEnabled) blockedCaptureBySafe = true;
        } else if (rules.capturesEnabled) {
          captures = rules.captureMode === "single" ? [oppHere[oppHere.length - 1]] : oppHere;
        }
      }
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
      (value === 8 && rules.extraThrowOnEight) ||
      (Array.isArray(rules.extraThrowValues) && rules.extraThrowValues.includes(value))
    );
  }

  return {
    getPresetRules,
    sanitizeRules,
    validateRuleConfig,
    canEnterWithValue,
    getEntryRequirementText,
    getOccupantsAtCoord,
    evaluateTokenMove,
    getLegalMoves,
    getIneligibleReasons,
    doesThrowGrantExtra
  };
});
