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

console.log("चौका बारा (Chowka Bara) — Deterministic Unit Tests");

test("1. All 4 seat paths are valid, length 25, non-repeating, orthogonally adjacent", () => {
  const res = BoardData.validateAllPaths();
  assert.strictEqual(res.valid, true, res.errors.join("; "));
  assert.strictEqual(BoardData.PLAYER_PATHS[0].length, 25);
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[0][0], [4, 2]);
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[1][0], [2, 4]);
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[2][0], [0, 2]);
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[3][0], [2, 0]);
  for (let s = 0; s < 4; s++) {
    assert.deepStrictEqual(BoardData.PLAYER_PATHS[s][24], [2, 2]);
  }
});

test("2. All 16 cowrie shell combinations produce exact traditional movement scores", () => {
  for (let mask = 0; mask < 16; mask++) {
    const shells = [
      (mask & 1) ? 1 : 0,
      (mask & 2) ? 1 : 0,
      (mask & 4) ? 1 : 0,
      (mask & 8) ? 1 : 0
    ];
    const open = shells.reduce((a, b) => a + b, 0);
    const expected = open === 0 ? 8 : open;
    const res = Cowrie.evaluateShells(shells, Config.CLASSIC_RULES);
    assert.strictEqual(res.openCount, open);
    assert.strictEqual(res.value, expected);
    assert.strictEqual(res.grantsExtraThrow, expected === 4 || expected === 8);
  }
});

test("3. Default rules allow immediate entry on any throw; Custom 4-or-8 gate still works", () => {
  // Default: rolling 2 immediately enters a token without waiting/passing
  let state = Movement.createGameState({ mode: "pvp2" });
  const r2Default = Movement.applyThrow(state, [1, 1, 0, 0]);
  assert.strictEqual(r2Default.ok, true);
  assert.strictEqual(r2Default.autoAction, "move");
  assert.strictEqual(r2Default.legalMoves.length, 4);
  assert.strictEqual(r2Default.legalMoves[0].isEntry, true);

  // Rolling 4 enters AND grants extra throw
  const r4 = Movement.applyThrow(state, [1, 1, 1, 1]);
  assert.strictEqual(r4.ok, true);
  assert.strictEqual(r4.roll.value, 4);
  assert.strictEqual(r4.legalMoves.length, 4);
  assert.strictEqual(r4.legalMoves[0].isEntry, true);
  assert.strictEqual(r4.state.extraThrowsRemaining, 1);

  const m = Movement.executeMove(r4.state, 0);
  assert.strictEqual(m.ok, true);
  assert.strictEqual(m.state.players[0].tokens[0], 0); // On starting safe square [4,2]
  assert.strictEqual(m.extraThrowEarned, true);
  assert.strictEqual(m.state.currentTurnIndex, 0); // Still Red's turn!

  // Custom profile with entryRequirement: "four_or_eight" still enforces the gate
  const strictRules = Rules.sanitizeRules({ profile: "custom", entryRequirement: "four_or_eight" });
  const strictState = Movement.createGameState({ mode: "pvp2", rules: strictRules });
  const r2Strict = Movement.applyThrow(strictState, [1, 1, 0, 0]);
  assert.strictEqual(r2Strict.autoAction, "auto_pass");
  assert.strictEqual(r2Strict.state.currentTurnIndex, 1);
});

test("4. Entry works with 0 open shells (8 / Bara) too", () => {
  const state = Movement.createGameState({ mode: "pvp2" });
  const r8 = Movement.applyThrow(state, [0, 0, 0, 0]);
  assert.strictEqual(r8.roll.value, 8);
  assert.strictEqual(r8.autoAction, "move");
  const m = Movement.executeMove(r8.state, 1);
  assert.strictEqual(m.state.players[0].tokens[1], 0);
  assert.strictEqual(m.extraThrowEarned, true);
});

test("5. Capture works on unprotected square and returns victim to yard (-1)", () => {
  const state = Movement.createGameState({ mode: "pvp2" });
  // Red (seat 0) path[1] = [4,3]. Yellow (seat 2) path[9] = [4,3].
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[0][1], [4, 3]);
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[2][9], [4, 3]);
  state.players[0].tokens[0] = 0; // [4,2]
  state.players[1].tokens[0] = 9; // Yellow at [4,3] (NOT safe)

  const thr = Movement.applyThrow(state, [1, 0, 0, 0]); // roll 1
  const move = thr.legalMoves.find((m) => m.tokenIndex === 0);
  assert.ok(move);
  assert.strictEqual(move.captures.length, 1);

  const ex = Movement.executeMove(thr.state, 0);
  assert.strictEqual(ex.captures.length, 1);
  assert.strictEqual(ex.state.players[1].tokens[0], -1); // Back to yard!
  assert.strictEqual(ex.state.players[0].captures, 1);
  assert.strictEqual(ex.extraThrowEarned, true); // Classic grants extra throw on capture
  assert.strictEqual(ex.state.currentTurnIndex, 0);
});

