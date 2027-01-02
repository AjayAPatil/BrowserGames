/* ============================================================================
   चौका बारा (Chowka Bara) — Board Coordinates, Safe Houses & Movement Paths
   All movement logic reads from these coordinate arrays rather than UI code.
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

  const BOARD_SIZE = 5;
  const CENTER_COORD = Object.freeze([2, 2]);
  const INNER_RING_START_INDEX = 16; // Indices 0..15 outer ring, 16..23 inner ring, 24 center home
  const HOME_INDEX = 24;
  const YARD_INDEX = -1;

  // Fixed starting safe-square coordinates (middle of each player's outer edge)
  const START_COORDS = Object.freeze({
    0: Object.freeze([4, 2]), // Red — Bottom
    1: Object.freeze([2, 4]), // Green — Right
    2: Object.freeze([0, 2]), // Yellow — Top
    3: Object.freeze([2, 0])  // Blue — Left
  });

  // Outer cross safe houses (traditional X-marked mane/ghara squares)
  const OUTER_SAFE_COORDS = Object.freeze([
    Object.freeze([4, 2]),
    Object.freeze([2, 4]),
    Object.freeze([0, 2]),
    Object.freeze([2, 0])
  ]);

  // Optional inner cross safe squares (regional variant toggle)
  const INNER_SAFE_COORDS = Object.freeze([
    Object.freeze([3, 2]),
    Object.freeze([2, 3]),
    Object.freeze([1, 2]),
    Object.freeze([2, 1])
  ]);

  function coordKey(coord) {
    return coord[0] + "," + coord[1];
  }

  // Rotate a [row, col] coordinate 90° counter-clockwise around center [2, 2]
  function rotateCCW(coord) {
    return [4 - coord[1], coord[0]];
  }

  // Base movement path for Seat 0 (Red, Bottom):
  // - Outer ring (16 squares): Counter-clockwise from [4,2] to [4,1]
  // - Inner ring (8 squares): Clockwise from [3,1] to [3,2]
  // - Center home (1 square): [2,2]
  const BASE_RED_PATH = Object.freeze([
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
  ].map((pair) => Object.freeze([pair[0], pair[1]])));

  function buildPathForRotations(rotations) {
    return Object.freeze(
      BASE_RED_PATH.map((coord) => {
        let cur = [coord[0], coord[1]];
        for (let i = 0; i < rotations; i++) {
          cur = rotateCCW(cur);
        }
        return Object.freeze(cur);
      })
    );
  }

  // Explicit coordinate-based movement paths for all four seats
  const PLAYER_PATHS = Object.freeze({
    0: BASE_RED_PATH,           // Red (Bottom -> CCW outer -> CW inner -> Center)
    1: buildPathForRotations(1), // Green (Right)
    2: buildPathForRotations(2), // Yellow (Top)
    3: buildPathForRotations(3)  // Blue (Left)
  });

  // Lookup sets for safe checks
  const OUTER_SAFE_KEYS = new Set(OUTER_SAFE_COORDS.map(coordKey));
  const INNER_SAFE_KEYS = new Set(INNER_SAFE_COORDS.map(coordKey));
  const CENTER_KEY = coordKey(CENTER_COORD);

  function getPath(seatId) {
    return PLAYER_PATHS[seatId] || null;
  }

  function getCoordForProgress(seatId, progress) {
    if (progress === YARD_INDEX) return null;
    const path = PLAYER_PATHS[seatId];
    if (!path || progress < 0 || progress >= path.length) return null;
    return path[progress];
  }

  function getCoordKeyForProgress(seatId, progress) {
    const coord = getCoordForProgress(seatId, progress);
    return coord ? coordKey(coord) : null;
  }

  function getSafeKeys(rules) {
    const set = new Set();
    // Center home square is always protected (finished tokens cannot be captured)
    set.add(CENTER_KEY);
    const useOuter = !rules || rules.useOuterSafeSquares !== false;
    const useInner = Boolean(rules && rules.useInnerSafeSquares);
    if (useOuter) {
      OUTER_SAFE_KEYS.forEach((k) => set.add(k));
    }
    if (useInner) {
      INNER_SAFE_KEYS.forEach((k) => set.add(k));
    }
    return set;
  }

  function isSafeCoord(coord, rules) {
    if (!coord) return false;
    return getSafeKeys(rules).has(coordKey(coord));
  }

  function isStartCoord(coord) {
    if (!coord) return -1;
    const k = coordKey(coord);
    for (let seat = 0; seat < 4; seat++) {
      if (coordKey(START_COORDS[seat]) === k) return seat;
    }
    return -1;
  }

  function isCenterCoord(coord) {
    return Boolean(coord && coord[0] === CENTER_COORD[0] && coord[1] === CENTER_COORD[1]);
  }

  function isInnerRingCoord(coord) {
    if (!coord) return false;
    const r = coord[0];
    const c = coord[1];
    return r >= 1 && r <= 3 && c >= 1 && c <= 3 && !(r === 2 && c === 2);
  }

  function isOuterRingCoord(coord) {
    if (!coord) return false;
    const r = coord[0];
    const c = coord[1];
    return r === 0 || r === 4 || c === 0 || c === 4;
  }

  // Validate structural integrity of all paths (used by unit tests)
  function validateAllPaths() {
    const errors = [];
    for (let seat = 0; seat < 4; seat++) {
      const path = PLAYER_PATHS[seat];
      if (!Array.isArray(path) || path.length !== 25) {
        errors.push("Seat " + seat + " path length invalid");
        continue;
      }
      if (coordKey(path[0]) !== coordKey(START_COORDS[seat])) {
        errors.push("Seat " + seat + " does not start at START_COORDS");
      }
      if (coordKey(path[HOME_INDEX]) !== CENTER_KEY) {
        errors.push("Seat " + seat + " does not end at center");
      }
      const seen = new Set();
      for (let i = 0; i < path.length; i++) {
        const [r, c] = path[i];
        if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) {
          errors.push("Seat " + seat + " out of bounds at step " + i);
        }
        const k = coordKey(path[i]);
        if (seen.has(k)) {
          errors.push("Seat " + seat + " repeats square " + k);
        }
        seen.add(k);
        if (i > 0) {
          const [pr, pc] = path[i - 1];
          const dist = Math.abs(r - pr) + Math.abs(c - pc);
          if (dist !== 1) {
            errors.push("Seat " + seat + " non-adjacent jump at step " + i + ": " + pr + "," + pc + " -> " + r + "," + c);
          }
        }
      }
    }
    return { valid: errors.length === 0, errors };
  }

  return {
    BOARD_SIZE,
    CENTER_COORD,
    INNER_RING_START_INDEX,
    HOME_INDEX,
    YARD_INDEX,
    START_COORDS,
    OUTER_SAFE_COORDS,
    INNER_SAFE_COORDS,
    PLAYER_PATHS,
    coordKey,
    getPath,
    getCoordForProgress,
    getCoordKeyForProgress,
    getSafeKeys,
    isSafeCoord,
    isStartCoord,
    isCenterCoord,
    isInnerRingCoord,
    isOuterRingCoord,
    validateAllPaths
  };
});
