// @ts-check
const { test, expect } = require("@playwright/test");
const path = require("path");

const SHOT_DIR = path.resolve(__dirname, "..", "test-results", "fruit-slice-shots");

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

test.describe("Fruit Slice — Comprehensive Verification", () => {
  test("start screen, 12 fruit types, audio/music toggles, and hub navigation", async ({ page }, testInfo) => {
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });

    await expect(page).toHaveTitle("Fruit Slice");
    await expect(page.locator("#start-title")).toHaveText("FRUIT SLICE");
    await expect(page.locator("#btn-play")).toBeVisible();
    await expect(page.locator("#start-best")).toHaveText("0");

    // Verify all 12 fruit definitions are loaded
    const types = await page.evaluate(() => window.__GPFRUITSLICE__.getFruitTypes());
    expect(types).toHaveLength(12);
    const ids = types.map((t) => t.id);
    for (const expected of ["apple", "banana", "orange", "watermelon", "pineapple", "strawberry", "grapes", "mango", "coconut", "kiwi", "lemon", "peach"]) {
      expect(ids).toContain(expected);
    }

    // Audio & music toggles work cleanly
    await expect(page.locator("#btn-start-sound")).toHaveAttribute("aria-pressed", "true");
    await page.click("#btn-start-sound");
    await expect(page.locator("#btn-start-sound")).toHaveAttribute("aria-pressed", "false");
    await page.click("#btn-start-sound");
    await expect(page.locator("#btn-start-sound")).toHaveAttribute("aria-pressed", "true");

    await expect(page.locator("#btn-start-music")).toHaveAttribute("aria-pressed", "false");
    await page.click("#btn-start-music");
    await expect(page.locator("#btn-start-music")).toHaveAttribute("aria-pressed", "true");
    await page.click("#btn-start-music");
    await expect(page.locator("#btn-start-music")).toHaveAttribute("aria-pressed", "false");

    if (testInfo.project.name === "desktop-chromium") {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(SHOT_DIR, "desktop-start.png") });
    } else if (testInfo.project.name === "mobile-chromium") {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(SHOT_DIR, "mobile-portrait-start.png") });
    } else if (testInfo.project.name === "mobile-landscape-chromium") {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(SHOT_DIR, "mobile-landscape-start.png") });
    }

    // No external network errors or console errors
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("desktop mouse slicing, multi-fruit combo, golden fruit +50, pause/resume, restart, summary & best score", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop mouse & keyboard flow");
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);

    await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#screen-start")).toBeHidden();

    // Clear welcome wave so assertions are deterministic, then slice a single watermelon (+20)
    const wm = await page.evaluate(() => {
      window.__GPFRUITSLICE__.clearFruits();
      return window.__GPFRUITSLICE__.spawnTestFruit("watermelon", 420, 380, 0, -40);
    });
    await page.mouse.move(wm.x - 110, wm.y + 40);
    await page.mouse.down();
    await page.mouse.move(wm.x + 110, wm.y - 40, { steps: 10 });
    await page.mouse.up();

    let st = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    expect(st.score).toBe(20);
    expect(st.sessionSliced).toBe(1);
    expect(st.halves).toBeGreaterThanOrEqual(2);

    // Multi-fruit continuous swipe combo: apple (10) + orange (10) + golden (50)
    await page.evaluate(() => {
      window.__GPFRUITSLICE__.clearFruits();
      window.__GPFRUITSLICE__.spawnTestFruit("apple", 300, 420, 0, -90);
      window.__GPFRUITSLICE__.spawnTestFruit("orange", 520, 420, 0, -90);
      window.__GPFRUITSLICE__.spawnTestFruit("golden", 740, 420, 0, -90);
    });
    await page.mouse.move(190, 420);
    await page.mouse.down();
    await page.mouse.move(860, 420, { steps: 3 });
    await page.screenshot({ path: path.join(SHOT_DIR, "desktop-gameplay-slice.png") });
    await page.mouse.up();

    st = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    // 20 (wm) + 10 (apple) + 10 (orange) + 5 (combo x2) + 50 (golden) + 5 (combo x3) = 100
    expect(st.score).toBe(100);
    expect(st.bestScore).toBe(100);
    expect(st.sessionSliced).toBe(4);
    expect(st.sessionBestCombo).toBe(3);

    // Keyboard Escape pauses & freezes physics
    await page.keyboard.press("Escape");
    await expect(page.locator("#screen-pause")).toBeVisible();
    await expect(page.locator("#pause-score")).toHaveText("100");
    await page.screenshot({ path: path.join(SHOT_DIR, "desktop-pause.png") });

    const pausedA = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    await page.waitForTimeout(220);
    const pausedB = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    expect(pausedB.fruits).toEqual(pausedA.fruits);

    // Resume via Escape
    await page.keyboard.press("Escape");
    await expect(page.locator("#screen-pause")).toBeHidden();

    // Keyboard M toggles sound
    await page.keyboard.press("m");
    expect((await page.evaluate(() => window.__GPFRUITSLICE__.getState())).soundEnabled).toBe(false);
    await page.keyboard.press("m");
    expect((await page.evaluate(() => window.__GPFRUITSLICE__.getState())).soundEnabled).toBe(true);

    // End session gently -> Summary screen
    await page.click("#btn-hud-pause");
    await page.click("#btn-end-session");
    await expect(page.locator("#screen-summary")).toBeVisible();
    await expect(page.locator("#summary-score")).toHaveText("100");
    await expect(page.locator("#summary-best")).toHaveText("100");
    await expect(page.locator("#summary-combo")).toHaveText("x3");
    await expect(page.locator("#summary-badge")).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, "desktop-summary.png") });

    // Play Again resets current session score but keeps best score
    await page.click("#btn-play-again");
    st = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    expect(st.state).toBe("playing");
    expect(st.score).toBe(0);
    expect(st.bestScore).toBe(100);

    // Best score survives page reload
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#start-best")).toHaveText("100");

    // Hub card opens game properly
    await page.goto("index.html", { waitUntil: "networkidle" });
    await page.click('[data-play-game="fruit-slice"]');
    await expect(page).toHaveURL(/Fruit-Slice\/index\.html/);
    await expect(page.locator("#start-best")).toHaveText("100");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("mobile continuous touch swipe slices multiple fruits without scrolling", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop-chromium", "Mobile touch test");
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);

    await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();

    const vp = page.viewportSize();
    const y = Math.round(vp.height * 0.56);
    const x1 = Math.round(vp.width * 0.28);
    const x2 = Math.round(vp.width * 0.72);

    await page.evaluate(({ x1, x2, y }) => {
      window.__GPFRUITSLICE__.clearFruits();
      window.__GPFRUITSLICE__.spawnTestFruit("mango", x1, y, 0, -20);
      window.__GPFRUITSLICE__.spawnTestFruit("strawberry", x2, y, 0, -20);
    }, { x1, x2, y });

    // Dispatch continuous touch PointerEvents directly to the canvas
    await page.evaluate(({ xStart, xEnd, y }) => {
      const canvas = document.getElementById("game-canvas");
      const fire = (type, x, yy) => {
        canvas.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          clientX: x,
          clientY: yy
        }));
      };
      fire("pointerdown", xStart, y);
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        fire("pointermove", xStart + ((xEnd - xStart) * i) / steps, y);
      }
      fire("pointerup", xEnd, y);
    }, { xStart: Math.round(vp.width * 0.08), xEnd: Math.round(vp.width * 0.92), y });

    const st = await page.evaluate(() => window.__GPFRUITSLICE__.getState());
    // mango (15) + strawberry (15) + combo x2 bonus (5) = 35
    expect(st.score).toBe(35);
    expect(st.sessionSliced).toBe(2);

    const overflow = await page.evaluate(() => ({
      h: document.documentElement.scrollWidth - window.innerWidth,
      v: document.documentElement.scrollHeight - window.innerHeight
    }));
    expect(overflow.h).toBeLessThanOrEqual(2);
    expect(overflow.v).toBeLessThanOrEqual(2);

    if (testInfo.project.name === "mobile-chromium") {
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(SHOT_DIR, "mobile-portrait-gameplay.png") });
    } else if (testInfo.project.name === "mobile-landscape-chromium") {
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(SHOT_DIR, "mobile-landscape-gameplay.png") });
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("registers service worker and runs completely offline with persisted best score", async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Run SW offline test once");
    await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });

    // Confirm service worker installed & activated
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    // Save a score first
    await page.click("#btn-play");
    const target = await page.evaluate(() => {
      window.__GPFRUITSLICE__.clearFruits();
      return window.__GPFRUITSLICE__.spawnTestFruit("golden", 480, 380, 0, -20);
    });
    await page.mouse.move(target.x - 90, target.y);
    await page.mouse.down();
    await page.mouse.move(target.x + 90, target.y, { steps: 8 });
    await page.mouse.up();
    expect((await page.evaluate(() => window.__GPFRUITSLICE__.getState())).bestScore).toBe(50);

    // Go offline and reload
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#start-title")).toHaveText("FRUIT SLICE");
    await expect(page.locator("#start-best")).toHaveText("50");

    // Verify gameplay still works fully offline
    await page.click("#btn-play");
    const offFruit = await page.evaluate(() => {
      window.__GPFRUITSLICE__.clearFruits();
      return window.__GPFRUITSLICE__.spawnTestFruit("apple", 480, 380, 0, -20);
    });
    await page.mouse.move(offFruit.x - 80, offFruit.y);
    await page.mouse.down();
    await page.mouse.move(offFruit.x + 80, offFruit.y, { steps: 8 });
    await page.mouse.up();
    expect((await page.evaluate(() => window.__GPFRUITSLICE__.getState())).score).toBe(10);

    await context.setOffline(false);
  });

  test("showcases all 12 fruits + golden fruit cleanly for visual inspection", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Single visual gallery capture");
    await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");

    await page.evaluate(() => {
      window.__GPFRUITSLICE__.clearFruits();
      const types = [
        "apple", "banana", "orange", "watermelon", "pineapple",
        "strawberry", "grapes", "mango", "coconut", "kiwi",
        "lemon", "peach", "golden"
      ];
      const cols = 5;
      types.forEach((t, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = 190 + col * 225;
        const y = 210 + row * 195;
        window.__GPFRUITSLICE__.spawnTestFruit(t, x, y, 0, 0);
      });
    });

    await page.screenshot({ path: path.join(SHOT_DIR, "all-fruits-gallery.png") });
  });
});