test("6. Safe squares prevent capturing and clearly flag blockedCaptureBySafe", () => {
  const state = Movement.createGameState({ mode: "pvp2" });
  // Red path[8] = [0,2] which is Yellow's starting safe square
  assert.deepStrictEqual(BoardData.PLAYER_PATHS[0][8], [0, 2]);
  state.players[0].tokens[0] = 6; // [0,4]
  state.players[1].tokens[0] = 0; // Yellow on [0,2] safe square

  const thr = Movement.applyThrow(state, [1, 1, 0, 0]); // roll 2 -> lands on [0,2]
  const move = thr.legalMoves.find((m) => m.tokenIndex === 0);
  assert.strictEqual(move.isSafeSquare, true);
  assert.strictEqual(move.captures.length, 0);
  assert.strictEqual(move.blockedCaptureBySafe, true);

  const ex = Movement.executeMove(thr.state, 0);
  assert.strictEqual(ex.captures.length, 0);
  assert.strictEqual(ex.state.players[1].tokens[0], 0); // Still safe!
});

test("7. Inner cross safe squares toggle works in Custom Rules", () => {
  const rules = Rules.sanitizeRules({
    profile: "custom",
    useInnerSafeSquares: true
  });
  assert.strictEqual(BoardData.isSafeCoord([1, 2], rules), true);
  assert.strictEqual(BoardData.isSafeCoord([1, 2], Config.CLASSIC_RULES), false);
});

test("8. Stacking vs non-stacking rule prevents landing on own token when disabled", () => {
  const rules = Rules.sanitizeRules({ profile: "custom", allowStacking: false });
  const state = Movement.createGameState({ mode: "pvp2", rules });
  state.players[0].tokens = [0, 2, -1, -1];
  const check = Rules.evaluateTokenMove(state, 0, 0, 2);
  assert.strictEqual(check.legal, false);
  assert.strictEqual(check.reason, "blocked_by_own");
});

test("9. Exact Home entry rejects overshoot; non-exact allows reaching Home", () => {
  const stateExact = Movement.createGameState({ mode: "pvp2" });
  stateExact.players[0].tokens = [22, -1, -1, -1];
  assert.strictEqual(Rules.evaluateTokenMove(stateExact, 0, 0, 3).legal, false);
  assert.strictEqual(Rules.evaluateTokenMove(stateExact, 0, 0, 2).reachesHome, true);

  const rulesLoose = Rules.sanitizeRules({ profile: "custom", exactHomeEntry: false });
  const stateLoose = Movement.createGameState({ mode: "pvp2", rules: rulesLoose });
  stateLoose.players[0].tokens = [22, -1, -1, -1];
  const m = Rules.evaluateTokenMove(stateLoose, 0, 0, 3);
  assert.strictEqual(m.legal, true);
  assert.strictEqual(m.toProgress, 24);
  assert.strictEqual(m.reachesHome, true);
});

test("10. Optional requireCaptureForInner blocks inner ring until player captures once", () => {
  const rules = Rules.sanitizeRules({ profile: "custom", requireCaptureForInner: true });
  const state = Movement.createGameState({ mode: "pvp2", rules });
  state.players[0].tokens = [15, -1, -1, -1]; // Just before inner ring (index 16)
  const blocked = Rules.evaluateTokenMove(state, 0, 0, 1);
  assert.strictEqual(blocked.legal, false);
  assert.strictEqual(blocked.reason, "need_capture");

  state.players[0].hasCaptured = true;
  const allowed = Rules.evaluateTokenMove(state, 0, 0, 1);
  assert.strictEqual(allowed.legal, true);
  assert.strictEqual(allowed.toProgress, 16);
});

test("11. Capture mode 'single' vs 'all_on_square' behaves correctly", () => {
  // Single capture
  const rulesSingle = Rules.sanitizeRules({ profile: "custom", captureMode: "single" });
  const s1 = Movement.createGameState({ mode: "pvp2", rules: rulesSingle });
  s1.players[0].tokens[0] = 0; // [4,2]
  s1.players[1].tokens = [9, 9, -1, -1]; // 2 Yellow tokens stacked at [4,3]
  const r1 = Movement.applyThrow(s1, [1, 0, 0, 0]);
  const e1 = Movement.executeMove(r1.state, 0);
  assert.strictEqual(e1.captures.length, 1);
  assert.strictEqual(e1.state.players[1].tokens.filter((t) => t === -1).length, 3);
  assert.strictEqual(e1.state.players[1].tokens.filter((t) => t === 9).length, 1);

  // All on square
  const rulesAll = Rules.sanitizeRules({ profile: "custom", captureMode: "all_on_square" });
  const s2 = Movement.createGameState({ mode: "pvp2", rules: rulesAll });
  s2.players[0].tokens[0] = 0;
  s2.players[1].tokens = [9, 9, -1, -1];
  const r2 = Movement.applyThrow(s2, [1, 0, 0, 0]);
  const e2 = Movement.executeMove(r2.state, 0);
  assert.strictEqual(e2.captures.length, 2);
  assert.strictEqual(e2.state.players[1].tokens.filter((t) => t === -1).length, 4);
});

