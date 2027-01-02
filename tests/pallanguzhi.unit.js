"use strict";
const assert = require("assert");
const Config = require("../pallanguzhi/js/config.js");
const Logic = require("../pallanguzhi/js/game-logic.js");
const AI = require("../pallanguzhi/js/ai.js");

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

console.log("Pallanguzhi (पल्लांगुळी) — Deterministic Engine Unit Tests");

test("1. Correct initial 14-pit traditional setup (6 seeds per pit, 84 total)", () => {
  const g = Logic.initializeGame();
  assert.strictEqual(g.pitsPerPlayer, 7);
  assert.strictEqual(g.seedsPerPit, 6);
  assert.strictEqual(g.totalPits, 14);
  assert.strictEqual(g.totalStartingSeeds, 84);
  assert.strictEqual(g.board.length, 14);
  assert.strictEqual(g.board.every((c) => c === 6), true);
  assert.strictEqual(g.blocked.every((b) => b === false), true);
  assert.deepStrictEqual(g.scores, [0, 0]);
  assert.strictEqual(g.activePlayer, 0);
  const check = Logic.validateSeedConservation(g);
  assert.strictEqual(check.valid, true);
  assert.strictEqual(check.actual, 84);
});

test("2. Custom board initialization respects pits and seeds configuration", () => {
  const b = Logic.initializeBoard(5, 4);
  assert.strictEqual(b.length, 10);
  assert.strictEqual(b.every((c) => c === 4), true);

  const g = Logic.initializeGame({ variant: "custom", pitsPerPlayer: 5, seedsPerPit: 4 });
  assert.strictEqual(g.totalPits, 10);
  assert.strictEqual(g.totalStartingSeeds, 40);
  assert.strictEqual(Logic.validateSeedConservation(g).valid, true);
});

test("3. Valid pit selection and empty / opponent / wrong-turn prevention", () => {
  const g = Logic.initializeGame();
  assert.strictEqual(Logic.selectPit(g, 0, 0).ok, true);
  assert.strictEqual(Logic.selectPit(g, 0, 6).ok, true);
  assert.strictEqual(Logic.selectPit(g, 0, 7).ok, false, "Cannot select opponent pit");
  assert.strictEqual(Logic.selectPit(g, 1, 7).ok, false, "Wrong turn rejected");
  assert.strictEqual(Logic.selectPit(g, 0, -1).ok, false, "Out-of-range pit rejected");
  assert.strictEqual(Logic.selectPit(g, 0, 14).ok, false, "Out-of-range pit rejected");

  g.board[2] = 0;
  const emptyRes = Logic.selectPit(g, 0, 2);
  assert.strictEqual(emptyRes.ok, false);
  assert.strictEqual(emptyRes.reason, "empty_pit");
});

test("4. Circular counter-clockwise sowing wraps from pit 13 to pit 0", () => {
  const g = Logic.initializeGame();
  assert.strictEqual(Logic.getNextPit(g, 0), 1);
  assert.strictEqual(Logic.getNextPit(g, 6), 7);
  assert.strictEqual(Logic.getNextPit(g, 13), 0);

  // Skip blocked pits properly
  g.blocked[0] = true;
  g.blocked[1] = true;
  assert.strictEqual(Logic.getNextPit(g, 13), 2);
});

test("5. pickUpSeeds empties selected pit and returns exact count", () => {
  const g = Logic.initializeGame();
  const picked = Logic.pickUpSeeds(g, 3);
  assert.strictEqual(picked.seeds, 6);
  assert.strictEqual(g.board[3], 0);
});

test("6. Single-lap sowing stops before empty pit and triggers gap capture", () => {
  const g = Logic.initializeGame({ pasuEnabled: false });
  // P0 pit 0 has 2 -> drops in 1 and 2. Next pit (3) is empty -> capture pit (4) has 5!
  g.board = [2, 0, 0, 0, 5, 1, 0, 1, 0, 0, 0, 0, 0, 0];
  g.totalStartingSeeds = 9;

  const res = Logic.executeTurn(g, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.relay.relayCount, 0);
  assert.strictEqual(res.events.capture.captured, true);
  assert.strictEqual(res.events.capture.emptyPit, 3);
  assert.strictEqual(res.events.capture.capturePit, 4);
  assert.strictEqual(res.events.capture.seeds, 5);
  assert.strictEqual(res.state.scores[0], 5);
  assert.strictEqual(res.state.board[4], 0);
  assert.strictEqual(res.state.activePlayer, 1, "Turn switches after capture");
  assert.strictEqual(res.conservation.valid, true);
});

test("7. Empty-next-pit followed by another empty pit results in NO capture", () => {
  const g = Logic.initializeGame({ pasuEnabled: false });
  // P0 pit 0 has 2 -> drops in 1, 2. Pit 3 is empty, pit 4 is ALSO empty -> no capture!
  g.board = [2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, 0, 0, 0];
  g.totalStartingSeeds = 10;

  const res = Logic.executeTurn(g, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.capture.captured, false);
  assert.strictEqual(res.events.capture.emptyPit, 3);
  assert.strictEqual(res.events.capture.capturePit, 4);
  assert.strictEqual(res.state.scores[0], 0);
  assert.strictEqual(res.state.board[5], 5, "Pit after two empties is NOT captured");
  assert.strictEqual(res.conservation.valid, true);
});

