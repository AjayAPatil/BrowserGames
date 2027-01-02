"use strict";
const assert = require("assert");
const Config = require("../chowka-bara/js/config.js");
const BoardData = require("../chowka-bara/js/board-data.js");
const Cowrie = require("../chowka-bara/js/cowrie.js");
const Rules = require("../chowka-bara/js/rules.js");
const Movement = require("../chowka-bara/js/movement.js");
const TurnManager = require("../chowka-bara/js/turn-manager.js");
const AI = require("../chowka-bara/js/ai.js");
const I18n = require("../chowka-bara/js/localization.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  PASS:", name);
  } catch (err) {
    failed++;
    console.error("  FAIL:", name);
    console.error("   ", err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

console.log("चौका बारा (Chowka Bara) v2 — Deterministic Unit Tests (5×5, 7×7, Rules, Multiplayer)");

test("1. Both 5×5 (len 25) and 7×7 (len 48) seat paths are valid, orthogonal & unique", () => {
  const all = BoardData.validateAllPaths();
  assert.strictEqual(all.valid, true, all.errors.join("; "));
  assert.strictEqual(BoardData.getBoardConfig("5x5").pathLength, 25);
  assert.strictEqual(BoardData.getBoardConfig("7x7").pathLength, 48);
  assert.deepStrictEqual(BoardData.getPath(0, "7x7")[0], [6, 3]);
  assert.deepStrictEqual(BoardData.getPath(1, "7x7")[0], [3, 6]);
  assert.deepStrictEqual(BoardData.getPath(2, "7x7")[0], [0, 3]);
  assert.deepStrictEqual(BoardData.getPath(3, "7x7")[0], [3, 0]);
  for (let s = 0; s < 4; s++) {
    assert.deepStrictEqual(BoardData.getPath(s, "5x5")[24], [2, 2]);
    assert.deepStrictEqual(BoardData.getPath(s, "7x7")[47], [3, 3]);
  }
});

test("2. All 16 cowrie shell combinations (4 shells) & 5-shell config score accurately", () => {
  for (let mask = 0; mask < 16; mask++) {
    const shells = [(mask & 1) ? 1 : 0, (mask & 2) ? 1 : 0, (mask & 4) ? 1 : 0, (mask & 8) ? 1 : 0];
    const open = shells.reduce((a, b) => a + b, 0);
    const expected = open === 0 ? 8 : open;
    const res = Cowrie.evaluateShells(shells, Config.CLASSIC_RULES);
    assert.strictEqual(res.value, expected);
    assert.strictEqual(res.grantsExtraThrow, expected === 4 || expected === 8);
  }

  const r5 = Rules.sanitizeRules({ profile: "custom", shellCount: 5 });
  assert.strictEqual(Cowrie.evaluateShells([0, 0, 0, 0, 0], r5).value, 10);
  assert.strictEqual(Cowrie.evaluateShells([1, 1, 1, 1, 1], r5).value, 5);
  assert.strictEqual(Cowrie.evaluateShells([1, 1, 0, 0, 0], r5).value, 2);
});

test("3. Default rules allow immediate entry on any throw; Custom 4-or-8 gate works", () => {
  const state = Movement.createGameState({ mode: "pvp2", boardVariant: "5x5" });
  const r2 = Movement.applyThrow(state, [1, 1, 0, 0]);
  assert.strictEqual(r2.autoAction, "move");
  assert.strictEqual(r2.legalMoves.length, 4);

  const strictRules = Rules.sanitizeRules({ profile: "custom", entryRequirement: "four_or_eight" });
  const strictState = Movement.createGameState({ mode: "pvp2", rules: strictRules });
  const r2Strict = Movement.applyThrow(strictState, [1, 1, 0, 0]);
  assert.strictEqual(r2Strict.autoAction, "auto_pass");
  assert.strictEqual(r2Strict.state.currentTurnIndex, 1);
});

test("4. Contradictory custom rule configs are safely normalized", () => {
  const impossible = Rules.sanitizeRules({
    profile: "custom",
    shellCount: 4,
    shellScores: { 0: 6, 1: 1, 2: 2, 3: 3, 4: 5 }, // Cannot produce 4 or 8!
    entryRequirement: "four_only",
    maxConsecutiveExtraThrows: -3,
    capturesEnabled: false,
    extraThrowOnCapture: true
  });
  assert.strictEqual(impossible.entryRequirement, "any");
  assert.strictEqual(impossible.maxConsecutiveExtraThrows, 0);
  assert.strictEqual(impossible.extraThrowOnCapture, false);
  assert.strictEqual(Rules.validateRuleConfig(impossible).valid, true);
});

test("5. 7×7 middle safe squares protect tokens & captures work on unprotected 7×7 squares", () => {
  const s = Movement.createGameState({ mode: "pvp2", boardVariant: "7x7" });
  assert.strictEqual(BoardData.isSafeCoord([5, 3], s.rules, "7x7"), true);
  assert.strictEqual(BoardData.isSafeCoord([6, 4], s.rules, "7x7"), false);

  // Red [6,3]=0 -> [6,4]=1; Yellow path[13] = [6,4]? Find exact matching index dynamically
  const targetKey = BoardData.coordKey([6, 4]);
  const yellowIdx = BoardData.getPath(2, "7x7").findIndex((c) => BoardData.coordKey(c) === targetKey);
  assert.ok(yellowIdx >= 0);

  s.players[0].tokens[0] = 0; // [6,3]
  s.players[1].tokens[0] = yellowIdx; // [6,4] (unprotected)
  const thr = Movement.applyThrow(s, [1, 0, 0, 0]);
  const ex = Movement.executeMove(thr.state, 0);
  assert.strictEqual(ex.captures.length, 1);
  assert.strictEqual(ex.state.players[1].tokens[0], -1);
});

test("6. safeSquaresEnabled=false and sharedSafeSquares=false behave accurately", () => {
  const noSafe = Rules.sanitizeRules({ profile: "custom", safeSquaresEnabled: false });
  assert.strictEqual(BoardData.isSafeCoord([4, 2], noSafe, "5x5"), false);
  assert.strictEqual(BoardData.isSafeCoord([2, 2], noSafe, "5x5"), true); // Home always protected

  const noShare = Rules.sanitizeRules({ profile: "custom", sharedSafeSquares: false });
  const s = Movement.createGameState({ mode: "pvp2", rules: noShare, boardVariant: "5x5" });
  s.players[0].tokens[0] = 6; // [0,4]
  s.players[1].tokens[0] = 0; // Yellow at [0,2] safe square
  const check = Rules.evaluateTokenMove(s, 0, 0, 2); // lands on [0,2]
  assert.strictEqual(check.legal, false);
  assert.strictEqual(check.reason, "blocked_safe_square");
});

test("7. allowPassThrough=false and blockByOwnStack=true block jumps cleanly", () => {
  const noPass = Rules.sanitizeRules({ profile: "custom", allowPassThrough: false });
  const s = Movement.createGameState({ mode: "pvp2", rules: noPass, boardVariant: "5x5" });
  s.players[0].tokens[0] = 0; // [4,2]
  const blockKey = BoardData.coordKey(BoardData.getPath(0, "5x5")[1]);
  const yPos = BoardData.getPath(2, "5x5").findIndex((c) => BoardData.coordKey(c) === blockKey);
  s.players[1].tokens[0] = yPos;
  const blocked = Rules.evaluateTokenMove(s, 0, 0, 2);
  assert.strictEqual(blocked.legal, false);
  assert.strictEqual(blocked.reason, "blocked_path");

  const ownBlock = Rules.sanitizeRules({ profile: "custom", blockByOwnStack: true });
  const s2 = Movement.createGameState({ mode: "pvp2", rules: ownBlock, boardVariant: "5x5" });
  s2.players[0].tokens = [0, 1, 1, -1]; // Own stack of 2 at index 1
  const blockedOwn = Rules.evaluateTokenMove(s2, 0, 0, 2);
  assert.strictEqual(blockedOwn.legal, false);
  assert.strictEqual(blockedOwn.reason, "blocked_by_own");
});

test("8. maxConsecutiveExtraThrows limits chained extra throws accurately", () => {
  const limited = Rules.sanitizeRules({ profile: "custom", maxConsecutiveExtraThrows: 1 });
  let s = Movement.createGameState({ mode: "pvp2", rules: limited });
  const t1 = Movement.applyThrow(s, [1, 1, 1, 1]); // First 4 -> grants 1st extra
  assert.strictEqual(t1.state.extraThrowsRemaining, 1);
  s = Movement.executeMove(t1.state, 0).state;
  const t2 = Movement.applyThrow(s, [1, 1, 1, 1]); // Second 4 -> hits maxConsecutiveExtraThrows=1!
  assert.strictEqual(t2.state.extraThrowsRemaining, 0);
  s = Movement.executeMove(t2.state, 0).state;
  assert.strictEqual(s.currentTurnIndex, 1); // Turn passes!
});

test("9. Easy Rules preset enables inner safe squares, overshoot Home & extra throw on Home", () => {
  const easy = Rules.getPresetRules("easy");
  assert.strictEqual(easy.exactHomeEntry, false);
  assert.strictEqual(easy.extraThrowOnHome, true);
  assert.strictEqual(easy.useInnerSafeSquares, true);
  const s = Movement.createGameState({ mode: "pvp2", rules: easy, boardVariant: "5x5" });
  s.players[0].tokens = [22, -1, -1, -1];
  const r = Movement.applyThrow(s, [1, 1, 1, 0]); // roll 3 (overshoots 24)
  const ex = Movement.executeMove(r.state, 0);
  assert.strictEqual(ex.move.toProgress, 24);
  assert.strictEqual(ex.extraThrowEarned, true);
});

test("10. Complete simulated games finish cleanly with AI on BOTH 5×5 and 7×7", () => {
  for (const variant of ["5x5", "7x7"]) {
    let state = Movement.createGameState({
      boardVariant: variant,
      mode: "cvc",
      aiDifficulty: "medium"
    });
    let steps = 0;
    while (state.winnerSeatId === null && steps < 2500) {
      steps++;
      const thr = Movement.applyThrow(state);
      assert.strictEqual(thr.ok, true);
      state = thr.state;
      if (thr.autoAction === "move") {
        const active = Movement.getCurrentPlayer(state);
        const pick = AI.chooseMove(state, active.seatId, thr.roll.value, "medium");
        assert.ok(pick && pick.legal);
        const ex = Movement.executeMove(state, pick.tokenIndex);
        assert.strictEqual(ex.ok, true);
        state = ex.state;
      }
    }
    assert.ok(state.winnerSeatId !== null, `${variant} game did not finish in ${steps} steps`);
    const standings = Movement.getStandings(state);
    assert.strictEqual(standings[0].home, 4);
  }
});

test("11. Local multiplayer 2P, 3P & 4P modes support custom names & unique colors", () => {
  const s3 = Movement.createGameState({
    mode: "pvp3",
    boardVariant: "7x7",
    playerNames: { 0: "Aarav", 1: "Meera", 2: "Kabir" },
    playerColors: { 0: "blue", 1: "blue", 2: "yellow" } // Duplicate 'blue' auto-deduped!
  });
  assert.strictEqual(s3.playerCount, 3);
  assert.strictEqual(s3.players.every((p) => p.type === "human"), true);
  assert.strictEqual(s3.players[0].name, "Aarav");
  assert.strictEqual(new Set(s3.players.map((p) => p.colorKey)).size, 3);

  const s4 = Movement.createGameState({ mode: "pvp4", boardVariant: "5x5" });
  assert.strictEqual(s4.playerCount, 4);
  assert.deepStrictEqual(s4.players.map((p) => p.colorKey), ["red", "green", "yellow", "blue"]);
});

test("12. TurnManager guard and I18n strings across EN / MR / HI", () => {
  const tm = TurnManager.createTurnManager();
  const s = Movement.createGameState({ mode: "pvp2" });
  assert.strictEqual(tm.canThrow(s), true);
  tm.lock();
  assert.strictEqual(tm.canThrow(s), false);
  tm.unlock();
  for (const lang of ["en", "mr", "hi"]) {
    assert.ok(I18n.t(lang, "board_7x7").includes("7×7"));
    assert.ok(I18n.t(lang, "passDeviceTitle", { player: "X" }).includes("X"));
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
