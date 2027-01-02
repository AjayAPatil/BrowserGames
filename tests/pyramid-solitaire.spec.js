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

test.describe("Pyramid Solitaire — Full E2E, Mobile & Offline Suite", () => {
  test("Hub card, Puzzle filter, manifest shortcut, and navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="pyramid-solitaire"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Pyramid Solitaire");

    await page.click('.cat-pill[data-cat="puzzle"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("pyramid-solitaire"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/pyramid-solitaire\/index\.html/);
    await expect(page.locator("#menu-modal")).toBeVisible();
    await expect(page).toHaveTitle("Pyramid Solitaire");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("50-level selector shows locked/unlocked progression and tier filtering", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-mode-level");
    await expect(page.locator("#levels-modal")).toBeVisible();
    await expect(page.locator("#levels-grid .ps-level-btn")).toHaveCount(50);

    // Level 1 unlocked, Level 2 locked
    await expect(page.locator('.ps-level-btn[data-level-id="1"]')).toBeEnabled();
    await expect(page.locator('.ps-level-btn[data-level-id="2"]')).toBeDisabled();

    // Tier filter
    await page.click('.ps-tier-tab[data-tier="expert"]');
    await expect(page.locator("#levels-grid .ps-level-btn")).toHaveCount(10);
    await page.click('.ps-tier-tab[data-tier="all"]');
    await expect(page.locator("#levels-grid .ps-level-btn")).toHaveCount(50);

    // Start Level 1
    await page.click('.ps-level-btn[data-level-id="1"]');
    await expect(page.locator("#levels-modal")).toBeHidden();
    await expect(page.locator("#hud-level-badge")).toContainText("Lvl 1");
    await expect(page.locator("#pyramid-board .ps-card")).toHaveCount(28);
    await expect(page.locator("#stock-count")).toHaveText("24");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Gameplay: draw stock, hint, undo, pause, restart & card integrity", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-mode-level");
    await page.click('.ps-level-btn[data-level-id="1"]');

    // Check integrity before play
    const initial = await page.evaluate(() => window.__PYRAMID__.verifyIntegrity());
    expect(initial.ok).toBe(true);
    expect(initial.pyramidRemaining).toBe(28);
    expect(initial.stockCount).toBe(24);

    // Draw from stock
    await page.click("#stock-pile");
    await expect(page.locator("#stock-count")).toHaveText("23");
    await expect(page.locator("#waste-cards .ps-card")).toHaveCount(1);

    // Hint highlights something legal
    await page.click("#btn-hint");
    await expect(page.locator("#toast")).toBeVisible();

    // Undo restores stock back to 24
    await page.click("#btn-undo");
    await expect(page.locator("#stock-count")).toHaveText("24");
    await expect(page.locator("#waste-cards .ps-card")).toHaveCount(0);

    // Pause & resume
    await page.click("#btn-pause");
    await expect(page.locator("#pause-modal")).toBeVisible();
    await page.click("#btn-resume-pause");
    await expect(page.locator("#pause-modal")).toBeHidden();

    // Verify integrity
    const after = await page.evaluate(() => window.__PYRAMID__.verifyIntegrity());
    expect(after.ok).toBe(true);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Victory unlocks Level 2, awards stars & persists progress", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });

    await page.evaluate(() => {
      const st = window.__PYRAMID__.getState();
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c <= r; c++) {
          if (!(r === 0 && c === 0)) st.pyramid[r][c].removed = true;
        }
      }
      st.pyramid[0][0].card = { id: "H13", suit: "hearts", rank: 13, value: 13, color: "red", faceUp: true };
      st.stock = st.stock.filter((c) => c.id !== "H13");
      st.pyramidRemovedCount = 27;
      st.status = "playing";
      st.elapsedSec = 45;
      window.__PYRAMID__.loadTestState(st);
    });

    // Click the final King at (0,0)
    await page.click('#pyramid-board .ps-card[data-row="0"][data-col="0"]');
    await expect(page.locator("#win-modal")).toBeVisible();
    await expect(page.locator("#win-title")).toContainText("Level 1 Cleared");
    await expect(page.locator("#win-stars")).toContainText("★★★");

    // Reload and verify persistence
    await page.reload({ waitUntil: "networkidle" });
    const prog = await page.evaluate(() => window.__PYRAMID__.getProgress());
    expect(prog.unlockedLevel).toBe(2);
    expect(prog.completedLevels["1"].stars).toBe(3);

    expect(errors).toEqual([]);
  });

  test("Relaxed Mode, Settings themes, and corrupted localStorage resilience", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_pyramid_solitaire_settings_v1", "{bad-json");
      localStorage.setItem("gpg_pyramid_solitaire_progress_v1", '{"unlockedLevel":"abc","completedLevels":null}');
      localStorage.setItem("gpg_pyramid_solitaire_stats_v1", "not-an-object");
    });
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });

    // Start Relaxed Mode
    await page.click("#btn-mode-relaxed");
    await expect(page.locator("#hud-mode-badge")).toHaveText("Relaxed");
    await expect(page.locator("#recycle-meta")).toContainText("∞");

    // Settings theme switching
    await page.click("#btn-settings");
    await page.selectOption("#opt-background", "classic-green");
    await page.selectOption("#opt-card-face", "bold");
    await page.click('#settings-modal [data-close-modal="settings-modal"]');
    await expect(page.locator("body")).toHaveAttribute("data-bg", "classic-green");
    await expect(page.locator("body")).toHaveAttribute("data-face", "bold");

    expect(errors).toEqual([]);
  });

  test("Responsive layout fits viewport with zero horizontal overflow", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-mode-relaxed");
    await page.waitForTimeout(200);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    const vp = page.viewportSize();
    // Every bottom-row card (7 cards) must lie fully inside viewport horizontally
    for (let c = 0; c < 7; c++) {
      const box = await page.locator(`#pyramid-board .ps-card[data-row="6"][data-col="${c}"]`).boundingBox();
      expect(box, `Row 6 Col ${c} missing`).not.toBeNull();
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 2);
    }

    // Bottom action buttons visible without right clipping
    for (const sel of ["#btn-undo", "#btn-hint", "#btn-settings", "#btn-menu", "#stock-pile"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 2);
    }

    expect(errors).toEqual([]);
  });

  test("Service worker registers and Pyramid Solitaire launches offline", async ({ page, context }) => {
    const { errors } = attachWatchers(page);
    await page.goto("pyramid-solitaire/index.html", { waitUntil: "networkidle" });
    const ready = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(ready).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#menu-modal")).toBeVisible();
    await page.click("#btn-mode-relaxed");
    await expect(page.locator("#pyramid-board .ps-card")).toHaveCount(28);
    await context.setOffline(false);

    expect(errors).toEqual([]);
  });
});
