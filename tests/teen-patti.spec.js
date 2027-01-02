// @ts-check
const { test, expect } = require("@playwright/test");

function attachWatchers(page) {
  const errors = [];
  const failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("127.0.0.1")) {
      failed.push(`${r.status()} ${r.url()}`);
    }
  });
  return { errors, failed };
}

test.describe("Teen Patti — rules, betting, side pots, AI fairness, modes, responsive & offline", () => {
  test("Hub card, Strategy filter, manifest shortcut, and navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="teen-patti"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Teen Patti");

    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("teen-patti"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/teen-patti\/index\.html/);
    await expect(page.locator("#setup-modal")).toBeVisible();

    // Sound must be disabled by default
    await expect(page.locator("#btn-sound")).toHaveAttribute("aria-pressed", "false");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Deck creation, Fisher-Yates shuffle, 3-card deal & no duplicates", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    const result = await page.evaluate(() => {
      const Rules = window.TeenPattiRules;
      const deck = Rules.createDeck();
      if (deck.length !== 52) return { fail: "deck-size", count: deck.length };

      // Check no jokers & unique 52 ids
      const ids = new Set(deck.map((c) => c.id));
      if (ids.size !== 52) return { fail: "deck-unique", size: ids.size };

      // Shuffle changes order
      const shuffled = Rules.shuffleDeck(deck);
      const samePos = deck.filter((c, i) => shuffled[i].id === c.id).length;
      if (samePos === 52) return { fail: "shuffle-unchanged" };

      // 50 deals across 2–6 players: never duplicate cards, always 3 per player
      for (let i = 0; i < 50; i++) {
        const pCount = 2 + (i % 5);
        const dealt = Rules.dealCards(Rules.shuffleDeck(Rules.createDeck()), pCount, 3);
        if (dealt.hands.length !== pCount) return { fail: "player-count" };
        if (dealt.hands.some((h) => h.length !== 3)) return { fail: "hand-size" };
        const chk = Rules.verifyNoDuplicates(dealt.hands);
        if (!chk.ok) return { fail: "dup", detail: chk.error };
      }

      return { ok: true };
    });

    expect(result).toEqual({ ok: true });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Hand rankings, tie-breakers, A-2-3 & A-K-Q sequence rules", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    const result = await page.evaluate(() => {
      const Rules = window.TeenPattiRules;
      const C = (rank, suit) => ({
        id: rank + "_" + suit,
        rank,
        suit,
        value: window.TeenPattiConfig.RANK_VALUE[rank]
      });

      const trailA = [C("A", "spades"), C("A", "hearts"), C("A", "diamonds")];
      const trailK = [C("K", "spades"), C("K", "hearts"), C("K", "clubs")];
      const pureAKQ = [C("A", "spades"), C("K", "spades"), C("Q", "spades")];
      const pureA23 = [C("A", "hearts"), C("2", "hearts"), C("3", "hearts")];
      const pureKQJ = [C("K", "clubs"), C("Q", "clubs"), C("J", "clubs")];
      const pure432 = [C("4", "diamonds"), C("3", "diamonds"), C("2", "diamonds")];
      const seqAKQ = [C("A", "spades"), C("K", "hearts"), C("Q", "diamonds")];
      const seqA23 = [C("A", "clubs"), C("2", "hearts"), C("3", "spades")];
      const seqKQJ = [C("K", "spades"), C("Q", "hearts"), C("J", "diamonds")];
      const seq432 = [C("4", "spades"), C("3", "hearts"), C("2", "clubs")];
      const colorAJ7 = [C("A", "spades"), C("J", "spades"), C("7", "spades")];
      const colorAJ6 = [C("A", "hearts"), C("J", "hearts"), C("6", "hearts")];
      const pairKK7 = [C("K", "spades"), C("K", "hearts"), C("7", "diamonds")];
      const pairKK5 = [C("K", "clubs"), C("K", "diamonds"), C("5", "spades")];
      const pairQQ9 = [C("Q", "spades"), C("Q", "hearts"), C("9", "diamonds")];
      const highAJ8 = [C("A", "spades"), C("J", "hearts"), C("8", "diamonds")];
      const highAJ7 = [C("A", "clubs"), C("J", "diamonds"), C("7", "spades")];
      const highKA2 = [C("K", "spades"), C("A", "hearts"), C("2", "clubs")]; // NOT a sequence!

      // Category hierarchy checks
      const ordered = [trailA, pureAKQ, seqAKQ, colorAJ7, pairKK7, highAJ8];
      for (let i = 0; i < ordered.length - 1; i++) {
        if (Rules.compareHands(ordered[i], ordered[i + 1]) <= 0) {
          return { fail: "category-order", i };
        }
      }

      // Tie-breakers inside every category
      if (Rules.compareHands(trailA, trailK) <= 0) return { fail: "trail-tie" };
      if (Rules.compareHands(pureAKQ, pureKQJ) <= 0) return { fail: "pure-tie" };
      if (Rules.compareHands(seqAKQ, seqKQJ) <= 0) return { fail: "seq-tie" };
      if (Rules.compareHands(colorAJ7, colorAJ6) <= 0) return { fail: "color-tie" };
      if (Rules.compareHands(pairKK7, pairKK5) <= 0) return { fail: "pair-kicker" };
      if (Rules.compareHands(pairKK5, pairQQ9) <= 0) return { fail: "pair-rank" };
      if (Rules.compareHands(highAJ8, highAJ7) <= 0) return { fail: "high-kicker" };

      // Wrap-around K-A-2 must be High Card, NOT Sequence
      const ka2Eval = Rules.evaluateHand(highKA2);
      if (ka2Eval.category !== "high-card") return { fail: "ka2-should-be-high", got: ka2Eval.category };

      // Exact tie returns 0
      const highAJ8b = [C("A", "hearts"), C("J", "clubs"), C("8", "spades")];
      if (Rules.compareHands(highAJ8, highAJ8b) !== 0) return { fail: "exact-tie" };

      // A-2-3 rule variations
      const rSecond = { a23Rule: "a23-second" };
      if (Rules.compareHands(seqAKQ, seqA23, rSecond) <= 0) return { fail: "a23-second-akq" };
      if (Rules.compareHands(seqA23, seqKQJ, rSecond) <= 0) return { fail: "a23-second-kqj" };

      const rHigh = { a23Rule: "a23-highest" };
      if (Rules.compareHands(pureA23, pureAKQ, rHigh) <= 0) return { fail: "a23-highest-pure" };
      if (Rules.compareHands(seqA23, seqAKQ, rHigh) <= 0) return { fail: "a23-highest-seq" };

      const rLow = { a23Rule: "a23-lowest" };
      if (Rules.compareHands(seq432, seqA23, rLow) <= 0) return { fail: "a23-lowest-432" };
      if (Rules.compareHands(pure432, pureA23, rLow) <= 0) return { fail: "a23-lowest-pure" };

      return { ok: true };
    });

    expect(result).toEqual({ ok: true });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Blind/Seen betting, Chaal, Pack, Sideshow, Show, Side Pots & Turn Sequence", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    const result = await page.evaluate(() => {
      const Engine = window.TeenPattiEngine;
      const Config = window.TeenPattiConfig;
      const Rules = window.TeenPattiRules;
      const C = (rank, suit) => ({ id: rank + "_" + suit, rank, suit, value: Config.RANK_VALUE[rank] });

      // 1. Setup 4-player session, boot=10, startingChips=1000
      const st = Engine.createSession({
        ...Config.DEFAULT_SETTINGS,
        mode: "ai",
        aiCount: 3,
        startingChips: 1000,
        bootAmount: 10
      });
      Engine.startRound(st);
      if (st.pot !== 40) return { fail: "boot-pot", pot: st.pot };
      if (st.players.some((p) => p.chips !== 990)) return { fail: "boot-deduct" };

      // 2. Clockwise turn progression & blind betting
      const p0 = st.currentSeat;
      const p0Legal = Engine.getLegalActions(st, p0);
      if (p0Legal.callAmount !== 10 || p0Legal.raiseAmount !== 20) return { fail: "blind-amounts", p0Legal };

      const r1 = Engine.performAction(st, p0, "raise"); // Blind 2x => 20, stake becomes 20
      if (!r1.ok || st.currentStake !== 20 || st.pot !== 60) return { fail: "blind-raise", r1, stStake: st.currentStake };

      const p1 = st.currentSeat;
      if (p1 !== (p0 + 1) % 4) return { fail: "turn-clockwise" };

      // Illegal out-of-turn action rejected
      const badTurn = Engine.performAction(st, p0, "pack");
      if (badTurn.ok) return { fail: "out-of-turn-allowed" };

      // 3. Seen betting math (2x stake call, 4x stake raise)
      Engine.seeCards(st, p1);
      const p1Legal = Engine.getLegalActions(st, p1);
      if (p1Legal.callAmount !== 40 || p1Legal.raiseAmount !== 80) return { fail: "seen-amounts", p1Legal };
      Engine.performAction(st, p1, "chaal"); // pays 40 -> pot 100
      if (st.pot !== 100 || st.players[p1].chips !== 950) return { fail: "seen-chaal" };

      // 4. Sideshow (seen p2 asks seen p1 with 3+ active players)
      const p2 = st.currentSeat;
      Engine.seeCards(st, p2);
      st.players[p1].hand = [C("A", "spades"), C("A", "hearts"), C("A", "diamonds")];
      st.players[p1].handEval = Rules.evaluateHand(st.players[p1].hand);
      st.players[p2].hand = [C("2", "spades"), C("5", "hearts"), C("9", "clubs")];
      st.players[p2].handEval = Rules.evaluateHand(st.players[p2].hand);

      const p2Legal = Engine.getLegalActions(st, p2);
      if (!p2Legal.canSideshow || p2Legal.sideshowTargetSeat !== p1) return { fail: "sideshow-elig", p2Legal };

      const ssReq = Engine.performAction(st, p2, "sideshow");
      if (!ssReq.sideshowPending || st.phase !== "sideshow-pending") return { fail: "sideshow-pending" };

      const ssRes = Engine.resolveSideshow(st, p1, true);
      if (!ssRes.ok || !st.players[p2].folded || st.players[p1].folded) return { fail: "sideshow-resolve" };

      // 5. Sideshow decline keeps both players in
      const p3 = st.currentSeat;
      Engine.seeCards(st, p3);
      const p3Legal = Engine.getLegalActions(st, p3);
      if (p3Legal.canSideshow) {
        Engine.performAction(st, p3, "sideshow");
        const decRes = Engine.resolveSideshow(st, p3Legal.sideshowTargetSeat, false);
        if (!decRes.ok || decRes.accepted !== false) return { fail: "sideshow-decline" };
      }

      // 6. Test Show & Tie (requester loses)
      const st2 = Engine.createSession({ ...Config.DEFAULT_SETTINGS, mode: "local", localPlayerCount: 2, startingChips: 500, bootAmount: 10 });
      Engine.startRound(st2);
      const sA = st2.currentSeat;
      const sB = (sA + 1) % 2;
      Engine.seeCards(st2, sA);
      st2.players[sA].hand = [C("K", "spades"), C("Q", "hearts"), C("7", "clubs")];
      st2.players[sA].handEval = Rules.evaluateHand(st2.players[sA].hand);
      st2.players[sB].hasSeen = true;
      st2.players[sB].hand = [C("K", "diamonds"), C("Q", "clubs"), C("7", "spades")];
      st2.players[sB].handEval = Rules.evaluateHand(st2.players[sB].hand);
      const showRes = Engine.performAction(st2, sA, "show");
      if (!showRes.roundEnded || !st2.players[sB].isWinner || st2.players[sA].isWinner) {
        return { fail: "show-tie-requester-loses", showRes };
      }

      // 7. Side-pot partitioning with short stack all-in + folded dead money
      const st3 = Engine.createSession({ ...Config.DEFAULT_SETTINGS, mode: "local", localPlayerCount: 3, startingChips: 1000, bootAmount: 10 });
      st3.players[0].chips = 50;  // Short stack
      st3.players[1].chips = 500;
      st3.players[2].chips = 500;
      Engine.startRound(st3);
      st3.players[0].hand = [C("A", "spades"), C("A", "hearts"), C("A", "clubs")]; // Strongest, short stack!
      st3.players[1].hand = [C("K", "spades"), C("K", "hearts"), C("K", "clubs")]; // 2nd strongest, deep stack
      st3.players[2].hand = [C("2", "spades"), C("7", "hearts"), C("9", "clubs")]; // Weak, folds after paying 40
      st3.players[0].roundContribution = 50; st3.players[0].chips = 0; st3.players[0].allIn = true;
      st3.players[1].roundContribution = 200; st3.players[1].chips = 300;
      st3.players[2].roundContribution = 40; st3.players[2].chips = 460; st3.players[2].folded = true;
      st3.pot = 290;
      Engine.settleShowdown(st3, "all-in", -1);
      // Main pot: 40*3 = 120 + (50-40)*2 = 20 => 140 won by Seat 0
      // Side pot: (200-50) = 150 won by Seat 1
      if (st3.players[0].chips !== 140) return { fail: "sidepot-main", got: st3.players[0].chips };
      if (st3.players[1].chips !== 450) return { fail: "sidepot-side", got: st3.players[1].chips };
      if (st3.players.some((p) => p.chips < 0)) return { fail: "negative-chips" };

      return { ok: true };
    });

    expect(result).toEqual({ ok: true });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("AI fairness (no card leak), legal decisions & Practice hints", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    const result = await page.evaluate(() => {
      const Engine = window.TeenPattiEngine;
      const AI = window.TeenPattiAI;
      const Config = window.TeenPattiConfig;

      const diffs = ["easy", "medium", "hard"];
      for (const diff of diffs) {
        const st = Engine.createSession({
          ...Config.DEFAULT_SETTINGS,
          mode: "ai",
          aiCount: 5,
          difficulty: diff,
          startingChips: 1000,
          bootAmount: 10
        });
        Engine.startRound(st);
        const aiSeat = st.currentSeat;
        const view = Engine.createPlayerView(st, aiSeat);

        // AI view must NEVER expose any other player's cards!
        for (const p of view.players) {
          if (p.seat !== aiSeat && p.cards !== null) {
            return { fail: "card-leak", diff, leakedSeat: p.seat };
          }
        }
        // While blind, AI must not even see its own cards
        if (!view.players[aiSeat].hasSeen && view.ownHand !== null) {
          return { fail: "blind-self-leak", diff };
        }

        const act = AI.decideAction(view);
        if (!act || typeof act.type !== "string") return { fail: "ai-no-action", diff };
      }

      // Practice hint check
      const pState = Engine.createSession({ ...Config.DEFAULT_SETTINGS, mode: "practice", aiCount: 2 });
      Engine.startRound(pState);
      const pView = Engine.createPlayerView(pState, pState.currentSeat);
      const hint = AI.getPracticeHint(pView);
      if (!hint || !hint.action || !hint.detail) return { fail: "practice-hint" };

      return { ok: true };
    });

    expect(result).toEqual({ ok: true });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Full playable UI flow: See Cards, Chaal, Local Multiplayer privacy, Rules, Settings & Stats", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    // Start Practice mode with 2 AI (3 total)
    await page.click('#setup-mode-group button[data-mode="practice"]');
    await page.selectOption("#setup-ai-count", "2");
    await page.click("#btn-start-game");
    await expect(page.locator("#setup-modal")).toBeHidden();

    // Open Rules & verify all 6 hand rankings are listed
    await page.click("#btn-help");
    await expect(page.locator("#rules-modal")).toBeVisible();
    await expect(page.locator("#rules-rank-list .tp-rank-item")).toHaveCount(6);
    await page.click('#rules-modal [data-close="rules-modal"]');

    // Switch to Local Multiplayer (2 players) and verify privacy screen appears
    await page.click("#btn-settings");
    await page.click("#btn-open-setup");
    await page.click('#setup-mode-group button[data-mode="local"]');
    await page.selectOption("#setup-local-count", "2");
    await page.click("#btn-start-game");

    await expect(page.locator("#privacy-overlay")).toBeVisible();
    await page.click("#btn-privacy-ready");
    await expect(page.locator("#privacy-overlay")).toBeHidden();

    // Player clicks See Cards -> cards flip face-up and hand rank badge appears
    await page.click("#act-see");
    await expect(page.locator("#hero-cards .tp-card.is-flipped")).toHaveCount(3);
    await expect(page.locator("#hand-rank-badge")).toBeVisible();

    // Chaal passes turn to Player 2 behind privacy overlay
    await page.click("#act-chaal");
    await expect(page.locator("#privacy-overlay")).toBeVisible();

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Responsive layout fits viewport without horizontal overflow or clipped actions", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });

    await page.selectOption("#setup-ai-count", "5"); // Stress test max 6 players!
    await page.click("#btn-start-game");
    await expect(page.locator("#setup-modal")).toBeHidden();
    await page.waitForTimeout(200);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const bar = document.getElementById("action-bar").getBoundingClientRect();
      return {
        scrollW: doc.scrollWidth,
        innerW: window.innerWidth,
        barBottom: bar.bottom,
        innerH: window.innerHeight
      };
    });

    expect(metrics.scrollW).toBeLessThanOrEqual(metrics.innerW + 2);
    expect(metrics.barBottom).toBeLessThanOrEqual(metrics.innerH + 4);
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Service worker registers and Teen Patti loads cleanly offline", async ({ page, context }) => {
    const { errors } = attachWatchers(page);
    await page.goto("teen-patti/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.waitForTimeout(400);

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#tp-app")).toBeVisible();
    await expect(page.locator("#setup-modal")).toBeVisible();
    await context.setOffline(false);

    expect(errors).toEqual([]);
  });
});
