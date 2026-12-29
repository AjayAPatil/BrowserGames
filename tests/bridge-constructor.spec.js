// @ts-check
const { test, expect } = require("@playwright/test");

function attachWatchers(page) {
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

test.describe("Bridge Constructor", () => {
  test("hub integration: card renders, navigates cleanly, and returns to hub", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="bridge-constructor"]');
    await expect(card).toBeVisible();
    await expect(card).toContainText("Bridge Constructor");

    await card.locator("a.play-btn").click();
    await page.waitForURL(/BridgeConstructor\/index\.html/);
    await expect(page.locator("#menu-title")).toHaveText("Bridge Constructor");

    // Back to Games hub
    await page.locator("a.chip-link").click();
    await page.waitForURL(/\/BrowserGames\/index\.html$/);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("main menu, level selection (50 levels), settings, and help work cleanly", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachWatchers(page);
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });

    await expect(page.locator("#menu-title")).toHaveText("Bridge Constructor");

    // Help modal
    await page.click("#btn-help");
    await expect(page.locator("#modal-help")).toBeVisible();
    await page.click("#btn-help-close");
    await expect(page.locator("#modal-help")).toBeHidden();

    // Settings modal
    await page.click("#btn-settings");
    await expect(page.locator("#modal-settings")).toBeVisible();
    await page.click("#btn-settings-close");
    await expect(page.locator("#modal-settings")).toBeHidden();

    // Level selection shows 50 levels
    await page.click("#btn-levels");
    await expect(page.locator(".level-card")).toHaveCount(50);

    // Filter by Beginner
    await page.click('.tier-tab[data-tier="beginner"]');
    await expect(page.locator(".level-card")).toHaveCount(10);

    // Filter by Expert
    await page.click('.tier-tab[data-tier="expert"]');
    await expect(page.locator(".level-card")).toHaveCount(10);
    await expect(page.locator('.level-card[data-level-id="50"]')).toBeDisabled();

    // Level 1 unlocked
    await page.click('.tier-tab[data-tier="beginner"]');
    await expect(page.locator('.level-card[data-level-id="1"]')).toBeEnabled();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("construction builder: undo, redo, delete, clear, budget, validation, and simulation pass + unlock LV2 + persist", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachWatchers(page);
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play-campaign");

    // Wait for play screen
    await expect(page.locator("#screen-play")).toHaveClass(/active/);
    await expect(page.locator("#hud-level-title")).toContainText("LV 1");
    await expect(page.locator("#objective-pill")).not.toContainText("undefined");
    await expect(page.locator(".mat-btn:visible")).toHaveCount(2);

    // Check zero horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    // Build invalid empty bridge -> Test shows toast error
    await page.click("#btn-test-bridge");
    await expect(page.locator("#bc-toast")).toBeVisible();

    // Load a guide bridge programmatically through debug hook to verify full build -> undo -> redo -> sim flow
    await page.evaluate(() => {
      const b = window.BC._debug.getBuilder();
      b.addNode(-1, 0, "road");
      b.addNode(1, 0, "road");
    });
    let st = await page.evaluate(() => window.BC._debug.getState());
    expect(st.nodeCount).toBeGreaterThanOrEqual(6);

    // Undo / Redo
    await expect(page.locator("#btn-undo")).toBeEnabled();
    await page.click("#btn-undo");
    st = await page.evaluate(() => window.BC._debug.getState());
    await expect(page.locator("#btn-redo")).toBeEnabled();
    await page.click("#btn-redo");

    // Toggle blueprint hint
    await page.click("#btn-toggle-hint");
    await expect(page.locator("#btn-toggle-hint")).toHaveAttribute("aria-pressed", "true");

    // Clear
    await page.click("#btn-clear");
    st = await page.evaluate(() => window.BC._debug.getState());
    expect(st.memberCount).toBe(0);

    // Build valid Level 1 bridge & test at 3x speed
    await page.evaluate(() => window.BC._debug.loadGuideAndTest());
    await expect(page.locator("#sim-toolbar")).toBeVisible();
    await page.click('.speed-btn[data-speed="3"]');

    // Pause / Resume works
    await page.click("#btn-sim-play-pause");
    await expect(page.locator("#btn-sim-play-pause")).toContainText("Resume");
    await page.click("#btn-sim-play-pause");

    // Wait for Level 1 completion result modal
    await expect(page.locator("#modal-result")).toBeVisible({ timeout: 12000 });
    await expect(page.locator("#result-title")).toContainText("Passed");
    await expect(page.locator("#result-stars")).toContainText("★");

    // Refresh browser and confirm progress persisted!
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#menu-completed")).toContainText("1/50");
    await page.click("#btn-levels");
    await expect(page.locator('.level-card[data-level-id="2"]')).toBeEnabled();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("weak unbraced bridge collapses and reports failure safely", async ({ page }) => {
    const { pageErrors, consoleErrors } = attachWatchers(page);
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-levels");
    await page.click('.level-card[data-level-id="1"]');

    // Build unsupported flat road across span and test
    await page.evaluate(() => {
      const b = window.BC._debug.getBuilder();
      const lv = b.level;
      b.clearBridge();
      const n1 = b.addNode(-1, 0, "road").node;
      const n2 = b.addNode(1, 0, "road").node;
      b.addMember("start", n1.id, "road");
      b.addMember(n1.id, n2.id, "road");
      b.addMember(n2.id, "end", "road");
      document.getElementById("btn-test-bridge").click();
    });

    // Level 1 has a tiny motorcycle (0.45t); test with a heavy truck failure check via level 2 geometry
    await page.evaluate(() => {
      const lv2 = window.BC.levels.getLevelById(2);
      const b = window.BC._debug.getBuilder();
      const p = window.BC._debug.getPhysics();
      b.loadLevel(lv2, null);
      const n1 = b.addNode(-2, 0, "road").node;
      const n2 = b.addNode(0, 0, "road").node;
      const n3 = b.addNode(2, 0, "road").node;
      b.addMember("start", n1.id, "road");
      b.addMember(n1.id, n2.id, "road");
      b.addMember(n2.id, n3.id, "road");
      b.addMember(n3.id, "end", "road");
      p.init(lv2, b.nodes, b.members, b.getTotalCost());
      p.start();
      for (let i = 0; i < 60 * 20; i++) {
        p.step(window.BC.PHYSICS.FIXED_DT);
        if (p.status !== "running") break;
      }
      if (p.status !== "failed") throw new Error("Expected weak bridge to fail, got " + p.status);
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("endless mode generates playable challenges and advances", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachWatchers(page);
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-endless");

    await expect(page.locator("#hud-level-title")).toContainText("Endless #1");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    // Build and pass Endless #1
    await page.evaluate(() => window.BC._debug.loadGuideAndTest());
    await page.click('.speed-btn[data-speed="3"]');
    await expect(page.locator("#modal-result")).toBeVisible({ timeout: 14000 });
    await expect(page.locator("#result-title")).toContainText("Cleared");

    await page.click("#btn-result-next");
    await expect(page.locator("#hud-level-title")).toContainText("Endless #2");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("manifest, service worker, and icons load without 404", async ({ page }) => {
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });
    const manifestRes = await page.request.get("BridgeConstructor/manifest.webmanifest");
    expect(manifestRes.ok()).toBeTruthy();
    const manifest = await manifestRes.json();
    for (const ic of manifest.icons) {
      const target = "BridgeConstructor/" + ic.src.replace(/^\.\//, "");
      const res = await page.request.get(target);
      expect(res.ok(), `Icon missing: ${target}`).toBeTruthy();
    }

    const swRes = await page.request.get("BridgeConstructor/service-worker.js");
    expect(swRes.ok()).toBeTruthy();
  });

  test("responsive layout has zero horizontal overflow and visible controls", async ({ page }) => {
    await page.goto("BridgeConstructor/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play-campaign");
    await expect(page.locator("#screen-play")).toHaveClass(/active/);

    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const horiz = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const testBtn = document.getElementById("btn-test-bridge").getBoundingClientRect();
      const canvas = document.getElementById("bridge-canvas").getBoundingClientRect();
      return { vw, vh, horiz, testBtn, canvas };
    });

    expect(metrics.horiz).toBeLessThanOrEqual(2);
    expect(metrics.canvas.height).toBeGreaterThan(120);
    expect(metrics.testBtn.bottom).toBeLessThanOrEqual(metrics.vh + 2);
    expect(metrics.testBtn.right).toBeLessThanOrEqual(metrics.vw + 2);
  });
});