test("8. Multi-cycle relay sowing (inspect next pit -> scoop -> continue)", () => {
  const g = Logic.initializeGame({ pasuEnabled: false });
  // Pit 0 (1) -> drops in 1 (now 1). Next pit 2 has 2 -> relay 1!
  //   drops in 3 (now 1), 4 (now 1). Next pit 5 has 2 -> relay 2!
  //   drops in 6 (now 1), 7 (now 1). Next pit 8 is empty (0) -> stops!
  //   capture pit 9 has 7 -> captured!
  g.board = [1, 0, 2, 0, 0, 2, 0, 0, 0, 7, 1, 0, 0, 0];
  g.totalStartingSeeds = 13;

  const res = Logic.executeTurn(g, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.relay.relayCount, 2, "Must execute exactly 2 relay cycles");
  assert.deepStrictEqual(res.events.relay.visitedRelayPits, [2, 5]);
  assert.strictEqual(res.events.capture.captured, true);
  assert.strictEqual(res.events.capture.emptyPit, 8);
  assert.strictEqual(res.events.capture.capturePit, 9);
  assert.strictEqual(res.events.capture.seeds, 7);
  assert.strictEqual(res.state.scores[0], 7);
  assert.strictEqual(res.conservation.valid, true);
});

test("9. Traditional first move from pit 0 on 14×6 board triggers relays & conserves 84 seeds", () => {
  const g = Logic.initializeGame({ pasuEnabled: false });
  const res = Logic.executeTurn(g, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.ok(res.events.relay.relayCount >= 1, "Initial all-6 board relays naturally");
  assert.strictEqual(res.conservation.valid, true);
  assert.strictEqual(res.conservation.actual, 84);
  assert.strictEqual(res.state.activePlayer, 1);
  assert.strictEqual(res.state.turnNumber, 2);
});

test("10. Pasu (பசு) rule ENABLED (row_owner default): harvests 4 seeds to pit owner", () => {
  const g = Logic.initializeGame({ pasuEnabled: true, pasuOwner: "row_owner" });
  // P0 pit 6 has 2 -> drops in P1 pit 7 (was 3 -> becomes 4 -> Pasu awarded to P1!) and pit 8 (was 0 -> 1).
  g.board = [1, 0, 0, 0, 0, 0, 2, 3, 0, 0, 2, 0, 0, 0];
  g.totalStartingSeeds = 8;

  const res = Logic.executeTurn(g, 0, 6);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.pasu.length, 1);
  assert.strictEqual(res.events.pasu[0].pitIndex, 7);
  assert.strictEqual(res.events.pasu[0].seeds, 4);
  assert.strictEqual(res.events.pasu[0].awardedTo, 1, "Row owner P1 gets Pasu in Tamil Nadu default");
  assert.strictEqual(res.state.scores[1], 4);
  assert.strictEqual(res.state.board[7], 0);
  // Stop check: last drop was pit 8, pit 9 is empty, pit 10 has 2 -> P0 captures 2!
  assert.strictEqual(res.events.capture.captured, true);
  assert.strictEqual(res.events.capture.seeds, 2);
  assert.strictEqual(res.state.scores[0], 2);
  assert.strictEqual(res.conservation.valid, true);
});

test("11. Pasu rule ENABLED (active_player option): harvests 4 seeds to active player", () => {
  const g = Logic.initializeGame({ pasuEnabled: true, pasuOwner: "active_player" });
  g.board = [1, 0, 0, 0, 0, 0, 2, 3, 0, 0, 2, 0, 0, 0];
  g.totalStartingSeeds = 8;

  const res = Logic.executeTurn(g, 0, 6);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.pasu.length, 1);
  assert.strictEqual(res.events.pasu[0].awardedTo, 0, "Active player P0 gets Pasu when configured");
  assert.strictEqual(res.state.scores[0], 4 + 2);
  assert.strictEqual(res.state.scores[1], 0);
  assert.strictEqual(res.conservation.valid, true);
});

test("12. Pasu rule DISABLED: pit reaching 4 seeds stays on the board", () => {
  const g = Logic.initializeGame({ pasuEnabled: false });
  g.board = [1, 0, 0, 0, 0, 0, 2, 3, 0, 0, 2, 0, 0, 0];
  g.totalStartingSeeds = 8;

  const res = Logic.executeTurn(g, 0, 6);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.events.pasu.length, 0);
  assert.strictEqual(res.state.board[7], 4, "Seeds must stay at 4 when Pasu is disabled");
  assert.strictEqual(res.state.scores[1], 0);
  assert.strictEqual(res.conservation.valid, true);
});

