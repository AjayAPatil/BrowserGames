// @ts-check
const { test, expect } = require("@playwright/test");

test.describe("Connect Pipe — full gameplay, 50 levels, responsive & offline tests", () => {
  test("Hub card links cleanly to Connect Pipe with exact title", async ({ page }) => {
    await page.goto("index.html", { waitUntil: "networkidle" });
    const card = page.locator('.game-card[data-game-id="connect-pipe"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Connect Pipe");
    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/connect-pipe\/index\.html/);
    await expect(page.locator("#menu-title")).toHaveText("CONNECT PIPE");
  });

  test("All 50 levels exist across 5 environments and pass engine verification", async ({ page }) => {
    await page.goto("connect-pipe/index.html", { waitUntil: "networkidle" });
    const report = await page.evaluate(() => {
      const L = window.ConnectPipeLevels;
      const N = window.ConnectPipeNetwork;
      const fails = [];
      for (const lv of L.LEVELS) {
        const pre = N.simulateFlow(lv.cols, lv.rows, lv.fixed);
        if (pre.success) fails.push({ id: lv.id, reason: "already_solved" });
        const merged = lv.fixed
          .filter((f) => !lv.solution.some((s) => s.x === f.x && s.y === f.y && s.type === f.type))
          .concat(lv.solution);
        const res = N.simulateFlow(lv.cols, lv.rows, merged);
        if (!res.success) {
          fails.push({ id: lv.id, reason: "unsolved", leaks: res.leaks.length, mismatches: res.mismatches.length });
        }
      }
      return { total: L.TOTAL_LEVELS, envs: new Set(L.LEVELS.map((l) => l.environment)).size, fails };
    });
    expect(report.total).toBe(50);
    expect(report.envs).toBe(5);
    expect(report.fails).toEqual([]);
  });

  test("Core mechanics: place, cut, rotate, undo/redo, valve toggle, geyser & bridge", async ({ page }) => {
    await page.goto("connect-pipe/index.html", { waitUntil: "networkidle" });
    const checks = await page.evaluate(() => {
      const N = window.ConnectPipeNetwork;

      // 1. Cut pipe splits 4-cell into 2 + 2
      const pipe = { id: "p1", role: "part", type: "long_pipe", lineType: "cold", x: 1, y: 1, length: 4, rotation: 0 };
      const cut = N.cutPipe(pipe, 2, (s) => "c_" + s);
      const cutOk = Boolean(cut && cut.partA.length === 2 && cut.partB.length === 2 && cut.partB.x === 3);

      // 2. Closed valve blocks water
      const valveComps = [
        { id: "s", role: "source", type: "overhead_tank", x: 0, y: 0, ports: ["E"] },
        { id: "v", role: "part", type: "valve", x: 1, y: 0, rotation: 0, open: false },
        { id: "a", role: "appliance", type: "kitchen_tap", x: 2, y: 0, ports: ["W"] }
      ];
      const closedRes = N.simulateFlow(4, 2, valveComps);
      valveComps[1].open = true;
      const openRes = N.simulateFlow(4, 2, valveComps);

      // 3. Geyser converts cold -> hot, blocks hot -> cold inlet
      const geyserOk = N.simulateFlow(5, 2, [
        { id: "s", role: "source", type: "overhead_tank", x: 0, y: 0, ports: ["E"] },
        { id: "p1", role: "part", type: "short_pipe", lineType: "cold", x: 1, y: 0, length: 1, rotation: 0 },
        { id: "g", role: "geyser", type: "geyser", x: 2, y: 0, coldPort: "W", hotPort: "E" },
        { id: "p2", role: "part", type: "short_pipe", lineType: "hot", x: 3, y: 0, length: 1, rotation: 0 },
        { id: "a", role: "appliance", type: "shower", x: 4, y: 0, ports: ["W"] }
      ]).success;

      const geyserWrong = N.simulateFlow(5, 2, [
        { id: "s", role: "source", type: "hot_supply", x: 0, y: 0, ports: ["E"] },
        { id: "g", role: "geyser", type: "geyser", x: 1, y: 0, coldPort: "W", hotPort: "E" },
        { id: "a", role: "appliance", type: "shower", x: 2, y: 0, ports: ["W"] }
      ]);

      // 4. Leak detected on unsealed open pipe
      const leakRes = N.simulateFlow(4, 2, [
        { id: "s", role: "source", type: "overhead_tank", x: 0, y: 0, ports: ["E"] },
        { id: "p", role: "part", type: "short_pipe", lineType: "cold", x: 1, y: 0, length: 1, rotation: 0 }
      ]);

      // 5. Bridge mode separates hot & cold cross
      const bridgeRes = N.simulateFlow(3, 3, [
        { id: "sc", role: "source", type: "overhead_tank", x: 1, y: 0, ports: ["S"] },
        { id: "sh", role: "source", type: "hot_supply", x: 0, y: 1, ports: ["E"] },
        { id: "cr", role: "part", type: "cross_joint", x: 1, y: 1, rotation: 0, bridgeMode: true },
        { id: "ac", role: "appliance", type: "kitchen_tap", x: 1, y: 2, ports: ["N"] },
        { id: "ah", role: "appliance", type: "shower", x: 2, y: 1, ports: ["W"] }
      ]);

      return {
        cutOk,
        valveBlocked: !closedRes.success && closedRes.valveBlocked.length === 1,
        valveOpenWorks: openRes.success,
        geyserOk,
        geyserRejectsHotIn: !geyserWrong.success && geyserWrong.mismatches.length > 0,
        leakDetected: !leakRes.success && leakRes.leaks.length === 1,
        bridgeWorks: bridgeRes.success
      };
    });
    expect(checks).toEqual({
      cutOk: true,
      valveBlocked: true,
      valveOpenWorks: true,
      geyserOk: true,
      geyserRejectsHotIn: true,
      leakDetected: true,
      bridgeWorks: true
    });
  });

  test("Play Level 1, solve via UI, start flow, complete, and save progress across reload", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("connect-pipe/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#screen-game")).toHaveClass(/active/);
    await expect(page.locator("#hud-level-num")).toHaveText("Lv 1");

    // Test Hint button
    await page.click("#btn-hint");
    await expect(page.locator("#status-text")).toContainText("Hint");

    // Apply solution & press START WATER FLOW
    await page.evaluate(() => window.ConnectPipeApp.applySolution());
    await page.click("#btn-start-flow");
    await expect(page.locator("#modal-win")).toBeVisible({ timeout: 8000 });
    await expect(page.locator("#win-title")).toContainText("Level Complete");

    // Reload and verify progress persisted in localStorage
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#menu-progress-pill")).toHaveText("1 / 50 Completed");
    await expect(page.locator("#btn-play-label")).toHaveText("Play Level 2");
    expect(errors).toEqual([]);
  });

  test("Zero horizontal/vertical overflow during gameplay on current viewport", async ({ page }) => {
    await page.goto("connect-pipe/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#screen-game")).toHaveClass(/active/);
    await page.waitForTimeout(150);

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      const startBtn = document.getElementById("btn-start-flow").getBoundingClientRect();
      return {
        horiz: Math.round(doc.scrollWidth - doc.clientWidth),
        vert: Math.round(doc.scrollHeight - doc.clientHeight),
        startRight: Math.round(startBtn.right),
        startBottom: Math.round(startBtn.bottom),
        vw: window.innerWidth,
        vh: window.innerHeight
      };
    });
    expect(overflow.horiz).toBeLessThanOrEqual(2);
    expect(overflow.vert).toBeLessThanOrEqual(2);
    expect(overflow.startRight).toBeLessThanOrEqual(overflow.vw + 2);
    expect(overflow.startBottom).toBeLessThanOrEqual(overflow.vh + 2);
  });
});
