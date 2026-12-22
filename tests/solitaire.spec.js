// @ts-check
const { test, expect } = require("@playwright/test");

function attachErrorWatchers(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith("http://127.0.0.1:4173")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, consoleErrors, failedRequests };
}

function card(suit, rank, faceUp = true) {
  const color = suit === "hearts" || suit === "diamonds" ? "red" : "black";
  return { id: suit[0] + rank, suit, rank, color, faceUp };
}

test.describe("Graph Paper Solitaire", () => {
  test("initializes 52 unique cards with valid Klondike distribution", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    const info = await page.evaluate(() => {
      const st = window.__GPSOL__.getState();
      const all = [
        ...st.stock,
        ...st.waste,
        ...st.foundations.hearts,
        ...st.foundations.diamonds,
        ...st.foundations.clubs,
        ...st.foundations.spades,
        ...st.tableau.flat()
      ];
      const uniqueIds = new Set(all.map((c) => c.id));
      const suitCounts = { hearts: 0, diamonds: 0, clubs: 0, spades: 0 };
      const rankSetBySuit = { hearts: new Set(), diamonds: new Set(), clubs: new Set(), spades: new Set() };
      for (const c of all) {
        suitCounts[c.suit] += 1;
        rankSetBySuit[c.suit].add(c.rank);
      }
      const tableauCheck = st.tableau.map((col, idx) => ({
        len: col.length,
        expected: idx + 1,
        topFaceUp: col[col.length - 1].faceUp,
        belowFaceDown: col.slice(0, -1).every((c) => !c.faceUp)
      }));
      return {
        total: all.length,
        unique: uniqueIds.size,
        stockLen: st.stock.length,
        wasteLen: st.waste.length,
        suitCounts,
        ranksPerSuit: Object.fromEntries(Object.entries(rankSetBySuit).map(([s, r]) => [s, r.size])),
        tableauCount: st.tableau.length,
        tableauCheck
      };
    });

    expect(info.total).toBe(52);
    expect(info.unique).toBe(52);
    expect(info.stockLen).toBe(24);
    expect(info.wasteLen).toBe(0);
    expect(info.tableauCount).toBe(7);
    expect(info.suitCounts).toEqual({ hearts: 13, diamonds: 13, clubs: 13, spades: 13 });
    expect(info.ranksPerSuit).toEqual({ hearts: 13, diamonds: 13, clubs: 13, spades: 13 });
    for (const col of info.tableauCheck) {
      expect(col.len).toBe(col.expected);
      expect(col.topFaceUp).toBe(true);
      expect(col.belowFaceDown).toBe(true);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("enforces Klondike movement rules, flipping, scoring, and undo", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    const results = await page.evaluate(() => {
      const c = (suit, rank, faceUp = true) => ({
        id: suit[0] + rank,
        suit,
        rank,
        color: suit === "hearts" || suit === "diamonds" ? "red" : "black",
        faceUp
      });
      const testState = {
        stock: [c("clubs", 4, false), c("diamonds", 6, false)],
        waste: [],
        foundations: { hearts: [], diamonds: [], clubs: [], spades: [] },
        tableau: [
          [c("spades", 9, true)],                // col 0: Black 9
          [c("clubs", 3, false), c("hearts", 8, true)], // col 1: hidden 3C + Red 8
          [c("hearts", 1, true)],                // col 2: Ace of Hearts
          [c("spades", 13, true)],               // col 3: King of Spades
          [],                                    // col 4: Empty
          [c("hearts", 2, true)],                // col 5: 2 of Hearts
          [c("clubs", 8, true)]                  // col 6: Black 8
        ],
        drawCount: 1,
        score: 0,
        moves: 0,
        wasteRecycles: 0,
        status: "playing",
        awardedReveals: [],
        awardedWasteToTableau: [],
        awardedFoundation: [],
        recyclePenalty: 0
      };

      window.__GPSOL__.loadTestState(testState);

      // Invalid same-color move: Black 8 -> Black 9
      const sameColor = window.__GPSOL__.move({ type: "tableau", col: 6, index: 0 }, { type: "tableau", col: 0 });
      // Invalid ascending move: Black 9 -> Red 8
      const ascending = window.__GPSOL__.move({ type: "tableau", col: 0, index: 0 }, { type: "tableau", col: 1 });
      // Invalid non-King to empty col: Red 8 -> empty col 4
      const nonKingEmpty = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "tableau", col: 4 });
      // Invalid non-Ace to empty foundation: 2H -> hearts foundation
      const nonAceFound = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });

      // Valid King -> empty column 4
      const kingMove = window.__GPSOL__.move({ type: "tableau", col: 3, index: 0 }, { type: "tableau", col: 4 });

      // Valid alternating descending move: Red 8 -> Black 9 (also flips hidden 3C => +5 pts)
      const flipMove = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "tableau", col: 0 });
      const afterFlip = window.__GPSOL__.getState();

      // Valid Ace -> Hearts foundation (+10 pts) then 2H -> Hearts foundation (+10 pts)
      const aceMove = window.__GPSOL__.move({ type: "tableau", col: 2, index: 0 }, { type: "foundation", suit: "hearts" });
      const twoMove = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });
      const afterFound = window.__GPSOL__.getState();

      // Duplicate point prevention: move 2H back onto Black 3C in col 1 (-15), then back to foundation (0 duplicate pts)
      window.__GPSOL__.move({ type: "foundation", suit: "hearts" }, { type: "tableau", col: 1 });
      const afterPenalty = window.__GPSOL__.getState();
      window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "foundation", suit: "hearts" });
      const afterReturn = window.__GPSOL__.getState();

      return {
        sameColor: sameColor.ok,
        ascending: ascending.ok,
        nonKingEmpty: nonKingEmpty.ok,
        nonAceFound: nonAceFound.ok,
        kingMove: kingMove.ok,
        flipMove: flipMove.ok,
        revealedFaceUp: afterFlip.tableau[1][0].faceUp,
        scoreAfterFlip: afterFlip.score,
        aceMove: aceMove.ok,
        twoMove: twoMove.ok,
        heartsLen: afterFound.foundations.hearts.length,
        scoreAfterFound: afterFound.score,
        scoreAfterPenalty: afterPenalty.score,
        scoreAfterReturn: afterReturn.score
      };
    });

    expect(results.sameColor).toBe(false);
    expect(results.ascending).toBe(false);
    expect(results.nonKingEmpty).toBe(false);
    expect(results.nonAceFound).toBe(false);
    expect(results.kingMove).toBe(true);
    expect(results.flipMove).toBe(true);
    expect(results.revealedFaceUp).toBe(true);
    expect(results.scoreAfterFlip).toBe(5);
    expect(results.aceMove).toBe(true);
    expect(results.twoMove).toBe(true);
    expect(results.heartsLen).toBe(2);
    expect(results.scoreAfterFound).toBe(25);
    expect(results.scoreAfterPenalty).toBe(10);
    expect(results.scoreAfterReturn).toBe(10);

    // Verify Undo button restores state cleanly
    await page.click("#btn-undo");
    const undone = await page.evaluate(() => window.__GPSOL__.getState());
    expect(undone.foundations.hearts.length).toBe(1);

    expect(pageErrors).toEqual([]);
  });

  test("Draw 1, Draw 3, waste recycling, Hint, Restart, New Game & Timer", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    // Draw 1 mode
    await page.click("#stock-pile");
    let st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.stock.length).toBe(23);
    expect(st.waste.length).toBe(1);
    await expect(page.locator("#hud-moves")).toHaveText("1");

    // Hint button highlights without auto-executing
    const movesBeforeHint = st.moves;
    await page.click("#btn-hint");
    await expect(page.locator("#toast")).toBeVisible();
    st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.moves).toBe(movesBeforeHint);

    // Timer ticks forward
    await page.waitForTimeout(1200);
    const sec = await page.evaluate(() => window.__GPSOL__.getElapsedSec());
    expect(sec).toBeGreaterThanOrEqual(1);

    // Restart resets moves back to 0 while keeping same deal count
    await page.click("#btn-restart");
    st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.moves).toBe(0);
    expect(st.stock.length).toBe(24);

    // Draw 3 mode & waste recycling
    await page.click('.mode-chip[data-draw-mode="3"]');
    st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.drawCount).toBe(3);

    for (let i = 0; i < 8; i++) {
      await page.click("#stock-pile");
    }
    st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.stock.length).toBe(0);
    expect(st.waste.length).toBe(24);
    expect(await page.locator("#waste-cards .card").count()).toBe(3);

    // Recycle waste back to stock
    await page.click("#stock-pile");
    st = await page.evaluate(() => window.__GPSOL__.getState());
    expect(st.stock.length).toBe(24);
    expect(st.waste.length).toBe(0);
    expect(st.wasteRecycles).toBe(1);

    // Pause hides board behind veil
    await page.click("#btn-pause");
    await expect(page.locator("#pause-overlay")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-overlay")).toBeHidden();

    // New Game dialog works via button and Escape closes
    await page.click("#btn-new-game");
    await expect(page.locator("#newgame-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#newgame-modal")).toBeHidden();

    expect(pageErrors).toEqual([]);
  });

  test("Auto Complete, Victory detection, and Statistics persistence", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    // Load a state where only 3 cards remain on tableau, all face-up, stock & waste empty
    await page.evaluate(() => {
      const mk = (suit, rank) => ({
        id: suit[0] + rank,
        suit,
        rank,
        color: suit === "hearts" || suit === "diamonds" ? "red" : "black",
        faceUp: true
      });
      const seq = (suit, max) => Array.from({ length: max }, (_, i) => mk(suit, i + 1));
      window.__GPSOL__.loadTestState({
        stock: [],
        waste: [],
        foundations: {
          hearts: seq("hearts", 12),
          diamonds: seq("diamonds", 12),
          clubs: seq("clubs", 12),
          spades: seq("spades", 13)
        },
        tableau: [
          [mk("hearts", 13)],
          [mk("diamonds", 13)],
          [mk("clubs", 13)],
          [], [], [], []
        ],
        drawCount: 1,
        score: 480,
        moves: 50,
        wasteRecycles: 0,
        status: "playing",
        awardedReveals: [],
        awardedWasteToTableau: [],
        awardedFoundation: [],
        recyclePenalty: 0
      });
    });

    await expect(page.locator("#btn-autocomplete")).toBeVisible();
    await page.click("#btn-autocomplete");

    // Victory modal appears with final stats
    await expect(page.locator("#win-modal")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#win-score")).toHaveText("510");

    // Stats persisted across reload
    await page.reload({ waitUntil: "networkidle" });
    const persisted = await page.evaluate(() => window.__GPSOL__.getStats());
    expect(persisted.draw1.won).toBe(1);
    expect(persisted.draw1.bestScore).toBe(510);

    expect(pageErrors).toEqual([]);
  });

  test("Responsive layout keeps all 7 tableau columns accessible without clipping", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    const vp = page.viewportSize();
    for (let i = 0; i < 7; i++) {
      const box = await page.locator(`#tableau-col-${i}`).boundingBox();
      expect(box, `Column ${i} missing`).not.toBeNull();
      expect(box.x, `Column ${i} clipped left`).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, `Column ${i} clipped right`).toBeLessThanOrEqual(vp.width + 2);
    }

    for (const sel of ["#stock-pile", "#btn-new-game", "#btn-undo", "#btn-hint"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box.x + box.width, `${sel} clipped right`).toBeLessThanOrEqual(vp.width + 2);
    }

    expect(pageErrors).toEqual([]);
  });

  test("Registers service worker and launches offline", async ({ page, context }) => {
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#stock-pile")).toBeVisible();
    await expect(page.locator("#tableau-col-6 .card")).toHaveCount(7);
    await context.setOffline(false);
  });
});
