"use strict";
const assert = require("assert");
const Deck = require("../pyramid-solitaire/js/deck-manager.js");
const Validator = require("../pyramid-solitaire/js/move-validator.js");
const Scoring = require("../pyramid-solitaire/js/scoring-engine.js");
const Undo = require("../pyramid-solitaire/js/undo-manager.js");
const Hints = require("../pyramid-solitaire/js/hint-engine.js");
const EngineFactory = require("../pyramid-solitaire/js/pyramid-engine.js");
const Levels = require("../pyramid-solitaire/js/level-manager.js");
const Storage = require("../pyramid-solitaire/js/game-storage.js");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  PASS:", name);
  } catch (err) {
    console.error("  FAIL:", name);
    console.error("   ", err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

function makeDeckFromLayout(pyramidCards, stockCards) {
  const used = new Set();
  const ordered = [];
  for (const c of pyramidCards) {
    ordered.push(c);
    used.add(c.id);
  }
  for (const c of (stockCards || [])) {
    ordered.push(c);
    used.add(c.id);
  }
  for (const s of Deck.SUITS) {
    for (let r = 1; r <= 13; r++) {
      const c = Deck.createCard(s, r, false);
      if (!used.has(c.id)) {
        ordered.push(c);
        used.add(c.id);
      }
    }
  }
  assert.strictEqual(ordered.length, 52, "Helper deck must have 52 cards");
  return ordered;
}

const C = (suit, rank) => Deck.createCard(suit, rank, true);

console.log("Pyramid Solitaire — Unit Test Suite");

test("1-2. Standard 52-card deck with zero duplicates and valid values", () => {
  const deck = Deck.createDeck();
  const check = Deck.verifyDeck(deck);
  assert.strictEqual(check.ok, true);
  assert.strictEqual(check.count, 52);
  assert.strictEqual(check.unique, 52);
  assert.strictEqual(check.validValues, true);
  assert.strictEqual(Deck.getCardValue(C("hearts", 1)), 1);
  assert.strictEqual(Deck.getCardValue(C("spades", 11)), 11);
  assert.strictEqual(Deck.getCardValue(C("diamonds", 12)), 12);
  assert.strictEqual(Deck.getCardValue(C("clubs", 13)), 13);
});

test("3-4. Pyramid deals 28 cards in 7 rows and 24 cards in stock", () => {
  const dealt = Deck.dealPyramid(Deck.shuffleDeck(Deck.createDeck(), Deck.createSeededRng(42)));
  assert.strictEqual(dealt.pyramid.length, 7);
  let count = 0;
  for (let r = 0; r < 7; r++) {
    assert.strictEqual(dealt.pyramid[r].length, r + 1);
    count += dealt.pyramid[r].length;
  }
  assert.strictEqual(count, 28);
  assert.strictEqual(dealt.stock.length, 24);
  assert.strictEqual(dealt.waste.length, 0);
  assert.ok(dealt.stock.every((c) => c.faceUp === false));
  assert.ok(dealt.pyramid[6].every((slot) => slot.card.faceUp === true));
});

test("5-8. Accessibility, King removal, and pair sum (=13) validation", () => {
  const engine = EngineFactory.createEngine();
  // Place known cards on bottom row: (6,0)=K, (6,1)=6, (6,2)=7, (6,3)=A, (6,4)=Q, (6,5)=2, (6,6)=J
  // Place (5,0)=5 (blocked by 6,0 and 6,1 initially)
  const deck = Deck.createDeck();
  const pick = (suit, rank) => Deck.createCard(suit, rank, true);
  const placed = new Array(28).fill(null);
  placed[15] = pick("hearts", 5);   // row 5, col 0
  placed[21] = pick("spades", 13);  // row 6, col 0 (K)
  placed[22] = pick("clubs", 6);    // row 6, col 1 (6)
  placed[23] = pick("diamonds", 7); // row 6, col 2 (7)
  placed[24] = pick("hearts", 1);   // row 6, col 3 (A)
  placed[25] = pick("spades", 12);  // row 6, col 4 (Q)
  placed[26] = pick("clubs", 2);    // row 6, col 5 (2)
  placed[27] = pick("hearts", 8);   // row 6, col 6 (8)
  const used = new Set(placed.filter(Boolean).map((c) => c.id));
  const rest = deck.filter((c) => !used.has(c.id));
  let ri = 0;
  for (let i = 0; i < 28; i++) if (!placed[i]) placed[i] = rest[ri++];
  const fullDeck = placed.concat(rest.slice(ri));

  engine.startNewGame({ mode: "level", levelId: 1, deck: fullDeck, rules: { maxRecycles: 2, allowWastePair: false } });
  const st = engine.getState();
  assert.strictEqual(engine.verifyIntegrity().ok, true);

  // Bottom row open, row 5 col 0 blocked
  assert.strictEqual(Validator.isPyramidCardAccessible(st, 6, 0), true);
  assert.strictEqual(Validator.isPyramidCardAccessible(st, 5, 0), false);

  // Selecting blocked card fails
  const blockedRes = engine.selectCard({ source: "pyramid", row: 5, col: 0 });
  assert.strictEqual(blockedRes.ok, false);
  assert.strictEqual(blockedRes.reason, "blocked");

  // Invalid pair: 6 + A = 7 != 13
  const badPair = engine.removePair({ source: "pyramid", row: 6, col: 1 }, { source: "pyramid", row: 6, col: 3 });
  assert.strictEqual(badPair.ok, false);
  assert.strictEqual(badPair.reason, "sum-not-13");
  assert.strictEqual(badPair.sum, 7);

  // Remove King at (6,0)
  const kingRes = engine.removeKing({ source: "pyramid", row: 6, col: 0 });
  assert.strictEqual(kingRes.ok, true);
  assert.strictEqual(kingRes.points, 100);
  // Row 5 col 0 is STILL blocked because (6,1) is still present!
  assert.strictEqual(Validator.isPyramidCardAccessible(engine.getState(), 5, 0), false);

  // Pair 6 + 7 = 13 removes both and UNBLOCKS (5,0)!
  const pairRes = engine.removePair({ source: "pyramid", row: 6, col: 1 }, { source: "pyramid", row: 6, col: 2 });
  assert.strictEqual(pairRes.ok, true);
  assert.strictEqual(pairRes.points, 100);
  assert.strictEqual(Validator.isPyramidCardAccessible(engine.getState(), 5, 0), true);
  assert.strictEqual(engine.getState().score, 200);
  assert.strictEqual(engine.verifyIntegrity().ok, true);
});

test("9-11. Stock draw, top-waste enforcement, waste-pair option, and recycling", () => {
  const engine = EngineFactory.createEngine();
  const baseDeck = Deck.createDeck();
  // Put a known 6H and 7C as the LAST two cards of stock (drawn first because pop())
  const filtered = baseDeck.filter((c) => c.id !== "H6" && c.id !== "C7");
  const fullDeck = filtered.concat([C("clubs", 7), C("hearts", 6)]); // stock.pop() => H6, then C7
  engine.startNewGame({ mode: "endless", deck: fullDeck, rules: { maxRecycles: 1, allowWastePair: false } });

  // Draw 1st card (H6) and 2nd card (C7)
  const d1 = engine.drawFromStock();
  assert.strictEqual(d1.ok, true);
  assert.strictEqual(d1.card.id, "H6");
  const d2 = engine.drawFromStock();
  assert.strictEqual(d2.card.id, "C7");
  assert.strictEqual(engine.getState().stock.length, 22);
  assert.strictEqual(engine.getState().waste.length, 2);

  // With allowWastePair = false, pairing H6 + C7 from waste MUST fail
  const disallow = engine.removePair({ source: "waste", wasteIndex: 0 }, { source: "waste", wasteIndex: 1 });
  assert.strictEqual(disallow.ok, false);
  assert.ok(disallow.reason === "waste-not-top" || disallow.reason === "waste-pair-disallowed");

  // Enable allowWastePair => pairing top two waste cards succeeds!
  engine.setRules({ allowWastePair: true });
  const allow = engine.removePair({ source: "waste", wasteIndex: 0 }, { source: "waste", wasteIndex: 1 });
  assert.strictEqual(allow.ok, true);
  assert.strictEqual(engine.getState().waste.length, 0);
  assert.strictEqual(engine.verifyIntegrity().ok, true);

  // Draw all remaining 22 stock cards
  for (let i = 0; i < 22; i++) assert.strictEqual(engine.drawFromStock().action, "draw");
  assert.strictEqual(engine.getState().stock.length, 0);
  assert.strictEqual(engine.getState().waste.length, 22);

  const firstWasteBeforeRecycle = engine.getState().waste[0].id;
  // Recycle once (allowed: maxRecycles = 1)
  const rec = engine.drawFromStock();
  assert.strictEqual(rec.ok, true);
  assert.strictEqual(rec.action, "recycle");
  assert.strictEqual(engine.getState().recyclesUsed, 1);
  assert.strictEqual(engine.getState().stock.length, 22);
  // Original draw order preserved: firstWasteBeforeRecycle is back at top of stock (end of array)
  assert.strictEqual(engine.getState().stock[engine.getState().stock.length - 1].id, firstWasteBeforeRecycle);

  // Draw all 22 again; recycling a 2nd time MUST fail
  for (let i = 0; i < 22; i++) engine.drawFromStock();
  const exhausted = engine.drawFromStock();
  assert.strictEqual(exhausted.ok, false);
  assert.strictEqual(exhausted.action, "stock-exhausted");
});

test("12-13. Smart hints and multi-step undo preserve integrity", () => {
  const engine = EngineFactory.createEngine();
  engine.startNewGame({ mode: "relaxed", seed: 1003 });
  const initialScore = engine.getState().score;

  const h1 = engine.getHint(true);
  assert.strictEqual(h1.ok, true);
  assert.ok(["king", "pair", "draw", "recycle"].includes(h1.type));
  // Relaxed mode has ZERO hint penalty
  assert.strictEqual(engine.getState().score, initialScore);

  // Perform 5 operations (hint-guided moves or draws) then undo ALL 5
  let ops = 0;
  for (let i = 0; i < 5; i++) {
    const h = engine.getHint(false);
    if (h.type === "king") {
      assert.strictEqual(engine.removeKing(h.refs[0]).ok, true);
      ops++;
    } else if (h.type === "pair") {
      assert.strictEqual(engine.removePair(h.refs[0], h.refs[1]).ok, true);
      ops++;
    } else {
      assert.strictEqual(engine.drawFromStock().ok, true);
      ops++;
    }
    assert.strictEqual(engine.verifyIntegrity().ok, true);
  }
  assert.strictEqual(ops, 5);
  assert.strictEqual(engine.getUndoCount(), 5);

  for (let i = 0; i < 5; i++) {
    assert.strictEqual(engine.undo().ok, true);
    assert.strictEqual(engine.verifyIntegrity().ok, true);
  }
  assert.strictEqual(engine.getState().score, 0);
  assert.strictEqual(engine.getState().moves, 0);
  assert.strictEqual(engine.getState().pyramidRemovedCount, 0);
  assert.strictEqual(engine.getState().stock.length, 24);
  assert.strictEqual(engine.getState().waste.length, 0);
});

test("14-16. Scoring bonuses, victory detection, and stuck-game detection", () => {
  // Star rating & bonuses
  const bonus = Scoring.calculateVictoryBonus({ mode: "level", hintsUsed: 0, undosUsed: 0, elapsedSec: 60, targetTimeSec: 180 });
  assert.strictEqual(bonus.clearBonus, 500);
  assert.strictEqual(bonus.noHintBonus, 200);
  assert.strictEqual(bonus.noUndoBonus, 100);
  assert.ok(bonus.timeBonus > 0);
  assert.strictEqual(Scoring.calculateStars({ elapsedSec: 60, targetTimeSec: 180, hintsUsed: 0, undosUsed: 0 }), 3);
  assert.strictEqual(Scoring.calculateStars({ elapsedSec: 210, targetTimeSec: 180, hintsUsed: 2, undosUsed: 1 }), 2);
  assert.strictEqual(Scoring.calculateStars({ elapsedSec: 400, targetTimeSec: 180, hintsUsed: 6, undosUsed: 5 }), 1);

  // Victory detection: remove last remaining pyramid card (King)
  const engine = EngineFactory.createEngine();
  engine.startNewGame({ mode: "level", levelId: 1, seed: 1003 });
  const st = engine.cloneState();
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c <= r; c++) {
      if (!(r === 0 && c === 0)) st.pyramid[r][c].removed = true;
    }
  }
  st.pyramid[0][0].card = C("hearts", 13);
  st.pyramidRemovedCount = 27;
  // Ensure H13 isn't duplicated in stock
  st.stock = st.stock.filter((c) => c.id !== "H13");
  engine.loadState(st);
  const winRes = engine.removeKing({ source: "pyramid", row: 0, col: 0 });
  assert.strictEqual(winRes.ok, true);
  assert.strictEqual(winRes.won, true);
  assert.strictEqual(engine.getState().status, "won");
  assert.ok(engine.getState().score >= 900); // 100 + 500 + 200 + 100

  // Stuck detection: NOT stuck when stock has cards, even with 0 immediate moves
  const stuckEngine = EngineFactory.createEngine();
  const s2 = engine.cloneState();
  s2.status = "playing";
  s2.mode = "level";
  s2.rules = { maxRecycles: 0, allowWastePair: false };
  s2.recyclesUsed = 0;
  // Only leave two 2s on pyramid (sum = 4 != 13)
  s2.pyramid[6][0].removed = false; s2.pyramid[6][0].card = C("hearts", 2);
  s2.pyramid[6][1].removed = false; s2.pyramid[6][1].card = C("clubs", 2);
  s2.pyramidRemovedCount = 26;
  s2.stock = [C("diamonds", 4)];
  s2.waste = [];
  stuckEngine.loadState(s2);
  assert.strictEqual(stuckEngine.analyzeMoves().isStuck, false, "Should NOT be stuck while stock remains");

  // Draw the 4 (2+4=6 != 13), stock is empty & maxRecycles=0 => NOW genuinely stuck!
  stuckEngine.drawFromStock();
  assert.strictEqual(stuckEngine.analyzeMoves().isStuck, true);
  assert.strictEqual(stuckEngine.getState().status, "stuck");

  // In Relaxed Mode, status MUST stay "playing" (no failure screen)
  const relEngine = EngineFactory.createEngine();
  const s3 = Object.assign({}, s2, { mode: "relaxed", stock: [], waste: [C("diamonds", 4)], rules: { maxRecycles: Infinity, allowWastePair: true } });
  relEngine.loadState(s3);
  assert.strictEqual(relEngine.getState().status, "playing");
});

