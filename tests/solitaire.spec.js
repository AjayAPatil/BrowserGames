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

test.describe("Solitaire — Relaxing Easy Mode", () => {
  test("initializes 52 unique cards with valid layout and title 'Solitaire'", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    await expect(page).toHaveTitle("Solitaire");
    await expect(page.locator(".brand-title")).toHaveText("Solitaire");
    await expect(page.locator("#hud-mode-badge")).toHaveText("Easy Mode");

    const info = await page.evaluate(() => {
      const st = window.__GPSOL__.getState();
      const integrity = window.__GPSOL__.verifyIntegrity();
      const tableauCheck = st.tableau.map((col, idx) => ({
        len: col.length,
        expected: idx + 1,
        topFaceUp: col[col.length - 1].faceUp,
        belowFaceDown: col.slice(0, -1).every((c) => !c.faceUp)
      }));
      return {
        integrity,
        drawCount: st.drawCount,
        stockLen: st.stock.length,
        wasteLen: st.waste.length,
        tableauCount: st.tableau.length,
        tableauCheck
      };
    });

    expect(info.integrity.ok).toBe(true);
    expect(info.integrity.count).toBe(52);
    expect(info.integrity.unique).toBe(52);
    expect(info.drawCount).toBe(1);
    expect(info.stockLen).toBe(24);
    expect(info.wasteLen).toBe(0);
    expect(info.tableauCount).toBe(7);
    for (const col of info.tableauCheck) {
      expect(col.len).toBe(col.expected);
      expect(col.topFaceUp).toBe(true);
      expect(col.belowFaceDown).toBe(true);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("relaxed rules: any card to empty column, foundation back without penalty, flip cards, unlimited undo", async ({ page }) => {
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
      // Complete 52-card state so integrity check passes
      const used = new Set(["c4", "d6", "s9", "c3", "h8", "h1", "s13", "h2", "c8"]);
      const rest = [];
      for (const s of ["hearts", "diamonds", "clubs", "spades"]) {
        for (let r = 1; r <= 13; r++) {
          const id = s[0] + r;
          if (!used.has(id)) rest.push(c(s, r, false));
        }
      }
      const testState = {
        stock: [...rest, c("clubs", 4, false), c("diamonds", 6, false)],
        waste: [],
        foundations: { hearts: [], diamonds: [], clubs: [], spades: [] },
        tableau: [
          [c("spades", 9, true)],                     // col 0: Black 9
          [c("clubs", 3, false), c("hearts", 8, true)], // col 1: hidden 3C + Red 8
          [c("hearts", 1, true)],                     // col 2: Ace of Hearts
          [c("spades", 13, true)],                    // col 3: King of Spades
          [],                                         // col 4: Empty
          [c("hearts", 2, true)],                     // col 5: 2 of Hearts
          [c("clubs", 8, true)]                       // col 6: Black 8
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

      // Still enforces alternating color descending on non-empty columns
      const sameColor = window.__GPSOL__.move({ type: "tableau", col: 6, index: 0 }, { type: "tableau", col: 0 });
      const ascending = window.__GPSOL__.move({ type: "tableau", col: 0, index: 0 }, { type: "tableau", col: 1 });
      const nonAceFound = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });

      // Relaxed rule: ANY card (even Black 8, not just King) can move to an empty column!
      const nonKingEmpty = window.__GPSOL__.move({ type: "tableau", col: 6, index: 0 }, { type: "tableau", col: 4 });

      // Valid alternating descending move: Red 8 -> Black 9 (flips hidden 3C => +5 pts)
      const flipMove = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "tableau", col: 0 });
      const afterFlip = window.__GPSOL__.getState();

      // Valid Ace -> Hearts foundation (+10 pts), then 2H -> Hearts foundation (+10 pts)
      const aceMove = window.__GPSOL__.move({ type: "tableau", col: 2, index: 0 }, { type: "foundation", suit: "hearts" });
      const twoMove = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });
      const afterFound = window.__GPSOL__.getState();

      // Move 2H back from foundation to tableau (allowed, ZERO penalty!)
      const backToTab = window.__GPSOL__.move({ type: "foundation", suit: "hearts" }, { type: "tableau", col: 1 });
      const afterBack = window.__GPSOL__.getState();

      // Move 2H back up to foundation (no duplicate point farming)
      const backToFound = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "foundation", suit: "hearts" });
      const afterReturn = window.__GPSOL__.getState();

      return {
        sameColor: sameColor.ok,
        ascending: ascending.ok,
        nonAceFound: nonAceFound.ok,
        nonKingEmpty: nonKingEmpty.ok,
        flipMove: flipMove.ok,
        revealedFaceUp: afterFlip.tableau[1][0].faceUp,
        scoreAfterFlip: afterFlip.score,
        aceMove: aceMove.ok,
        twoMove: twoMove.ok,
        backToTab: backToTab.ok,
        backToFound: backToFound.ok,
        heartsLen: afterFound.foundations.hearts.length,
        scoreAfterFound: afterFound.score,
        scoreAfterBack: afterBack.score,
        scoreAfterReturn: afterReturn.score,
        undoCount: window.__GPSOL__.getUndoCount(),
        integrity: window.__GPSOL__.verifyIntegrity()
      };
    });

    expect(results.sameColor).toBe(false);
    expect(results.ascending).toBe(false);
    expect(results.nonAceFound).toBe(false);
    expect(results.nonKingEmpty).toBe(true);
    expect(results.flipMove).toBe(true);
    expect(results.revealedFaceUp).toBe(true);
    expect(results.scoreAfterFlip).toBe(5);
    expect(results.aceMove).toBe(true);
    expect(results.twoMove).toBe(true);
    expect(results.backToTab).toBe(true);
    expect(results.backToFound).toBe(true);
    expect(results.heartsLen).toBe(2);
    expect(results.scoreAfterFound).toBe(25);
    expect(results.scoreAfterBack).toBe(25); // zero penalty!
    expect(results.scoreAfterReturn).toBe(25);
    expect(results.undoCount).toBe(6);
    expect(results.integrity.ok).toBe(true);

    // Undo multiple consecutive moves and verify integrity at every step
    for (let i = 0; i < 6; i++) {
      await page.click("#btn-undo");
      const check = await page.evaluate(() => window.__GPSOL__.verifyIntegrity());
      expect(check.ok).toBe(true);
    }
    const undone = await page.evaluate(() => ({
      undoCount: window.__GPSOL__.getUndoCount(),
      heartsLen: window.__GPSOL__.getState().foundations.hearts.length,
      col1Hidden: !window.__GPSOL__.getState().tableau[1][0].faceUp
    }));
    expect(undone.undoCount).toBe(0);
    expect(undone.heartsLen).toBe(0);
    expect(undone.col1Hidden).toBe(true);

    expect(pageErrors).toEqual([]);
  });

  test("Draw 1 every card, unlimited stock recycling, Hint, Restart, New Game & recovery shuffle", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    // Disable auto-foundation for deterministic stock count checking
    await page.click("#btn-settings");
    await page.uncheck("#opt-auto-foundation");
    await page.click('#settings-modal [data-close-modal="settings-modal"]');

    // Draw all 24 stock cards one by one
    for (let i = 0; i < 24; i++) {
      await page.click("#stock-pile");
    }
    let st = await page.evaluate(() => ({
      stock: window.__GPSOL__.getState().stock.length,
      waste: window.__GPSOL__.getState().waste.length,
      integrity: window.__GPSOL__.verifyIntegrity()
    }));
    expect(st.stock).toBe(0);
    expect(st.waste).toBe(24);
    expect(st.integrity.ok).toBe(true);

    // Recycle waste back to stock multiple times (unlimited passes, no penalty)
    await page.click("#stock-pile");
    st = await page.evaluate(() => ({
      stock: window.__GPSOL__.getState().stock.length,
      waste: window.__GPSOL__.getState().waste.length,
      recycles: window.__GPSOL__.getState().wasteRecycles,
      integrity: window.__GPSOL__.verifyIntegrity()
    }));
    expect(st.stock).toBe(24);
    expect(st.waste).toBe(0);
    expect(st.recycles).toBe(1);
    expect(st.integrity.ok).toBe(true);

    // Second pass through stock & recycle again
    for (let i = 0; i < 25; i++) {
      await page.click("#stock-pile");
    }
    st = await page.evaluate(() => ({
      stock: window.__GPSOL__.getState().stock.length,
      recycles: window.__GPSOL__.getState().wasteRecycles,
      integrity: window.__GPSOL__.verifyIntegrity()
    }));
    expect(st.stock).toBe(24);
    expect(st.recycles).toBe(2);
    expect(st.integrity.ok).toBe(true);

    // Hint works without modifying moves
    const movesBeforeHint = await page.evaluate(() => window.__GPSOL__.getState().moves);
    await page.click("#btn-hint");
    await expect(page.locator("#toast")).toBeVisible();
    expect(await page.evaluate(() => window.__GPSOL__.getState().moves)).toBe(movesBeforeHint);

    // Restart resets current deal cleanly
    await page.click("#btn-restart");
    st = await page.evaluate(() => ({
      moves: window.__GPSOL__.getState().moves,
      stock: window.__GPSOL__.getState().stock.length,
      integrity: window.__GPSOL__.verifyIntegrity()
    }));
    expect(st.moves).toBe(0);
    expect(st.stock).toBe(24);
    expect(st.integrity.ok).toBe(true);

    // New Game deals fresh deck immediately without popup modal
    await page.click("#btn-new-game");
    const newIntegrity = await page.evaluate(() => window.__GPSOL__.verifyIntegrity());
    expect(newIntegrity.ok).toBe(true);

    // Pause hides board behind veil
    await page.click("#btn-pause");
    await expect(page.locator("#pause-overlay")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-overlay")).toBeHidden();

    // Recovery shuffle preserves all 52 unique cards and is undoable
    await page.evaluate(() => window.__GPSOL__.recover());
    const afterRecover = await page.evaluate(() => ({
      integrity: window.__GPSOL__.verifyIntegrity(),
      canUndo: window.__GPSOL__.canUndo()
    }));
    expect(afterRecover.integrity.ok).toBe(true);
    expect(afterRecover.canUndo).toBe(true);

    expect(pageErrors).toEqual([]);
  });

  test("Auto Move sends eligible cards up and Auto Complete finishes game with persisted stats", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("solitaire/index.html", { waitUntil: "networkidle" });

    // Load a state where Aces & 2s are ready on tableau for Auto Move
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
          hearts: seq("hearts", 11),
          diamonds: seq("diamonds", 12),
          clubs: seq("clubs", 12),
          spades: seq("spades", 13)
        },
        tableau: [
          [mk("hearts", 12)],
          [mk("hearts", 13)],
          [mk("diamonds", 13)],
          [mk("clubs", 13)],
          [], [], []
        ],
        drawCount: 1,
        score: 470,
        moves: 50,
        wasteRecycles: 0,
        status: "playing",
        awardedReveals: [],
        awardedWasteToTableau: [],
        awardedFoundation: [],
        recyclePenalty: 0
      });
    });

    // Auto Complete button should glow ready and finish the game cleanly
    await expect(page.locator("#btn-autocomplete")).toBeVisible();
    await expect(page.locator("#btn-autocomplete")).toHaveClass(/ready-glow/);
    await page.click("#btn-autocomplete");

    await expect(page.locator("#win-modal")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#win-score")).toHaveText("510");

    // Stats persisted across reload
    await page.reload({ waitUntil: "networkidle" });
    const persisted = await page.evaluate(() => window.__GPSOL__.getStats());
    expect(persisted.draw1.won).toBe(1);
    expect(persisted.draw1.bestScore).toBe(510);

    // Also test Auto Move explicitly on a fresh state with an Ace ready
    await page.evaluate(() => {
      const mk = (suit, rank, faceUp = true) => ({
        id: suit[0] + rank,
        suit,
        rank,
        color: suit === "hearts" || suit === "diamonds" ? "red" : "black",
        faceUp
      });
      const used = new Set(["h1", "h2", "d1"]);
      const rest = [];
      for (const s of ["hearts", "diamonds", "clubs", "spades"]) {
        for (let r = 1; r <= 13; r++) {
          if (!used.has(s[0] + r)) rest.push(mk(s, r, false));
        }
      }
      window.__GPSOL__.loadTestState({
        stock: rest,
        waste: [],
        foundations: { hearts: [], diamonds: [], clubs: [], spades: [] },
        tableau: [
          [mk("hearts", 1, true)],
          [mk("hearts", 2, true)],
          [mk("diamonds", 1, true)],
          [], [], [], []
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
      });
    });

    await page.click("#btn-auto-move");
    await page.waitForTimeout(700);
    const afterAuto = await page.evaluate(() => ({
      hearts: window.__GPSOL__.getState().foundations.hearts.length,
      diamonds: window.__GPSOL__.getState().foundations.diamonds.length,
      integrity: window.__GPSOL__.verifyIntegrity()
    }));
    expect(afterAuto.hearts).toBe(2);
    expect(afterAuto.diamonds).toBe(1);
    expect(afterAuto.integrity.ok).toBe(true);

    expect(pageErrors).toEqual([]);
  });

  test("Responsive layout keeps all 7 tableau columns and all 6 buttons accessible without clipping", async ({ page }) => {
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

    for (const sel of [
      "#stock-pile",
      "#btn-new-game",
      "#btn-undo",
      "#btn-hint",
      "#btn-auto-move",
      "#btn-autocomplete",
      "#btn-restart"
    ]) {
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
