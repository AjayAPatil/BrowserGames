/* ============================================================================
   चौका बारा (Chowka Bara) — Board Variant Configurations (5×5 & 7×7)
   Independent coordinate-based definitions decoupled from UI rendering.
   Grid coordinates use [row, col] with row 0 at top and col 0 at left.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ChowkaBaraBoardData = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const YARD_INDEX = -1;

  function coordKey(coord) {
    return coord[0] + "," + coord[1];
  }

  // Rotate a [row, col] coordinate 90° counter-clockwise on an N×N board
  function rotateCCW(coord, size) {
    return [size - 1 - coord[1], coord[0]];
  }

  function buildPathsFromBase(basePath, size) {
    const frozenBase = Object.freeze(basePath.map((p) => Object.freeze([p[0], p[1]])));
    const paths = { 0: frozenBase };
    for (let seat = 1; seat < 4; seat++) {
      paths[seat] = Object.freeze(
        frozenBase.map((coord) => {
          let cur = [coord[0], coord[1]];
          for (let i = 0; i < seat; i++) cur = rotateCCW(cur, size);
          return Object.freeze(cur);
        })
      );
    }
    return Object.freeze(paths);
  }

  // --------------------------------------------------------------------------
  // Variant A: Classic 5×5 Board (25 squares per player: 0..24)
  // - Outer ring (16): CCW from [4,2] to [4,1]
  // - Inner ring (8):  CW  from [3,1] to [3,2]
  // - Center Home (1): [2,2]
  // --------------------------------------------------------------------------
  const BASE_5X5_RED = [
    // Outer ring (CCW) — indices 0..15
    [4, 2], [4, 3], [4, 4], [3, 4],
    [2, 4], [1, 4], [0, 4], [0, 3],
    [0, 2], [0, 1], [0, 0], [1, 0],
    [2, 0], [3, 0], [4, 0], [4, 1],
    // Inner ring (CW) — indices 16..23
    [3, 1], [2, 1], [1, 1], [1, 2],
    [1, 3], [2, 3], [3, 3], [3, 2],
    // Center Home — index 24
    [2, 2]
  ];

  // --------------------------------------------------------------------------
  // Variant B: Extended 7×7 Board (48 squares per player: 0..47)
  // Every consecutive step is strictly orthogonal (Manhattan distance = 1).
  // Note: On a 7×7 checkerboard, center [3,3] (even) and edge midpoint [6,3]
  // (odd) have opposite parity, so the maximum orthogonal symmetric path into
  // [3,3] traverses 48 squares (24 outer + 16 middle + 7 inner + 1 center).
  // Each player follows the exact same 90°-rotated geometry symmetrically.
  // - Outer ring (24):  CCW from [6,3] to [6,2]
  // - Middle ring (16): CW  from [5,2] to [5,3]
  // - Inner ring (7):   CW  from [4,3] to [3,4]
  // - Center Home (1):  [3,3]
  // --------------------------------------------------------------------------
  const BASE_7X7_RED = [
    // Outer ring (CCW) — indices 0..23
    [6, 3], [6, 4], [6, 5], [6, 6],
    [5, 6], [4, 6], [3, 6], [2, 6],
    [1, 6], [0, 6], [0, 5], [0, 4],
    [0, 3], [0, 2], [0, 1], [0, 0],
    [1, 0], [2, 0], [3, 0], [4, 0],
    [5, 0], [6, 0], [6, 1], [6, 2],
    // Middle ring (CW) — indices 24..39
    [5, 2], [5, 1], [4, 1], [3, 1],
    [2, 1], [1, 1], [1, 2], [1, 3],
    [1, 4], [1, 5], [2, 5], [3, 5],
    [4, 5], [5, 5], [5, 4], [5, 3],
    // Inner ring (CW) — indices 40..46
    [4, 3], [4, 2], [3, 2], [2, 2],
    [2, 3], [2, 4], [3, 4],
    // Center Home — index 47
    [3, 3]
  ];

  const BOARD_CONFIGS = Object.freeze({
    "5x5": Object.freeze({
      variant: "5x5",
      version: 1,
      size: 5,
      centerCoord: Object.freeze([2, 2]),
      homeIndex: 24,
      pathLength: 25,
      innerRingStartIndex: 16,
      startCoords: Object.freeze({
        0: Object.freeze([4, 2]),
        1: Object.freeze([2, 4]),
        2: Object.freeze([0, 2]),
        3: Object.freeze([2, 0])
      }),
      outerSafeCoords: Object.freeze([
        Object.freeze([4, 2]),
        Object.freeze([2, 4]),
        Object.freeze([0, 2]),
        Object.freeze([2, 0])
      ]),
      middleSafeCoords: Object.freeze([]),
      innerSafeCoords: Object.freeze([
        Object.freeze([3, 2]),
        Object.freeze([2, 3]),
        Object.freeze([1, 2]),
        Object.freeze([2, 1])
      ]),
      paths: buildPathsFromBase(BASE_5X5_RED, 5)
    }),

    "7x7": Object.freeze({
      variant: "7x7",
      version: 1,
      size: 7,
      centerCoord: Object.freeze([3, 3]),
      homeIndex: 47,
      pathLength: 48,
      innerRingStartIndex: 24, // Entering middle ring counts as leaving outer ring
      startCoords: Object.freeze({
        0: Object.freeze([6, 3]),
        1: Object.freeze([3, 6]),
        2: Object.freeze([0, 3]),
        3: Object.freeze([3, 0])
      }),
      outerSafeCoords: Object.freeze([
        Object.freeze([6, 3]),
        Object.freeze([3, 6]),
        Object.freeze([0, 3]),
        Object.freeze([3, 0])
      ]),
      middleSafeCoords: Object.freeze([
        Object.freeze([5, 3]),
        Object.freeze([3, 5]),
        Object.freeze([1, 3]),
        Object.freeze([3, 1])
      ]),
      innerSafeCoords: Object.freeze([
        Object.freeze([4, 3]),
        Object.freeze([3, 4]),
        Object.freeze([2, 3]),
        Object.freeze([3, 2])
      ]),
      paths: buildPathsFromBase(BASE_7X7_RED, 7)
    })
  });

  function getBoardConfig(variant) {
    return BOARD_CONFIGS[variant] || BOARD_CONFIGS["5x5"];
  }

  function isValidVariant(variant) {
    return variant === "5x5" || variant === "7x7";
  }

  function getPath(seatId, variant) {
    const cfg = getBoardConfig(variant);
    return cfg.paths[seatId] || null;
  }

  function getCoordForProgress(seatId, progress, variant) {
    if (progress === YARD_INDEX) return null;
    const path = getPath(seatId, variant);
    if (!path || progress < 0 || progress >= path.length) return null;
    return path[progress];
  }

  function getCoordKeyForProgress(seatId, progress, variant) {
    const coord = getCoordForProgress(seatId, progress, variant);
    return coord ? coordKey(coord) : null;
  }

  function getSafeKeys(rules, variant) {
    const cfg = getBoardConfig(variant);
    const set = new Set();
    // Center Home is always protected once a token finishes
    set.add(coordKey(cfg.centerCoord));
    if (rules && rules.safeSquaresEnabled === false) {
      return set;
    }
    const useOuter = !rules || rules.useOuterSafeSquares !== false;
    const useMiddle = !rules || rules.useMiddleSafeSquares !== false;
    const useInner = Boolean(rules && rules.useInnerSafeSquares);

    if (useOuter) cfg.outerSafeCoords.forEach((c) => set.add(coordKey(c)));
    if (useMiddle) cfg.middleSafeCoords.forEach((c) => set.add(coordKey(c)));
    if (useInner) cfg.innerSafeCoords.forEach((c) => set.add(coordKey(c)));
    return set;
  }

  function isSafeCoord(coord, rules, variant) {
    if (!coord) return false;
    return getSafeKeys(rules, variant).has(coordKey(coord));
  }

  function isStartCoord(coord, variant) {
    if (!coord) return -1;
    const cfg = getBoardConfig(variant);
    const k = coordKey(coord);
    for (let seat = 0; seat < 4; seat++) {
      if (coordKey(cfg.startCoords[seat]) === k) return seat;
    }
    return -1;
  }

  function isCenterCoord(coord, variant) {
    const cfg = getBoardConfig(variant);
    return Boolean(coord && coord[0] === cfg.centerCoord[0] && coord[1] === cfg.centerCoord[1]);
  }

  function isInnerRingCoord(coord, variant) {
    const cfg = getBoardConfig(variant);
    if (!coord) return false;
    const [r, c] = coord;
    const [cr, cc] = cfg.centerCoord;
    return Math.max(Math.abs(r - cr), Math.abs(c - cc)) === 1;
  }

  function isMiddleRingCoord(coord, variant) {
    const cfg = getBoardConfig(variant);
    if (!coord || cfg.size < 7) return false;
    const [r, c] = coord;
    const [cr, cc] = cfg.centerCoord;
    return Math.max(Math.abs(r - cr), Math.abs(c - cc)) === 2;
  }

  function validateBoardPaths(variant) {
    const cfg = getBoardConfig(variant);
    const errors = [];
    const cKey = coordKey(cfg.centerCoord);
    for (let seat = 0; seat < 4; seat++) {
      const path = cfg.paths[seat];
      if (!Array.isArray(path) || path.length !== cfg.pathLength) {
        errors.push(`${variant} Seat ${seat}: invalid path length`);
        continue;
      }
      if (coordKey(path[0]) !== coordKey(cfg.startCoords[seat])) {
        errors.push(`${variant} Seat ${seat}: start mismatch`);
      }
      if (coordKey(path[cfg.homeIndex]) !== cKey) {
        errors.push(`${variant} Seat ${seat}: home mismatch`);
      }
      const seen = new Set();
      for (let i = 0; i < path.length; i++) {
        const [r, c] = path[i];
        if (r < 0 || r >= cfg.size || c < 0 || c >= cfg.size) {
          errors.push(`${variant} Seat ${seat}: out of bounds at step ${i}`);
        }
        const k = coordKey(path[i]);
        if (seen.has(k)) {
          errors.push(`${variant} Seat ${seat}: repeats cell ${k} at step ${i}`);
        }
        seen.add(k);
        if (i > 0) {
          const [pr, pc] = path[i - 1];
          const dist = Math.abs(r - pr) + Math.abs(c - pc);
          if (dist !== 1) {
            errors.push(`${variant} Seat ${seat}: non-orthogonal jump ${pr},${pc} -> ${r},${c} at step ${i}`);
          }
        }
      }
    }
    return { valid: errors.length === 0, errors };
  }

  function validateAllPaths(variant) {
    if (variant) return validateBoardPaths(variant);
    const r5 = validateBoardPaths("5x5");
    const r7 = validateBoardPaths("7x7");
    return {
      valid: r5.valid && r7.valid,
      errors: r5.errors.concat(r7.errors)
    };
  }

  // Backward-compatible default exports pointing to 5×5 constants
  const DEFAULT_5 = BOARD_CONFIGS["5x5"];

  return {
    BOARD_SIZE: DEFAULT_5.size,
    CENTER_COORD: DEFAULT_5.centerCoord,
    INNER_RING_START_INDEX: DEFAULT_5.innerRingStartIndex,
    HOME_INDEX: DEFAULT_5.homeIndex,
    YARD_INDEX,
    START_COORDS: DEFAULT_5.startCoords,
    OUTER_SAFE_COORDS: DEFAULT_5.outerSafeCoords,
    INNER_SAFE_COORDS: DEFAULT_5.innerSafeCoords,
    PLAYER_PATHS: DEFAULT_5.paths,
    BOARD_CONFIGS,
    coordKey,
    getBoardConfig,
    isValidVariant,
    getPath,
    getCoordForProgress,
    getCoordKeyForProgress,
    getSafeKeys,
    isSafeCoord,
    isStartCoord,
    isCenterCoord,
    isInnerRingCoord,
    isMiddleRingCoord,
    validateBoardPaths,
    validateAllPaths
  };
});
