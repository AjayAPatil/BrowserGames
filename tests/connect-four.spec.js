// @ts-check
const { test, expect } = require("@playwright/test");

function attachErrorWatchers(page) {
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith("http://127.0.0.1:4173")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, failedRequests };
}

test.describe("Connect Four — Complete Functional Suite", () => {
  test("main menu displays all 5 required buttons and modals open/close cleanly", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    await expect(page.locator("#menu-title")).toHaveText("CONNECT FOUR");
    await expect(page.locator(".menu-subtitle")).toContainText("Connect four discs and enjoy a relaxing strategy game.");
    await expect(page.locator("#btn-open-campaign")).toContainText("Campaign – 100 Levels");
    await expect(page.locator("#btn-open-ai")).toContainText("Play Against Computer");
    await expect(page.locator("#btn-start-2p")).toContainText("Two Players");
    await expect(page.locator("#btn-open-howto")).toContainText("How to Play");
    await expect(page.locator("#btn-open-settings")).toContainText("Settings");

    // How to Play modal
    await page.click("#btn-open-howto");
    await expect(page.locator("#modal-howto")).toBeVisible();
    await page.click('#modal-howto [data-close-modal="modal-howto"]');
    await expect(page.locator("#modal-howto")).toBeHidden();

    // Settings modal & toggles persist
    await page.click("#btn-open-settings");
    await expect(page.locator("#modal-settings")).toBeVisible();
    await page.uncheck("#opt-animations");
    await page.click('#modal-settings [data-close-modal="modal-settings"]');
    await expect(page.locator("#modal-settings")).toBeHidden();

    await page.reload({ waitUntil: "networkidle" });
    await page.click("#btn-open-settings");
    await expect(page.locator("#opt-animations")).not.toBeChecked();
    await page.check("#opt-animations");
    await page.click('#modal-settings [data-close-modal="modal-settings"]');

    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("100-level campaign grid has exact 100 levels with gradual config progression and lock enforcement", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-open-campaign");
    await expect(page.locator(".level-tile")).toHaveCount(100);
    await expect(page.locator("#stat-completed")).toHaveText("0 / 100");
    await expect(page.locator("#stat-unlocked")).toHaveText("Level 1");
    await expect(page.locator("#stat-percent")).toHaveText("0%");

    // Level 1 is unlocked & current, Level 2 is locked and disabled
    await expect(page.locator('.level-tile[data-level="1"]')).toHaveClass(/is-current/);
    await expect(page.locator('.level-tile[data-level="1"]')).toBeEnabled();
    await expect(page.locator('.level-tile[data-level="2"]')).toHaveClass(/is-locked/);
    await expect(page.locator('.level-tile[data-level="2"]')).toBeDisabled();
    await expect(page.locator('.level-tile[data-level="100"]')).toBeDisabled();

    // Verify all 10 bands exist and AI difficulty increases gradually
    const bands = await page.evaluate(() => {
      const tiers = [];
      for (const lv of [1, 11, 21, 31, 41, 51, 61, 71, 81, 91, 100]) {
        tiers.push(window.__GPC4__.getLevelConfig(lv));
      }
      return tiers;
    });
    expect(bands[0].difficultyLabel).toBe("Very Easy");
    expect(bands[1].difficultyLabel).toBe("Easy");
    expect(bands[2].difficultyLabel).toBe("Easy+");
    expect(bands[3].difficultyLabel).toBe("Normal");
    expect(bands[4].difficultyLabel).toBe("Normal");
    expect(bands[5].difficultyLabel).toBe("Normal+");
    expect(bands[6].difficultyLabel).toBe("Challenging");
    expect(bands[7].difficultyLabel).toBe("Challenging");
    expect(bands[8].difficultyLabel).toBe("Advanced");
    expect(bands[9].difficultyLabel).toBe("Smart");
    expect(bands[10].difficultyLabel).toBe("Smart");
    expect(bands[0].ai.randomMoveProb).toBeGreaterThan(bands[1].ai.randomMoveProb);
    expect(bands[10].ai.depth).toBeGreaterThan(bands[3].ai.depth);
    expect(pageErrors).toEqual([]);
  });

  test("engine win detection (all 4 directions), draw detection, and AI validity/blocking/winning", async ({ page }) => {
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    const results = await page.evaluate(() => {
      const E = window.ConnectFourEngine;
      const AI = window.ConnectFourAI;
      const L = window.ConnectFourLevels;

      // 1. Horizontal win
      const bh = E.createBoard();
      [0, 1, 2, 3].forEach((c) => { bh[5][c] = E.PLAYER_RED; });
      const winH = E.checkWin(bh);

      // 2. Vertical win
      const bv = E.createBoard();
      [2, 3, 4, 5].forEach((r) => { bv[r][4] = E.PLAYER_YELLOW; });
      const winV = E.checkWin(bv);

      // 3. Diagonal ascending (/)
      const bda = E.createBoard();
      bda[5][0] = E.PLAYER_RED; bda[4][1] = E.PLAYER_RED; bda[3][2] = E.PLAYER_RED; bda[2][3] = E.PLAYER_RED;
      const winDA = E.checkWin(bda);

      // 4. Diagonal descending (\)
      const bdd = E.createBoard();
      bdd[2][1] = E.PLAYER_YELLOW; bdd[3][2] = E.PLAYER_YELLOW; bdd[4][3] = E.PLAYER_YELLOW; bdd[5][4] = E.PLAYER_YELLOW;
      const winDD = E.checkWin(bdd);

      // 5. Full board draw check (alternating pattern avoiding 4-in-a-row)
      const bd = [
        [1, 2, 1, 2, 1, 2, 1],
        [1, 2, 1, 2, 1, 2, 1],
        [2, 1, 2, 1, 2, 1, 2],
        [2, 1, 2, 1, 2, 1, 2],
        [1, 2, 1, 2, 1, 2, 1],
        [1, 2, 1, 2, 1, 2, 1]
      ];
      const drawWin = E.checkWin(bd);
      const drawFull = E.isBoardFull(bd);

      // 6. AI takes immediate win (Normal & Smart)
      const bWin = E.createBoard();
      bWin[5][0] = E.PLAYER_YELLOW; bWin[5][1] = E.PLAYER_YELLOW; bWin[5][2] = E.PLAYER_YELLOW;
      const aiWinNormal = AI.chooseMove(bWin, E.PLAYER_YELLOW, L.getModePreset("normal"));
      const aiWinSmart = AI.chooseMove(bWin, E.PLAYER_YELLOW, L.getModePreset("smart"));

      // 7. AI blocks opponent immediate win (Normal & Smart)
      const bBlk = E.createBoard();
      bBlk[5][2] = E.PLAYER_RED; bBlk[5][3] = E.PLAYER_RED; bBlk[5][4] = E.PLAYER_RED;
      const aiBlkSmart = AI.chooseMove(bBlk, E.PLAYER_YELLOW, L.getModePreset("smart"));

      // 8. AI never chooses a full column
      const bFullCol = E.createBoard();
      for (let r = 0; r < E.ROWS; r++) bFullCol[r][3] = (r % 2 === 0 ? E.PLAYER_RED : E.PLAYER_YELLOW);
      const aiValid = AI.chooseMove(bFullCol, E.PLAYER_YELLOW, L.getModePreset("smart"));

      // 9. Smart AI speed check (must not freeze UI)
      const t0 = performance.now();
      const bEmpty = E.createBoard();
      const smartOpening = AI.chooseMove(bEmpty, E.PLAYER_YELLOW, L.getModePreset("smart"));
      const smartMs = performance.now() - t0;

      return {
        winH: winH && winH.winner === 1 && winH.cells.length === 4,
        winV: winV && winV.winner === 2 && winV.cells.length === 4,
        winDA: winDA && winDA.winner === 1 && winDA.cells.length === 4,
        winDD: winDD && winDD.winner === 2 && winDD.cells.length === 4,
        drawOk: drawWin === null && drawFull === true,
        aiWinNormal,
        aiWinSmart,
        aiBlkSmart,
        aiValid,
        smartOpening,
        smartMs
      };
    });

    expect(results.winH).toBe(true);
    expect(results.winV).toBe(true);
    expect(results.winDA).toBe(true);
    expect(results.winDD).toBe(true);
    expect(results.drawOk).toBe(true);
    expect(results.aiWinNormal).toBe(3);
    expect(results.aiWinSmart).toBe(3);
    expect([1, 5]).toContain(results.aiBlkSmart);
    expect(results.aiValid).not.toBe(3);
    expect(results.aiValid).toBeGreaterThanOrEqual(0);
    expect(results.aiValid).toBeLessThanOrEqual(6);
    expect(results.smartMs).toBeLessThan(600);
  });

  test("Two Players mode: alternating turns, rapid-click safety, win highlight, and restart", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    // Disable drop animation only for deterministic speed? Keep animations ON first to test rapid-click lock!
    await page.click("#btn-start-2p");
    await expect(page.locator("#screen-game")).toBeVisible();
    await expect(page.locator("#turn-text")).toContainText("Player 1");

    // Rapid double click on column 0 while animation is running should only place 1 disc!
    await page.click('.cell-btn[data-row="0"][data-col="0"]');
    await page.click('.cell-btn[data-row="0"][data-col="0"]');
    await page.waitForTimeout(550);
    const stAfterRapid = await page.evaluate(() => window.__GPC4__.getState());
    expect(stAfterRapid.moveCount).toBe(1);
    expect(stAfterRapid.board[5][0]).toBe(1);
    expect(stAfterRapid.currentPlayer).toBe(2);

    // Disable animations via settings-free localStorage update for crisp full-win sequence? No, just wait ~450ms per drop.
    // Build Player 1 vertical win in col 0 vs Player 2 in col 1
    await page.click('.cell-btn[data-row="0"][data-col="1"]'); // P2
    await page.waitForTimeout(500);
    await page.click('.cell-btn[data-row="0"][data-col="0"]'); // P1
    await page.waitForTimeout(500);
    await page.click('.cell-btn[data-row="0"][data-col="1"]'); // P2
    await page.waitForTimeout(500);
    await page.click('.cell-btn[data-row="0"][data-col="0"]'); // P1
    await page.waitForTimeout(500);
    await page.click('.cell-btn[data-row="0"][data-col="1"]'); // P2
    await page.waitForTimeout(500);
    await page.click('.cell-btn[data-row="0"][data-col="0"]'); // P1 WINS (4 vertical!)

    await expect(page.locator("#modal-result")).toBeVisible({ timeout: 4000 });
    await expect(page.locator("#result-title")).toContainText("Player 1 Wins");
    await expect(page.locator(".disc.win-disc")).toHaveCount(4);

    // Restart clears board
    await page.click("#btn-result-retry");
    await expect(page.locator("#modal-result")).toBeHidden();
    const stReset = await page.evaluate(() => window.__GPC4__.getState());
    expect(stReset.moveCount).toBe(0);
    expect(stReset.gameOver).toBe(false);
    expect(pageErrors).toEqual([]);
  });

  test("Play Against Computer (Normal): player drops first and computer responds automatically", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    // Disable animations for crisp fast gameplay test
    await page.click("#btn-open-settings");
    await page.uncheck("#opt-animations");
    await page.click('#modal-settings [data-close-modal="modal-settings"]');

    await page.click("#btn-open-ai");
    await page.click('.diff-option[data-diff="normal"]');
    await page.click("#btn-start-ai-match");
    await expect(page.locator("#hud-mode-sub")).toHaveText("Normal");

    await page.click('.cell-btn[data-row="0"][data-col="3"]');
    // Wait for computer's automatic response
    await page.waitForTimeout(750);
    const st = await page.evaluate(() => window.__GPC4__.getState());
    expect(st.moveCount).toBe(2);
    expect(st.board[5][3]).toBe(1);
    expect(st.currentPlayer).toBe(1);
    expect(pageErrors).toEqual([]);
  });

  test("Campaign Level 1 win unlocks Level 2 and persists after refresh", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-open-settings");
    await page.uncheck("#opt-animations");
    await page.click('#modal-settings [data-close-modal="modal-settings"]');

    await page.click("#btn-open-campaign");
    await page.click('.level-tile[data-level="1"]');
    await expect(page.locator("#hud-mode-title")).toContainText("Level 1 / 100");

    // Pick a column not blocked by Very Easy AI to win quickly (up to 15 tries across columns)
    const winLevel = async () => {
      // Deterministic winning strategy against mostly-random AI: try building horizontal/vertical columns
      const targetCols = [0, 1, 2, 3, 4, 5, 6];
      for (let round = 0; round < 35; round++) {
        const st = await page.evaluate(() => window.__GPC4__.getState());
        if (st.gameOver) break;
        if (st.currentPlayer === 1 && !st.isAiThinking) {
          // Pick a smart move for player via exposed AI helper!
          const col = await page.evaluate(() => {
            const st = window.__GPC4__.getState();
            return window.__GPC4__.getAiMove(st.board, 1, {
              depth: 3, useMinimax: true, takeWinProb: 1, blockWinProb: 1,
              avoidGiftProb: 1, detectForks: true, centerWeight: 4, oppThreeWeight: 55, nodeLimit: 10000, timeLimitMs: 60
            });
          });
          const pick = col >= 0 ? col : targetCols[round % 7];
          await page.click(`.cell-btn[data-row="0"][data-col="${pick}"]`);
        }
        await page.waitForTimeout(420);
      }
    };

    await winLevel();
    let stEnd = await page.evaluate(() => window.__GPC4__.getState());
    // In the tiny chance Level 1 AI lucked out, retry once
    if (stEnd.winningCells && stEnd.board[stEnd.winningCells[0].row][stEnd.winningCells[0].col] !== 1) {
      await page.click("#btn-result-retry");
      await winLevel();
      stEnd = await page.evaluate(() => window.__GPC4__.getState());
    }

    await expect(page.locator("#modal-result")).toBeVisible({ timeout: 4000 });
    await expect(page.locator("#result-title")).toContainText("Level 1 Completed");
    await expect(page.locator("#btn-result-next")).toBeVisible();

    // Reload and verify Level 1 is Completed (green) and Level 2 is Unlocked & Current
    await page.reload({ waitUntil: "networkidle" });
    await page.click("#btn-open-campaign");
    await expect(page.locator("#stat-completed")).toHaveText("1 / 100");
    await expect(page.locator("#stat-unlocked")).toHaveText("Level 2");
    await expect(page.locator("#stat-percent")).toHaveText("1%");
    await expect(page.locator('.level-tile[data-level="1"]')).toHaveClass(/is-completed/);
    await expect(page.locator('.level-tile[data-level="2"]')).toHaveClass(/is-current/);
    await expect(page.locator('.level-tile[data-level="2"]')).toBeEnabled();

    expect(pageErrors).toEqual([]);
  });

  test("service worker registers and Connect Four launches offline", async ({ page, context }) => {
    await page.goto("connect-four/index.html", { waitUntil: "networkidle" });
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#menu-title")).toHaveText("CONNECT FOUR");
    await page.click("#btn-start-2p");
    await expect(page.locator("#board-frame")).toBeVisible();
    await context.setOffline(false);
  });
});
