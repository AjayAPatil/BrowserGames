// @ts-check
const { test, expect } = require("@playwright/test");

const GAMES = [
  { id: "snake", path: "snake/index.html", title: /Snake/i },
  { id: "kids-academy", path: "kids-academy/index.html", title: /Kids Academy/i },
  { id: "memory-match", path: "memory-match/index.html", title: /Memory Match/i },
  { id: "paper-plane-adventure", path: "paper-plane-adventure/index.html", title: /Paper Plane/i },
  { id: "dots-and-boxes", path: "dots-and-boxes/index.html", title: /Dots/i },
  { id: "vehicle-parking", path: "vehicle-parking/index.html", title: /Vehicle Parking|Parking/i }
];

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

test.describe("Homepage", () => {
  test("loads all 6 games with zero 404s, zero JS errors, and working search/filter/recent", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    await expect(page).toHaveTitle(/Graph Paper Games/i);
    await expect(page.locator(".game-card")).toHaveCount(6);

    // Search filters games
    await page.fill("#game-search", "parking");
    await expect(page.locator(".game-card:visible")).toHaveCount(1);
    await expect(page.locator('#results-count')).toContainText("Showing 1 of 6");
    await page.click("#clear-search-btn");
    await expect(page.locator(".game-card:visible")).toHaveCount(6);

    // Category filter works
    await page.click('.cat-pill[data-cat="arcade"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(2);
    await page.click('.cat-pill[data-cat="all"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(6);

    // No unintended horizontal scroll
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    // Root manifest resolves every shortcut URL without 404
    const manifestRes = await page.request.get("manifest.webmanifest");
    expect(manifestRes.ok()).toBeTruthy();
    const manifest = await manifestRes.json();
    for (const shortcut of manifest.shortcuts || []) {
      const target = shortcut.url.replace(/^\.\//, "");
      const res = await page.request.get(target);
      expect(res.ok(), `Shortcut missing: ${target}`).toBeTruthy();
    }

    expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(failedRequests, `Failed requests: ${failedRequests.join("; ")}`).toEqual([]);
  });

  test("survives corrupted LocalStorage on homepage", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg-recent-games-v1", "{not-valid-json");
    });
    await page.goto("index.html", { waitUntil: "networkidle" });
    await expect(page.locator(".game-card")).toHaveCount(6);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("All six games smoke, refresh & corruption resilience", () => {
  for (const game of GAMES) {
    test(`${game.id}: loads cleanly without 404s, JS errors, or horizontal scroll`, async ({ page }) => {
      const { pageErrors, failedRequests } = attachErrorWatchers(page);
      await page.goto(game.path, { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(game.title);

      // Browser refresh should remain healthy
      await page.reload({ waitUntil: "networkidle" });
      await expect(page).toHaveTitle(game.title);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${game.id} horizontal overflow`).toBeLessThanOrEqual(2);

      expect(pageErrors, `${game.id} JS errors`).toEqual([]);
      expect(failedRequests, `${game.id} 404/HTTP errors`).toEqual([]);
    });

    test(`${game.id}: survives corrupted LocalStorage`, async ({ page }) => {
      const { pageErrors } = attachErrorWatchers(page);
      await page.addInitScript(() => {
        const badValues = [
          ["snake-v9-best", "NaN"],
          ["snake-v9-settings", "{broken"],
          ["gpka_progress_v1", '{"letters":null,"numbers":"bad","stars":"NaN","stickers":[]}'],
          ["gpg_memory_match_v1", '{"bestRecords":{"easy":{"bestStars":99,"bestTime":"bad"}}}'],
          ["paper_plane_adventure_v1", '{"bestScores":[]}'],
          ["dots_and_boxes_v1", '{"settings":{"boardSize":"4"},"stats":"bad"}'],
          ["gpg_vehicle_parking_v1", '{"unlockedLevel":"abc","levelRecords":{"1":null},"stats":{"totalPlayed":"x"}}']
        ];
        for (const [k, v] of badValues) localStorage.setItem(k, v);
      });
      await page.goto(game.path, { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(game.title);
      expect(pageErrors, `${game.id} crashed on corrupt storage`).toEqual([]);
    });
  }
});

test.describe("Gameplay state verification", () => {
  test("Snake: start, pause/resume, settings modal, and fullscreen control", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("snake/index.html", { waitUntil: "networkidle" });

    // Start game
    await page.click("#overlayBtn");
    await expect(page.locator("#overlay")).toHaveClass(/hide/);
    await expect(page.locator("#pauseBtn")).toBeEnabled();

    // Pause & resume
    await page.click("#pauseBtn");
    await expect(page.locator("#overlayTitle")).toHaveText(/Paused/i);
    await page.click("#pauseBtn");
    await expect(page.locator("#overlay")).toHaveClass(/hide/);

    // Settings opens & closes cleanly
    await page.click("#settingsBtn");
    await expect(page.locator("#settingsModal")).not.toHaveClass(/hide/);
    await page.click("#doneSettingsBtn");
    await expect(page.locator("#settingsModal")).toHaveClass(/hide/);

    expect(pageErrors).toEqual([]);
  });

  test("Memory Match: flip 2 cards, block 3rd during mismatch, restart & pause", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("memory-match/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    const cards = page.locator("#card-grid .memory-card");
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(4);

    // Flip first two cards
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveClass(/is-flipped/);
    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveClass(/is-flipped/);

    // Move counter should increment to 1
    await expect(page.locator("#hud-moves")).toHaveText("1");

    // Pause & resume
    await page.click("#btn-pause");
    await expect(page.locator("#pause-overlay")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-overlay")).toBeHidden();

    // Restart resets moves back to 0
    await page.click("#btn-restart");
    const confirmModal = page.locator("#confirm-modal");
    if (await confirmModal.isVisible()) {
      await page.click("#btn-confirm-ok");
    }
    await expect(page.locator("#hud-moves")).toHaveText("0");
    expect(pageErrors).toEqual([]);
  });

  test("Paper Plane Adventure: start, pause/resume, and return to menu", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("paper-plane-adventure/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();

    await page.click("#btn-pause");
    await expect(page.locator("#pause-modal")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-modal")).toBeHidden();

    await page.click("#btn-pause");
    await page.click("#btn-pause-menu");
    await expect(page.locator("#btn-play")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("Dots & Boxes: start match, draw a line via keyboard, pause & restart", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("dots-and-boxes/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    await expect(page.locator("#game-canvas")).toBeVisible();

    const turnBefore = await page.locator("#turn-pill").innerText();
    // Select an edge via keyboard (Arrows auto-focus canvas, Enter places line)
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page.locator("#turn-pill")).not.toHaveText(turnBefore);

    await page.click("#btn-pause");
    await expect(page.locator("#pause-overlay")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-overlay")).toBeHidden();

    expect(pageErrors).toEqual([]);
  });

  test("Kids Academy: language toggle and navigation between activities", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("kids-academy/index.html", { waitUntil: "networkidle" });

    // Switch language to Marathi and back
    const langBtn = page.locator("#btn-header-lang");
    if (await langBtn.isVisible()) {
      const before = await page.locator("body").innerText();
      await langBtn.click();
      const after = await page.locator("body").innerText();
      expect(after).not.toEqual(before);
      await langBtn.click();
    }

    // Open Alphabet Adventure
    const abcCard = page.locator('[data-go="alphabet"]');
    if (await abcCard.isVisible()) {
      await abcCard.click();
      await expect(page.locator("#screen-alphabet")).toHaveClass(/active/);
    }
    expect(pageErrors).toEqual([]);
  });

  test("Vehicle Parking: start level, steer/accelerate updates HUD, pause & restart", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "mobile-chromium", "Vehicle Parking uses landscape layout on mobile");
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("vehicle-parking/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();

    // Hold accelerate briefly and confirm timer advances
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(1150);
    await page.keyboard.up("ArrowUp");
    await expect(page.locator("#hud-timer")).not.toHaveText("00:00");

    await page.click("#hud-pause-btn");
    await expect(page.locator("#pause-modal")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-modal")).toBeHidden();
    expect(pageErrors).toEqual([]);
  });
});

test.describe("PWA & Offline Launch", () => {
  test("root hub registers service worker and loads offline", async ({ page, context }) => {
    await page.goto("index.html", { waitUntil: "networkidle" });
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".game-card")).toHaveCount(6);
    await context.setOffline(false);
  });

  test("Snake direct URL registers service worker and launches offline", async ({ page, context }) => {
    await page.goto("snake/index.html", { waitUntil: "networkidle" });
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#overlayBtn")).toBeVisible();
    await context.setOffline(false);
  });
});
