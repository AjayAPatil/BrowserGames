/* ============================================================================
   चौका बारा (Chowka Bara) — Pure Cowrie Shell Simulation
   Four cowrie shells (open = 1, closed = 0). Separated cleanly from the UI.
   Scoring: 1 open -> 1, 2 -> 2, 3 -> 3, 4 -> 4 (Chowka), 0 -> 8 (Bara / Ashta).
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

  const SHELL_COUNT = 4;

  // Exact Chowka Bara probabilities for 4 fair cowrie shells:
  // 1 open: 4/16, 2 open: 6/16, 3 open: 4/16, 4 open: 1/16, 0 open (8): 1/16
  const OUTCOME_PROBABILITIES = Object.freeze({
    1: 4 / 16,
    2: 6 / 16,
    3: 4 / 16,
    4: 1 / 16,
    8: 1 / 16
  });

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

  function scoreOpenCount(openCount) {
    const count = Math.max(0, Math.min(SHELL_COUNT, Math.floor(Number(openCount) || 0)));
    return count === 0 ? 8 : count;
  }

  function evaluateShells(shells, rules) {
    if (!Array.isArray(shells) || shells.length !== SHELL_COUNT) {
      throw new Error("Cowrie throw must contain exactly 4 shell results");
    }
    const normalized = shells.map((s) => (s ? 1 : 0));
    const openCount = normalized.reduce((sum, v) => sum + v, 0);
    const value = scoreOpenCount(openCount);
    const grantsExtraThrow = Boolean(
      (value === 4 && (!rules || rules.extraThrowOnFour !== false)) ||
      (value === 8 && (!rules || rules.extraThrowOnEight !== false))
    );
    return {
      shells: normalized,
      openCount,
      value,
      isChowka: value === 4,
      isBara: value === 8,
      grantsExtraThrow
    };
  }

  function throwShells(rules, bitGenerator) {
    const nextBit = typeof bitGenerator === "function" ? bitGenerator : getSecureRandomBit;
    const shells = [];
    for (let i = 0; i < SHELL_COUNT; i++) {
      shells.push(nextBit() ? 1 : 0);
    }
    return evaluateShells(shells, rules);
  }

  return {
    SHELL_COUNT,
    OUTCOME_PROBABILITIES,
    scoreOpenCount,
    evaluateShells,
    throwShells
  };
});
