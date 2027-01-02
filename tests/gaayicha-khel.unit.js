"use strict";
const assert = require("assert");
const Config = require("../gaayicha-khel/js/config.js");
const Logic = require("../gaayicha-khel/js/game-logic.js");
const AI = require("../gaayicha-khel/js/ai.js");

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

console.log("गायीचा खेळ (Gaayicha Khel) — Unit Tests (Elimination Sweep + Active Ring + Computer AI)");

test("1. Case 1 (2P): If Player 1's boxes all empty, Player 2 collects ALL remaining pieces & game ends", () => {
  const g = Logic.initializeGame(2);
  // P1 only has 1 piece in Box 5 (pos 4); drops into P2 Box 1 (pos 5).
  // P2 Box 2 (pos 6) is empty; P2 Box 3 (pos 7) has 1, Box 4 (pos 8) has 5, Box 5 (pos 9) has 4.
  // Actually set pos 5 = 0 (empty after last drop at pos 4? No, use P1 pos 4 = 1 -> drops in pos 5 (now 1)).
  // Wait: simpler! P1 pos 4 = 1 -> drops in pos 5 (was 2, becomes 3 -> collected to P2 in गाय नियम!),
  // pos 6 is empty -> stops! P1 now has ALL 5 boxes empty -> P1 eliminated!
  // P2 still has pos 8 (5) & pos 9 (4) -> P2 sweeps ALL 9 remaining pieces & game ends!
  g.board = [0, 0, 0, 0, 1, 2, 0, 0, 5, 4];
  g.totalStartingPieces = 12;
  g.activePlayer = 0;

  const res = Logic.executeTurn(g, 0, 4);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.eliminated[0], true, "P1 must be eliminated");
  assert.strictEqual(res.state.eliminated[1], false, "P2 must remain survivor");
  assert.strictEqual(res.state.isGameOver, true, "Game must end when only 1 player remains");
  assert.ok(res.events.sweep !== null);
  assert.strictEqual(res.events.sweep.survivorId, 1, "P2 sweeps remaining pieces");
  assert.strictEqual(res.state.board.every((c) => c === 0), true, "All boxes must be empty after sweep");
  assert.strictEqual(res.state.scores[1], 3 + 9, "P2 gets 3 (गाय नियम) + 9 (sweep)");
  assert.strictEqual(res.conservation.valid, true);
});

test("2. Case 1 (2P): If Player 2's boxes all empty, Player 1 collects ALL remaining pieces & game ends", () => {
  const g = Logic.initializeGame(2);
  g.board = [5, 4, 0, 0, 2, 0, 0, 0, 0, 1];
  g.totalStartingPieces = 12;
  g.activePlayer = 1;

  // P2 pos 9 (1) -> wraps & drops in pos 0 (5 -> 6). Next pos 1 has 4 (relay) -> Wait, use pos 0 = 2 (becomes 3, collected by P1!), pos 1 empty!
  g.board = [2, 0, 0, 6, 4, 0, 0, 0, 0, 1];
  g.totalStartingPieces = 13;

  const res = Logic.executeTurn(g, 1, 4);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.eliminated[1], true, "P2 must be eliminated");
  assert.strictEqual(res.state.isGameOver, true, "Game must end");
  assert.strictEqual(res.events.sweep.survivorId, 0, "P1 sweeps remaining pieces");
  assert.strictEqual(res.state.board.every((c) => c === 0), true);
  assert.strictEqual(res.state.scores[0], 3 + 10, "P1 gets 3 + swept 10");
  assert.strictEqual(res.conservation.valid, true);
});

test("3. Case 2 (3P): When Player 1 is eliminated, P2 & P3 continue and P1's boxes are SKIPPED in sowing", () => {
  const g = Logic.initializeGame(3);
  g.eliminated = [true, false, false];
  g.board = [
    0, 0, 0, 0, 0,   // P1 (eliminated - boxes retired!)
    5, 0, 0, 0, 0,   // P2
    0, 0, 0, 2, 1    // P3 (last box pos 14 has 1)
  ];
  g.totalStartingPieces = 8;
  g.activePlayer = 2;

  // Next active box after P3 Box 5 (pos 14) MUST skip ALL of P1 (0..4) and land in P2 Box 1 (pos 5)!
  assert.strictEqual(Logic.getNextBox(14, g), 5, "Must skip eliminated P1 boxes (0..4)");
  assert.deepStrictEqual(Logic.getNextBox({ playerId: 2, boxIndex: 4 }, g), {
    position: 5,
    playerId: 1,
    boxIndex: 0
  });

  // Sow 1 piece from P3 pos 14 -> lands in P2 pos 5 (NOT P1 pos 0!)
  const sowed = Logic.sowPieces(g, 2, 4);
  assert.strictEqual(sowed.drops[0].position, 5, "Seed must jump over eliminated P1 straight to P2 Box 1");
  assert.ok(sowed.drops.every((d) => d.playerId !== 0), "No seed may ever be dropped into eliminated P1's boxes");

  // Also test turn rotation skips P1
  const t = Logic.getNextPlayer(g);
  assert.strictEqual(t.nextPlayer, 1, "Turn after P3 must go straight to P2");
});

