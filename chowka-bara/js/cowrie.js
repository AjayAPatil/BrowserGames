/* ============================================================================
   चौका बारा (Chowka Bara) — Configurable Cowrie Shell Simulation
   Supports configurable shell count (default 4, optional 5), custom scoring
   maps, and rule-driven extra-throw evaluation. Separated cleanly from UI.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ChowkaBaraCowrie = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const DEFAULT_SHELL_COUNT = 4;

  // Exact Chowka Bara probabilities for 4 fair cowrie shells:
  // 1 open: 4/16, 2 open: 6/16, 3 open: 4/16, 4 open: 1/16, 0 open (8): 1/16
  const OUTCOME_PROBABILITIES = Object.freeze({
    1: 4 / 16,
    2: 6 / 16,
    3: 4 / 16,
    4: 1 / 16,
    8: 1 / 16
  });

  function nCr(n, r) {
    if (r < 0 || r > n) return 0;
    let res = 1;
    for (let i = 1; i <= r; i++) {
      res = (res * (n - r + i)) / i;
    }
    return res;
  }

  function getShellCount(rules) {
    const raw = Number(rules && rules.shellCount);
    return raw === 5 ? 5 : DEFAULT_SHELL_COUNT;
  }

  function getScoreTable(rules) {
    const count = getShellCount(rules);
    const defaults = count === 5
      ? { 0: 10, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }
      : { 0: 8, 1: 1, 2: 2, 3: 3, 4: 4 };
    const src = rules && rules.shellScores && typeof rules.shellScores === "object"
      ? rules.shellScores
      : null;
    if (!src) return defaults;
    const out = {};
    for (let k = 0; k <= count; k++) {
      const val = Math.floor(Number(src[k]));
      out[k] = Number.isFinite(val) && val >= 1 && val <= 16 ? val : defaults[k];
    }
    return out;
  }

  function getOutcomeProbabilities(rules) {
    const count = getShellCount(rules);
    const table = getScoreTable(rules);
    const total = Math.pow(2, count);
    const probs = {};
    for (let open = 0; open <= count; open++) {
      const val = table[open];
      probs[val] = (probs[val] || 0) + nCr(count, open) / total;
    }
    return probs;
  }

  // Uses Web Crypto API when available for higher-quality randomness, with safe fallback
  function getSecureRandomBit() {
    try {
      const cryptoObj =
        (typeof globalThis !== "undefined" && globalThis.crypto) ||
        (typeof window !== "undefined" && window.crypto) ||
        null;
      if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
        const buf = new Uint8Array(1);
        cryptoObj.getRandomValues(buf);
        return buf[0] & 1;
      }
    } catch (err) {
      // Fall back gracefully if crypto is unavailable
    }
    return Math.random() < 0.5 ? 0 : 1;
  }

  function scoreOpenCount(openCount, rules) {
    const count = getShellCount(rules);
    const clamped = Math.max(0, Math.min(count, Math.floor(Number(openCount) || 0)));
    const table = getScoreTable(rules);
    return table[clamped];
  }

  function doesValueGrantExtra(value, rules) {
    if (!rules) return value === 4 || value === 8;
    if (Array.isArray(rules.extraThrowValues) && rules.extraThrowValues.length > 0) {
      // Also respect explicit boolean toggles for 4 & 8 when present
      if (value === 4 && rules.extraThrowOnFour === false) return false;
      if (value === 8 && rules.extraThrowOnEight === false) return false;
      if (rules.extraThrowValues.includes(value)) return true;
    }
    return Boolean(
      (value === 4 && rules.extraThrowOnFour !== false) ||
      (value === 8 && rules.extraThrowOnEight !== false)
    );
  }

  function evaluateShells(shells, rules) {
    const expectedCount = getShellCount(rules);
    if (!Array.isArray(shells) || (shells.length !== 4 && shells.length !== 5)) {
      throw new Error("Cowrie throw must contain 4 or 5 shell results");
    }
    const normalized = shells.slice(0, expectedCount).map((s) => (s ? 1 : 0));
    while (normalized.length < expectedCount) normalized.push(0);
    const openCount = normalized.reduce((sum, v) => sum + v, 0);
    const value = scoreOpenCount(openCount, rules);
    const grantsExtraThrow = doesValueGrantExtra(value, rules);
    return {
      shells: normalized,
      shellCount: expectedCount,
      openCount,
      value,
      isChowka: value === 4,
      isBara: value === 8 || value === 10,
      grantsExtraThrow
    };
  }

  function throwShells(rules, bitGenerator) {
    const count = getShellCount(rules);
    const nextBit = typeof bitGenerator === "function" ? bitGenerator : getSecureRandomBit;
    const shells = [];
    for (let i = 0; i < count; i++) {
      shells.push(nextBit() ? 1 : 0);
    }
    return evaluateShells(shells, rules);
  }

  return {
    SHELL_COUNT: DEFAULT_SHELL_COUNT,
    OUTCOME_PROBABILITIES,
    getShellCount,
    getScoreTable,
    getOutcomeProbabilities,
    scoreOpenCount,
    doesValueGrantExtra,
    evaluateShells,
    throwShells
  };
});
