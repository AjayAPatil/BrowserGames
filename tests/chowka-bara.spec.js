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

test.describe("चौका बारा (Chowka Bara) — UI, gameplay, i18n, responsive & offline", () => {
  test("Homepage card, Strategy filter, manifest shortcut & navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="chowka-bara"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toContainText("Chowka Bara");
    await expect(card.locator("h2")).toContainText("चौका बारा");

    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("chowka-bara"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/chowka-bara\/index\.html/);
    await expect(page.locator("#menu-modal")).toBeVisible();
    await expect(page.locator("#app-title")).toContainText("चौका बारा");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Start PvP 2P, throw 4 cowrie shells, enter token, save & resume after reload", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    // Disable animations for crisp deterministic test timing
    await page.click("#btn-menu-settings");
    await page.uncheck("#opt-anim");
    await page.click("#settings-ok-btn");

    await page.click("#btn-menu-new");
    await page.click('#setup-mode-grid .cb-choice-card[data-mode="pvp2"]');
    await page.click("#btn-start-match");

    await expect(page.locator("#menu-modal")).toBeHidden();
    await expect(page.locator("#setup-modal")).toBeHidden();
    await expect(page.locator(".cb-shell")).toHaveCount(4);
    await expect(page.locator(".cb-player-card")).toHaveCount(2);

    // Force a roll of 4 (all shells open) so Red can enter a token onto [4,2]
    await page.evaluate(() => window.ChowkaBaraApp.applyForcedThrow([1, 1, 1, 1]));
    await expect(page.locator("#roll-value-display")).toHaveText("4");
    await expect(page.locator("#extra-throw-badge")).toBeVisible();

    // Click Red token #0 to enter board
    await page.locator('.cb-token.is-legal[data-seat="0"][data-token-index="0"]').click();
    await page.waitForTimeout(100);

    const afterEntry = await page.evaluate(() => {
      const s = window.ChowkaBaraApp.getState();
      return { pos: s.players[0].tokens[0], turnIdx: s.currentTurnIndex, extra: s.extraThrowsRemaining };
    });
    expect(afterEntry.pos).toBe(0);
    expect(afterEntry.turnIdx).toBe(0); // Extra throw keeps Red's turn
    expect(afterEntry.extra).toBe(1);

    // Reload page and verify Continue Game restores exact saved state
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#resume-box")).toBeVisible();
    await page.click("#btn-continue-game");
    const restored = await page.evaluate(() => window.ChowkaBaraApp.getState());
    expect(restored.players[0].tokens[0]).toBe(0);

    // Check zero horizontal scroll
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Language switcher updates UI to Marathi and Hindi cleanly", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    // Switch to Marathi
    await page.click('#menu-lang-group .cb-seg-btn[data-lang="mr"]');
    await expect(page.locator("#btn-menu-new")).toContainText("नवीन खेळ");
    await expect(page.locator("#btn-throw-label")).toContainText("कवड्या टाका");

    // Switch to Hindi
    await page.click('#menu-lang-group .cb-seg-btn[data-lang="hi"]');
    await expect(page.locator("#btn-menu-new")).toContainText("नया खेल");
    await expect(page.locator("#btn-throw-label")).toContainText("कौड़ी फेंकें");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Survives corrupted localStorage safely without JS errors", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_chowka_bara_save_v1", "{corrupt-json");
      localStorage.setItem("gpg_chowka_bara_settings_v1", '{"language":"zz","lastPlayerCount":99}');
      localStorage.setItem("gpg_chowka_bara_stats_v1", '{"gamesPlayed":"NaN"}');
    });
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#menu-modal")).toBeVisible();
    await expect(page.locator("#resume-box")).toBeHidden();
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("How to Play, Settings (Custom Rules), and Statistics modals work", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-menu-how");
    await expect(page.locator("#rules-modal")).toBeVisible();
    await expect(page.locator("#rules-modal")).toContainText("Safe Squares");
    await page.click("#rules-ok-btn");

    await page.click("#btn-menu-settings");
    await expect(page.locator("#settings-modal")).toBeVisible();
    await page.click('#settings-profile-btns .cb-seg-btn[data-profile="custom"]');
    await page.check("#rule-inner-safe");
    await page.click("#settings-ok-btn");

    await page.click("#btn-menu-stats");
    await expect(page.locator("#stats-modal")).toBeVisible();
    await page.click("#stats-ok-btn");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
