/* ============================================================================
   Dice Roll — Core Engine (Pure Logic)
   Fair 1–6 random number generation, roll aggregation, statistics updates,
   color contrast helpers, and target checking.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.DiceRollConfig;

  /**
   * Generates a uniformly random integer in [1, 6].
   * Uses crypto.getRandomValues with rejection sampling to avoid modulo bias,
   * falling back cleanly to Math.random() on older environments.
   */
  function rollSingleDie() {
    if (root.crypto && typeof root.crypto.getRandomValues === "function") {
      const buf = new Uint8Array(1);
      // Largest multiple of 6 fitting in 0..255 is 252 (values 0..251 map evenly)
      let val = 255;
      while (val >= 252) {
        root.crypto.getRandomValues(buf);
        val = buf[0];
      }
      return (val % 6) + 1;
    }
    return Math.floor(Math.random() * 6) + 1;
  }

  function rollDiceSet(count) {
    const clamped = Math.max(C.MIN_DICE, Math.min(C.MAX_DICE, Math.floor(count || 1)));
    const results = [];
    for (let i = 0; i < clamped; i++) {
      results.push(rollSingleDie());
    }
    return results;
  }

  function summarizeRoll(values) {
    if (!Array.isArray(values) || !values.length) {
      return { total: 0, min: 0, max: 0, count: 0 };
    }
    let total = 0;
    let min = 7;
    let max = 0;
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      total += v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { total, min, max, count: values.length };
  }

  function checkTarget(values, targetNumber) {
    const target = Math.max(1, Math.min(6, Math.floor(targetNumber || 1)));
    const matches = values.filter((v) => v === target).length;
    return {
      target,
      matched: matches > 0,
      matchCount: matches
    };
  }

  function recordRollStats(stats, values, options) {
    const opts = options || {};
    const summary = summarizeRoll(values);
    const next = {
      totalRolls: stats.totalRolls + 1,
      totalDiceRolled: stats.totalDiceRolled + summary.count,
      frequencies: Object.assign({}, stats.frequencies),
      history: Array.isArray(stats.history) ? stats.history.slice() : [],
      targetStats: {
        hits: stats.targetStats ? stats.targetStats.hits : 0,
        misses: stats.targetStats ? stats.targetStats.misses : 0
      }
    };

    for (let i = 0; i < values.length; i++) {
      const face = values[i];
      if (face >= 1 && face <= 6) {
        next.frequencies[face] = (next.frequencies[face] || 0) + 1;
      }
    }

    let targetResult = null;
    if (opts.mode === "target" && opts.targetNumber) {
      targetResult = checkTarget(values, opts.targetNumber);
      if (targetResult.matched) next.targetStats.hits += 1;
      else next.targetStats.misses += 1;
    }

    const entry = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      values: values.slice(),
      total: summary.total,
      mode: opts.mode || "single",
      target: targetResult ? targetResult.target : null,
      matched: targetResult ? targetResult.matched : null,
      timestamp: Date.now()
    };

    next.history.unshift(entry);
    if (next.history.length > C.MAX_HISTORY) {
      next.history.length = C.MAX_HISTORY;
    }

    return { stats: next, summary, targetResult, entry };
  }

  function getMostFrequent(frequencies) {
    let bestCount = 0;
    const leaders = [];
    for (let f = 1; f <= 6; f++) {
      const c = Number(frequencies && frequencies[f]) || 0;
      if (c > bestCount) {
        bestCount = c;
        leaders.length = 0;
        leaders.push(f);
      } else if (c === bestCount && c > 0) {
        leaders.push(f);
      }
    }
    return { count: bestCount, faces: leaders };
  }

  /**
   * Computes a darker/lighter edge shade for a custom hex dice colour so
   * bevels and cube edges stay crisp and realistic.
   */
  function shadeHex(hex, amount) {
    const clean = String(hex || "#ffffff").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#c6d4e6";
    const num = parseInt(clean, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    r = Math.max(0, Math.min(255, Math.round(r + amount)));
    g = Math.max(0, Math.min(255, Math.round(g + amount)));
    b = Math.max(0, Math.min(255, Math.round(b + amount)));
    return (
      "#" +
      ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
    );
  }

  function getLuminance(hex) {
    const clean = String(hex || "#ffffff").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 1;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function deriveDiceColors(diceColor) {
    const lum = getLuminance(diceColor);
    return {
      face: diceColor,
      faceAlt: shadeHex(diceColor, lum > 0.5 ? -16 : 18),
      edge: shadeHex(diceColor, lum > 0.5 ? -54 : -32),
      border: lum > 0.2 ? shadeHex(diceColor, -95) : "#4a5568"
    };
  }

  /**
   * Computes next cumulative CSS rotation so the cube tumbles forward
   * in multiple axes and stops squarely on `targetFace`.
   */
  function computeNextRotation(current, targetFace, spinCount) {
    const base = C.FACE_ROTATIONS[targetFace] || C.FACE_ROTATIONS[1];
    const spins = Math.max(1, Math.floor(spinCount || 2));

    const curX = current && Number.isFinite(current.x) ? current.x : 0;
    const curY = current && Number.isFinite(current.y) ? current.y : 0;

    // Advance by whole turns plus offset needed to match base angle mod 360
    const modX = ((base.x - (curX % 360)) % 360 + 360) % 360;
    const modY = ((base.y - (curY % 360)) % 360 + 360) % 360;

    const extraTurnsX = spins + (Math.random() < 0.5 ? 0 : 1);
    const extraTurnsY = spins + (Math.random() < 0.5 ? 0 : 1);

    // Ensure non-zero rotation change even if rolling the same face twice
    const nextX = curX + modX + extraTurnsX * 360;
    const nextY = curY + modY + extraTurnsY * 360;

    return { x: nextX, y: nextY };
  }

  root.DiceRollEngine = Object.freeze({
    rollSingleDie,
    rollDiceSet,
    summarizeRoll,
    checkTarget,
    recordRollStats,
    getMostFrequent,
    shadeHex,
    deriveDiceColors,
    computeNextRotation
  });
})(window);