test("4. Case 2 (3P): All three 2-eliminated sweep outcomes (P3 wins sweep, P2 wins sweep, P1 wins sweep)", () => {
  // 4a: P1 & P2 empty -> P3 collects ALL remaining & game ends
  const a = Logic.initializeGame(3);
  a.board = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 4, 2, 0, 0];
  a.totalStartingPieces = 13;
  a.eliminated = [true, true, false];
  const swA = Logic.sweepRemainingToSurvivor(a);
  assert.strictEqual(swA.swept, true);
  assert.strictEqual(swA.survivorId, 2);
  assert.strictEqual(swA.collectedCount, 13);
  assert.strictEqual(swA.state.scores[2], 13);
  assert.strictEqual(swA.state.isGameOver, true);
  assert.strictEqual(Logic.validatePieceConservation(swA.state).valid, true);

  // 4b: P1 & P3 empty -> P2 collects ALL remaining & game ends
  const b = Logic.initializeGame(3);
  b.board = [0, 0, 0, 0, 0, 8, 5, 0, 0, 0, 0, 0, 0, 0, 0];
  b.totalStartingPieces = 13;
  b.eliminated = [true, false, true];
  const swB = Logic.sweepRemainingToSurvivor(b);
  assert.strictEqual(swB.swept, true);
  assert.strictEqual(swB.survivorId, 1);
  assert.strictEqual(swB.collectedCount, 13);
  assert.strictEqual(swB.state.scores[1], 13);
  assert.strictEqual(swB.state.isGameOver, true);

  // 4c: P2 & P3 empty -> P1 collects ALL remaining & game ends
  const c = Logic.initializeGame(3);
  c.board = [6, 1, 2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  c.totalStartingPieces = 13;
  c.eliminated = [false, true, true];
  const swC = Logic.sweepRemainingToSurvivor(c);
  assert.strictEqual(swC.swept, true);
  assert.strictEqual(swC.survivorId, 0);
  assert.strictEqual(swC.collectedCount, 13);
  assert.strictEqual(swC.state.scores[0], 13);
  assert.strictEqual(swC.state.isGameOver, true);
});

test("5. Relay sowing + empty-box collection still follow active ring accurately", () => {
  // 2 players: P1 pos 0 has 2 -> drops pos 1, 2. pos 3 has 2 -> relay drops pos 4, 5.
  // pos 6 has 1 -> relay drops pos 7. pos 8 empty -> stops! pos 9 has 6 -> P1 collects 6!
  const g = Logic.initializeGame(2);
  g.board = [2, 0, 0, 2, 0, 0, 1, 0, 0, 6];
  g.totalStartingPieces = 11;

  const res = Logic.executeTurn(g, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.laps.length, 3);
  assert.strictEqual(res.events.emptyBoxCheck.captured, true);
  assert.strictEqual(res.events.emptyBoxCheck.collectedCount, 6);
  assert.strictEqual(res.state.scores[0], 6);
  assert.strictEqual(res.conservation.valid, true);
});

test("6. Computer AI plays solo vs 1 or multiple Computer opponents cleanly across 2..6 players", () => {
  let seed = 999;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let p = 2; p <= 6; p++) {
    const types = ["human"].concat(new Array(p - 1).fill("computer"));
    const names = ["You"].concat(Array.from({ length: p - 1 }, (_, i) => "Computer " + (i + 1)));
    let g = Logic.initializeGame(p, { playerTypes: types, playerNames: names });
    assert.strictEqual(Logic.isComputerPlayer(g, 0), false);
    assert.strictEqual(Logic.isComputerPlayer(g, 1), true);

    let guard = 0;
    while (!g.isGameOver && guard < 1000) {
      const box = AI.chooseMove(g, g.activePlayer, g.activePlayer % 2 === 0 ? "easy" : "smart", rng);
      assert.ok(Number.isInteger(box) && box >= 0 && box < 5, "AI must pick valid box");
      const res = Logic.executeTurn(g, g.activePlayer, box);
      assert.strictEqual(res.ok, true, "AI move must always be legal");
      assert.strictEqual(res.conservation.valid, true, `Conservation broken for ${p}P`);
      g = res.state;
      guard++;
    }
    assert.strictEqual(Logic.validatePieceConservation(g).valid, true);
    if (g.isGameOver) {
      assert.strictEqual(Logic.getTotalBoardPieces(g), 0, "At game over every piece must be collected");
    }
  }
});

test("7. Save/Resume sanitization preserves playerTypes (human/computer) & sweepResult", () => {
  const g = Logic.initializeGame(4, {
    playerTypes: ["human", "computer", "computer", "computer"],
    playerNames: ["Ajay", "CPU 1", "CPU 2", "CPU 3"]
  });
  const after = Logic.executeTurn(g, 0, 0).state;
  const restored = Logic.sanitizeSavedState(JSON.parse(JSON.stringify(after)));
  assert.ok(restored !== null);
  assert.deepStrictEqual(restored.playerTypes, ["human", "computer", "computer", "computer"]);
  assert.strictEqual(Logic.validatePieceConservation(restored).valid, true);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
