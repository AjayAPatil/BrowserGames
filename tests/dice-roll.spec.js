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

test.describe("Dice Roll — gameplay, modes, persistence, responsive & offline", () => {
  test("Hub card, Casual filter, manifest shortcut, and navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="dice-roll"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Dice Roll");

    await page.click('.cat-pill[data-cat="casual"]');
    await expect(card).toBeVisible();
    await expect(page.locator(".game-card:visible")).toHaveCount(1);

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("dice-roll"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/dice-roll\/index\.html/);
    await expect(page.locator(".dr-title")).toHaveText("DICE ROLL");
    await expect(page.locator("#dice-arena .die-slot")).toHaveCount(1);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("All 6 dice faces have exact traditional dot patterns and RNG stays within 1–6", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    const pipCheck = await page.evaluate(() => {
      const expected = {
        1: [5],
        2: [1, 9],
        3: [1, 5, 9],
        4: [1, 3, 7, 9],
        5: [1, 3, 5, 7, 9],
        6: [1, 3, 4, 6, 7, 9]
      };
      const results = {};
      for (let f = 1; f <= 6; f++) {
        const face = document.querySelector(`.die-face-${f}`);
        if (!face) {
          results[f] = "MISSING";
          continue;
        }
        const cells = Array.from(face.children);
        const pipIndices = cells
          .map((c, idx) => (c.classList.contains("die-pip") ? idx + 1 : null))
          .filter(Boolean);
        results[f] = JSON.stringify(pipIndices) === JSON.stringify(expected[f]) ? "OK" : pipIndices;
      }
      // Sample 300 RNG rolls
      const rng = window.DiceRollEngine.rollDiceSet;
      let outOfRange = 0;
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        for (const v of rng(6)) {
          if (!Number.isInteger(v) || v < 1 || v > 6) outOfRange++;
          seen.add(v);
        }
      }
      return { results, outOfRange, seenCount: seen.size };
    });

    for (let f = 1; f <= 6; f++) {
      expect(pipCheck.results[f], `Face ${f} pip pattern`).toBe("OK");
    }
    expect(pipCheck.outOfRange).toBe(0);
    expect(pipCheck.seenCount).toBe(6);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Multiple dice (1–6), total/high/low accuracy, and roll lock during animation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    // Switch to fast animation in settings
    await page.click("#settings-open-btn");
    await page.click('.dr-speed-btn[data-speed="fast"]');
    await page.click("#settings-done-btn");

    // Select 4 dice
    await page.click('.dr-controls .dr-count-btn[data-dice-count="4"]');
    await expect(page.locator("#dice-arena .die-slot")).toHaveCount(4);

    // Click ROLL and verify button locks during animation
    await page.click("#roll-btn");
    await expect(page.locator("#roll-btn")).toBeDisabled();
    await expect(page.locator("#roll-again-btn")).toBeDisabled();

    // Wait for animation to finish
    await expect(page.locator("#roll-btn")).toBeEnabled({ timeout: 4000 });

    const values = await page.evaluate(() =>
      Array.from(document.querySelectorAll("#dice-arena .die-slot")).map((el) =>
        Number(el.getAttribute("data-face-result"))
      )
    );
    expect(values).toHaveLength(4);
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }

    const expectedTotal = values.reduce((a, b) => a + b, 0);
    const expectedHigh = Math.max(...values);
    const expectedLow = Math.min(...values);

    await expect(page.locator("#summary-total")).toHaveText(String(expectedTotal));
    await expect(page.locator("#summary-high")).toHaveText(String(expectedHigh));
    await expect(page.locator("#summary-low")).toHaveText(String(expectedLow));

    // Switch to 6 dice and verify layout
    await page.click('.dr-controls .dr-count-btn[data-dice-count="6"]');
    await expect(page.locator("#dice-arena .die-slot")).toHaveCount(6);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("History (capped at 20), statistics persistence across refresh, and Reset Stats", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    // Seed 21 rolls through engine + test fast UI roll & persistence
    await page.click("#settings-open-btn");
    await page.click('.dr-speed-btn[data-speed="fast"]');
    await page.click("#settings-done-btn");

    await page.click("#roll-btn");
    await expect(page.locator("#roll-btn")).toBeEnabled({ timeout: 4000 });
    await page.click("#roll-again-btn");
    await expect(page.locator("#roll-btn")).toBeEnabled({ timeout: 4000 });

    await expect(page.locator("#history-list .dr-history-item")).toHaveCount(2);

    // Reload and verify stats & history persist
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#history-list .dr-history-item")).toHaveCount(2);
    await page.click("#tab-stats");
    await expect(page.locator("#stat-total-rolls")).toHaveText("2");
    await expect(page.locator("#freq-chart .dr-freq-row")).toHaveCount(6);

    // Reset Stats clears history and stats
    await page.click("#reset-stats-btn");
    await expect(page.locator("#stat-total-rolls")).toHaveText("0");
    await page.click("#tab-history");
    await expect(page.locator("#history-list .dr-history-item")).toHaveCount(0);

    // Also test 20-item history cap directly via engine
    const capLen = await page.evaluate(() => {
      let s = window.DiceRollStorage.createEmptyStats();
      for (let i = 0; i < 25; i++) {
        s = window.DiceRollEngine.recordRollStats(s, [(i % 6) + 1], { mode: "single" }).stats;
      }
      return { histLen: s.history.length, totalRolls: s.totalRolls };
    });
    expect(capLen.histLen).toBe(20);
    expect(capLen.totalRolls).toBe(25);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Continuous Roll starts/stops cleanly, Target tracks hits/misses, Relax hides scores", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    // Fast animation & switch to Continuous Roll inside Settings
    await page.click("#settings-open-btn");
    await page.click('.dr-speed-btn[data-speed="fast"]');
    await page.click('#settings-modal .dr-mode-card[data-mode="continuous"]');
    await page.click("#settings-done-btn");

    // Continuous Roll
    await page.click('[data-interval="1"]');
    await page.click("#auto-start-btn");
    await expect(page.locator("#auto-stop-btn")).toBeVisible();
    await page.waitForTimeout(1600);
    await page.click("#auto-stop-btn");
    await expect(page.locator("#auto-start-btn")).toBeVisible();
    const countAfterStop = Number(await page.locator("#auto-roll-count").textContent());
    expect(countAfterStop).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(1300);
    const countLater = Number(await page.locator("#auto-roll-count").textContent());
    expect(countLater).toBe(countAfterStop);

    // Target Number Mode (via Settings)
    await page.click("#settings-open-btn");
    await page.click('#settings-modal .dr-mode-card[data-mode="target"]');
    await page.click("#settings-done-btn");
    await page.click('.dr-target-btn[data-target="5"]');
    await page.click("#roll-btn");
    await expect(page.locator("#roll-btn")).toBeEnabled({ timeout: 4000 });
    await expect(page.locator("#target-feedback")).toBeVisible();
    const hits = Number(await page.locator("#target-hits").textContent());
    const misses = Number(await page.locator("#target-misses").textContent());
    expect(hits + misses).toBe(1);

    // Relax Mode (via Settings)
    await page.click("#settings-open-btn");
    await page.click('#settings-modal .dr-mode-card[data-mode="relax"]');
    await page.click("#settings-done-btn");
    await expect(page.locator("#mode-bar-relax")).toBeVisible();
    await expect(page.locator("#stats-panel")).toBeHidden();

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Customisation presets, themes, sound toggle, and corrupted LocalStorage resilience", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_dice_roll_prefs_v1", "{bad-json");
      localStorage.setItem("gpg_dice_roll_stats_v1", '{"totalRolls":"NaN","history":"bad"}');
    });
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    // Sound toggle works
    await page.click("#sound-toggle-btn");
    await expect(page.locator("#sound-toggle-btn")).toHaveAttribute("aria-pressed", "false");

    // Open settings and test all 6 presets exist
    await page.click("#settings-open-btn");
    await expect(page.locator("#preset-grid .dr-preset-btn")).toHaveCount(6);
    await page.click('.dr-preset-btn[data-preset="golden-dice"]');
    const dieFace = await page.evaluate(() => document.documentElement.style.getPropertyValue("--die-face"));
    expect(dieFace.toLowerCase()).toBe("#eab308");

    // Theme switching
    await page.click('.dr-theme-btn[data-theme-id="blueprint"]');
    await expect(page.locator("html")).toHaveAttribute("data-theme", "blueprint");
    await page.click("#settings-close-btn");

    // Small Android width overflow check
    await page.setViewportSize({ width: 320, height: 568 });
    await page.click('.dr-controls .dr-count-btn[data-dice-count="6"]');
    const overflow320 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow320).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Offline service worker caches Dice Roll for reload without network", async ({ page, context }) => {
    const { errors } = attachWatchers(page);
    await page.goto("dice-roll/index.html", { waitUntil: "networkidle" });

    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBe(true);

    // Go offline and reload
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".dr-title")).toHaveText("DICE ROLL");
    await context.setOffline(false);

    expect(errors).toEqual([]);
  });
});