test("12. Winning condition triggers when all 4 tokens reach center Home (24)", () => {
  const state = Movement.createGameState({ mode: "pvp2" });
  state.players[0].tokens = [24, 24, 24, 23];
  const thr = Movement.applyThrow(state, [1, 0, 0, 0]); // roll 1
  const ex = Movement.executeMove(thr.state, 3);
  assert.strictEqual(ex.winnerSeatId, 0);
  assert.strictEqual(ex.state.phase, "GAME_OVER");
});

test("13. Extra throw earned on 4/8 with no legal move keeps turn (auto_extra_throw)", () => {
  const state = Movement.createGameState({ mode: "pvp2" });
  state.players[0].tokens = [24, 24, 24, 22]; // Needs exact 2; roll 4 has no legal move!
  const thr = Movement.applyThrow(state, [1, 1, 1, 1]);
  assert.strictEqual(thr.autoAction, "auto_extra_throw");
  assert.strictEqual(thr.state.currentTurnIndex, 0);
  assert.strictEqual(thr.state.extraThrowsRemaining, 1);
});

test("14. TurnManager prevents double inputs and tracks paused/generation states", () => {
  const tm = TurnManager.createTurnManager();
  const state = Movement.createGameState({ mode: "pvp2" });
  assert.strictEqual(tm.canThrow(state), true);
  tm.lock();
  assert.strictEqual(tm.canThrow(state), false);
  tm.unlock();
  tm.pause(state);
  assert.strictEqual(tm.canThrow(state), false);
  tm.resume();
  assert.strictEqual(tm.canThrow(state), true);
  const g1 = tm.getGeneration();
  const g2 = tm.bumpGeneration();
  assert.strictEqual(tm.isCurrentGeneration(g1), false);
  assert.strictEqual(tm.isCurrentGeneration(g2), true);
});

test("15. AI Easy/Medium/Hard always choose legal moves and Hard prioritizes winning & capture", () => {
  const state = Movement.createGameState({ mode: "pvc", aiDifficulty: "hard" });
  state.players[0].tokens = [24, 24, 24, 23]; // Red can win with 1!
  state.players[1].tokens = [10, 12, -1, -1];
  for (const diff of ["easy", "medium", "hard"]) {
    const move = AI.chooseMove(state, 0, 1, diff);
    assert.ok(move && move.legal);
  }
  const hardWin = AI.chooseMove(state, 0, 1, "hard");
  assert.strictEqual(hardWin.reachesHome, true);

  // Capture preference check (Hard)
  const capState = Movement.createGameState({ mode: "pvp2" });
  capState.players[0].tokens = [0, 10, -1, -1];
  capState.players[1].tokens = [9, -1, -1, -1]; // Yellow at [4,3] -> Red token 0 captures with roll 1
  const capChoice = AI.chooseMove(capState, 0, 1, "hard");
  assert.strictEqual(capChoice.tokenIndex, 0);
  assert.strictEqual(capChoice.captures.length, 1);
});

test("16. All multiplayer mode configurations initialize cleanly (2P, 3P, 4P, PvC, CvC)", () => {
  assert.strictEqual(Movement.createGameState({ mode: "pvc" }).playerCount, 2);
  assert.strictEqual(Movement.createGameState({ mode: "pvp2" }).playerCount, 2);
  assert.strictEqual(Movement.createGameState({ mode: "pvpvc3" }).playerCount, 3);
  assert.strictEqual(Movement.createGameState({ mode: "pvp4" }).playerCount, 4);
  const cvc = Movement.createGameState({ mode: "cvc" });
  assert.strictEqual(cvc.players.every((p) => p.type === "cpu"), true);
});

test("17. Localization contains complete English, Marathi, and Hindi packs", () => {
  for (const lang of ["en", "mr", "hi"]) {
    assert.ok(I18n.t(lang, "gameTitle").includes("Chowka Bara") || I18n.t(lang, "gameTitle").includes("चौका बारा"));
    assert.ok(I18n.t(lang, "throwBtn").length > 0);
    assert.ok(I18n.t(lang, "color_red").length > 0);
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