test("17-18. All 50 levels exist, unique seeds, sequential unlock & storage round-trip", () => {
  const levels = Levels.getAllLevels();
  assert.strictEqual(levels.length, 50);
  const seedSet = new Set(levels.map((l) => l.seed));
  assert.strictEqual(seedSet.size, 50, "Every level must have a unique seed");
  assert.strictEqual(Levels.getLevel(1).tier, "beginner");
  assert.strictEqual(Levels.getLevel(15).tier, "easy");
  assert.strictEqual(Levels.getLevel(25).tier, "medium");
  assert.strictEqual(Levels.getLevel(35).tier, "hard");
  assert.strictEqual(Levels.getLevel(50).tier, "expert");
  assert.strictEqual(Levels.isLevelUnlocked(1, 1), true);
  assert.strictEqual(Levels.isLevelUnlocked(2, 1), false);
  assert.strictEqual(Levels.isLevelUnlocked(2, 2), true);

  // Storage fallback works cleanly in Node too
  Storage.resetProgress();
  Storage.resetStats();
  const prog = Storage.recordLevelCompletion(1, { stars: 3, score: 1500, elapsedSec: 80, moves: 25 });
  assert.strictEqual(prog.unlockedLevel, 2);
  assert.strictEqual(prog.completedLevels["1"].stars, 3);
  const st = Storage.recordGameResult({ mode: "endless", won: true, score: 1800, elapsedSec: 95, cardsRemoved: 32, hintsUsed: 1, undosUsed: 2 });
  assert.strictEqual(st.endlessBestScore, 1800);
  assert.strictEqual(st.gamesWon, 1);
  assert.strictEqual(st.cardsRemoved, 32);
});

console.log("\nTotal passed:", passed);
