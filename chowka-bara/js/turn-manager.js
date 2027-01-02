/* ============================================================================
   चौका बारा (Chowka Bara) — Turn State Machine & Input Lock Guard
   Prevents double-taps, simultaneous animations, and out-of-turn actions.
   ============================================================================ */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ChowkaBaraTurnManager = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const PHASES = Object.freeze({
    IDLE: "IDLE",
    READY_TO_THROW: "READY_TO_THROW",
    THROWING: "THROWING",
    AWAITING_MOVE: "AWAITING_MOVE",
    MOVING: "MOVING",
    AUTO_PASSING: "AUTO_PASSING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER"
  });

  function createTurnManager() {
    let locked = false;
    let paused = false;
    let pausedFromPhase = null;
    let generation = 0; // Incremented on reset/new game to cancel stale timers

    function isInputLocked() {
      return locked || paused;
    }

    function canThrow(state) {
      if (!state || isInputLocked()) return false;
      if (state.winnerSeatId !== null) return false;
      return state.phase === PHASES.READY_TO_THROW && !state.pendingRoll;
    }

    function canSelectToken(state, seatId) {
      if (!state || isInputLocked()) return false;
      if (state.winnerSeatId !== null) return false;
      if (state.phase !== PHASES.AWAITING_MOVE || !state.pendingRoll) return false;
      const active = state.players[state.currentTurnIndex];
      return Boolean(active && active.seatId === seatId);
    }

    function lock() {
      locked = true;
    }

    function unlock() {
      locked = false;
    }

    function pause(state) {
      if (paused) return;
      paused = true;
      pausedFromPhase = state ? state.phase : null;
    }

    function resume() {
      paused = false;
      const prev = pausedFromPhase;
      pausedFromPhase = null;
      return prev;
    }

    function isPaused() {
      return paused;
    }

    function bumpGeneration() {
      generation++;
      locked = false;
      paused = false;
      pausedFromPhase = null;
      return generation;
    }

    function getGeneration() {
      return generation;
    }

    function isCurrentGeneration(gen) {
      return gen === generation;
    }

    return {
      PHASES,
      isInputLocked,
      canThrow,
      canSelectToken,
      lock,
      unlock,
      pause,
      resume,
      isPaused,
      bumpGeneration,
      getGeneration,
      isCurrentGeneration
    };
  }

  return {
    PHASES,
    createTurnManager
  };
});