test("13. Round end sweep & multi-round burnt-pit refill progression", () => {
  const g = Logic.initializeGame({
    variant: "custom",
    pitsPerPlayer: 4,
    seedsPerPit: 3,
    pasuEnabled: false,
    roundVariant: "multi_round"
  });
  // Total = 24 seeds. Give P0 12 in score, P1 1 in pit 4, 1 in pit 3, rest in P0 row.
  // P0 plays pit 3 (1 seed) -> drops in pit 4 (was 0 -> 1). Next pit 5 empty. Wait: let P1 have NO seeds after turn!
  g.board = [0, 0, 1, 2, 0, 0, 0, 0];
  g.scores = [16, 5]; // 16 + 5 + 3 = 24
  g.totalStartingSeeds = 24;
  g.activePlayer = 0;

  // P0 plays pit 2 (1) -> drops in pit 3 (now 3). Next pit 4 empty, pit 5 empty. Turn switches to P1 who has 0 seeds!
  // Round ends: P0 sweeps remaining 3 seeds (scores: P0 = 19, P1 = 5).
  // Refill (3 seeds/pit): P0 can fill 4 pits (12 used, 7 left in store); P1 can fill 1 pit (3 used, 2 left in store, 3 pits burnt!).
  const res = Logic.executeTurn(g, 0, 2);
  assert.strictEqual(res.ok, true);
  assert.ok(res.events.round !== null);
  assert.strictEqual(res.events.round.nextRoundStarted, true);
  assert.deepStrictEqual(res.events.round.swept, [3, 0]);
  assert.deepStrictEqual(res.events.round.postSweepScores, [19, 5]);
  assert.deepStrictEqual(res.events.round.filledCounts, [4, 1]);
  assert.deepStrictEqual(res.events.round.blockedCounts, [0, 3]);
  assert.strictEqual(res.state.roundNumber, 2);
  assert.strictEqual(res.state.scores[0], 7);
  assert.strictEqual(res.state.scores[1], 2);
  assert.strictEqual(res.conservation.valid, true);
  assert.strictEqual(res.conservation.actual, 24);
});

test("14. Game over when a player cannot fill even 1 pit in multi_round mode", () => {
  const g = Logic.initializeGame({
    variant: "custom",
    pitsPerPlayer: 4,
    seedsPerPit: 4,
    pasuEnabled: false,
    roundVariant: "multi_round"
  });
  // Total = 32 seeds. P1 has only 2 seeds (cannot fill even 1 pit of 4!).
  g.board = [0, 0, 1, 2, 0, 0, 0, 0];
  g.scores = [27, 2]; // 27 + 2 + 3 = 32
  g.totalStartingSeeds = 32;
  g.activePlayer = 0;

  const res = Logic.executeTurn(g, 0, 2);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.isGameOver, true);
  assert.strictEqual(res.state.winner, 0);
  assert.strictEqual(res.state.isTie, false);
  assert.deepStrictEqual(res.state.scores, [30, 2]);
  assert.strictEqual(res.conservation.valid, true);
});

test("15. Single-round mode ends immediately with tie detection", () => {
  const g = Logic.initializeGame({
    variant: "custom",
    pitsPerPlayer: 4,
    seedsPerPit: 3,
    pasuEnabled: false,
    roundVariant: "single_round"
  });
  g.board = [0, 0, 1, 1, 0, 0, 0, 0];
  g.scores = [10, 12]; // After P0 sweeps 2 -> 12 vs 12 tie!
  g.totalStartingSeeds = 24;
  g.activePlayer = 0;

  const res = Logic.executeTurn(g, 0, 2);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.isGameOver, true);
  assert.strictEqual(res.state.isTie, true);
  assert.strictEqual(res.state.winner, null);
  assert.deepStrictEqual(res.state.scores, [12, 12]);
  assert.strictEqual(res.conservation.valid, true);
});

test("16. Full simulated games (Pasu ON & OFF, AI vs AI) strictly conserve 84 seeds every turn", () => {
  for (const pasuEnabled of [true, false]) {
    let g = Logic.initializeGame({ pasuEnabled, roundVariant: "multi_round" });
    let safety = 0;
    while (!g.isGameOver && safety < 400) {
      const move = AI.chooseMove(g, g.activePlayer, safety % 2 === 0 ? "normal" : "easy");
      assert.ok(move !== null, "Active player must have a valid move before game over");
      const res = Logic.executeTurn(g, g.activePlayer, move);
      assert.strictEqual(res.ok, true);
      assert.strictEqual(
        res.conservation.valid,
        true,
        `Seed conservation violated (pasu=${pasuEnabled}, turn=${safety}): ${JSON.stringify(res.conservation)}`
      );
      g = res.state;
      safety++;
    }
    assert.strictEqual(g.totalStartingSeeds, 84);
    assert.strictEqual(Logic.validateSeedConservation(g).valid, true);
  }
});

test("17. Practice previewMove does not mutate input state", () => {
  const g = Logic.initializeGame();
  const snapshot = JSON.stringify(g);
  const prev = Logic.previewMove(g, 0, 0);
  assert.ok(prev !== null);
  assert.strictEqual(prev.seedsPicked, 6);
  assert.strictEqual(JSON.stringify(g), snapshot, "previewMove must be strictly pure");
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
