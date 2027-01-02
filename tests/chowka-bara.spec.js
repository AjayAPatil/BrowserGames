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

test.describe("चौका बारा (Chowka Bara) v2 — 5×5 & 7×7, Rules, Local Multiplayer & Offline", () => {
  test("Homepage card, Strategy filter, manifest shortcut & navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="chowka-bara"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toContainText("Chowka Bara");
    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("chowka-bara"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/chowka-bara\/index\.html/);
    await expect(page.locator("#menu-modal")).toBeVisible();
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Extended 7×7 board selection, entry, save & resume preserve 7×7", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-menu-settings");
    await page.uncheck("#opt-anim");
    await page.click("#settings-ok-btn");

    await page.click("#btn-menu-new");
    await page.click('#setup-board-picker .cb-board-option[data-variant="7x7"]');
    await page.click('#setup-mode-grid .cb-choice-card[data-mode="pvp2"]');
    await page.click("#btn-start-match");

    await expect(page.locator("#hud-board-badge")).toHaveText("7×7");
    await expect(page.locator("#cb-board-svg")).toHaveAttribute("data-board-variant", "7x7");

    // Any throw (e.g. 2) enters immediately on 7×7 without waiting
    await page.evaluate(() => window.ChowkaBaraApp.applyForcedThrow([1, 1, 0, 0]));
    await expect(page.locator("#roll-value-display")).toHaveText("2");
    await page.locator('.cb-token.is-legal[data-seat="0"][data-token-index="0"]').click();
    await page.waitForTimeout(100);

    const after = await page.evaluate(() => ({
      variant: window.ChowkaBaraApp.getState().boardVariant,
      pos: window.ChowkaBaraApp.getState().players[0].tokens[0],
      turnIdx: window.ChowkaBaraApp.getState().currentTurnIndex
    }));
    expect(after.variant).toBe("7x7");
    expect(after.pos).toBe(0);
    expect(after.turnIdx).toBe(1);

    // Reload and verify Continue Game restores exact 7×7 board
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#resume-summary")).toContainText("7×7");
    await page.click("#btn-continue-game");
    await expect(page.locator("#cb-board-svg")).toHaveAttribute("data-board-variant", "7x7");
    await expect(page.locator("#hud-board-badge")).toHaveText("7×7");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("3-player local multiplayer with custom names & Pass the Device handoff", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-menu-settings");
    await page.uncheck("#opt-anim");
    await page.click("#settings-ok-btn");

    await page.click("#btn-menu-new");
    await page.click('#setup-mode-grid .cb-choice-card[data-mode="pvp3"]');
    await page.fill('.cb-name-input[data-seat="0"]', "Aarav");
    await page.fill('.cb-name-input[data-seat="1"]', "Meera");
    await page.fill('.cb-name-input[data-seat="2"]', "Kabir");
    await page.check("#setup-pass-device");
    await page.click("#btn-start-match");

    await expect(page.locator(".cb-player-card")).toHaveCount(3);
    await expect(page.locator("#turn-player-text")).toContainText("Aarav");

    await page.evaluate(() => window.ChowkaBaraApp.applyForcedThrow([1, 0, 0, 0]));
    await page.locator('.cb-token.is-legal[data-seat="0"][data-token-index="0"]').click();
    await expect(page.locator("#pass-device-modal")).toBeVisible();
    await expect(page.locator("#pass-device-title")).toContainText("Meera");

    await page.click("#btn-pass-continue");
    await expect(page.locator("#pass-device-modal")).toBeHidden();
    await expect(page.locator("#turn-player-text")).toContainText("Meera");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("v1 legacy 5×5 save migrates safely as 5×5 (never loads as 7×7)", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.addInitScript(() => {
      const legacy = {
        version: 1,
        savedAt: Date.now(),
        state: {
          version: 1,
          mode: "pvp2",
          playerCount: 2,
          aiDifficulty: "medium",
          rules: { profile: "classic", entryRequirement: "any" },
          players: [
            { seatId: 0, colorKey: "red", type: "human", tokens: [5, -1, -1, -1], captures: 0, throws: 2 },
            { seatId: 2, colorKey: "yellow", type: "human", tokens: [3, -1, -1, -1], captures: 0, throws: 2 }
          ],
          currentTurnIndex: 1,
          turnNumber: 4,
          phase: "READY_TO_THROW",
          pendingRoll: null,
          extraThrowsRemaining: 0,
          winnerSeatId: null,
          startedAt: Date.now() - 5000,
          elapsedMs: 5000,
          totalThrows: 4,
          totalCaptures: 0
        }
      };
      localStorage.setItem("gpg_chowka_bara_save_v1", JSON.stringify(legacy));
    });
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#resume-box")).toBeVisible();
    await expect(page.locator("#resume-summary")).toContainText("5×5");
    await page.click("#btn-continue-game");
    const restored = await page.evaluate(() => ({
      variant: window.ChowkaBaraApp.getState().boardVariant,
      pos: window.ChowkaBaraApp.getState().players[0].tokens[0]
    }));
    expect(restored.variant).toBe("5x5");
    expect(restored.pos).toBe(5);
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Rule presets, 5-shell custom tray, Reset Defaults & Marathi/Hindi i18n", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-menu-settings");
    await page.click('#settings-profile-btns .cb-seg-btn[data-profile="easy"]');
    await expect(page.locator("#settings-preset-desc")).toContainText("Beginner");

    await page.click('#settings-profile-btns .cb-seg-btn[data-profile="custom"]');
    await page.selectOption("#rule-shell-count", "5");
    await page.click("#settings-ok-btn");

    await page.click("#btn-menu-new");
    await page.click("#btn-start-match");
    await expect(page.locator(".cb-shell")).toHaveCount(5);

    await page.click("#btn-menu");
    await page.click("#btn-menu-settings");
    await page.click("#btn-reset-rules");
    await page.click("#settings-ok-btn");

    await page.click('#menu-lang-group .cb-seg-btn[data-lang="mr"]');
    await expect(page.locator("#btn-menu-new")).toContainText("नवीन खेळ");
    await page.click('#menu-lang-group .cb-seg-btn[data-lang="hi"]');
    await expect(page.locator("#btn-menu-new")).toContainText("नया खेल");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Survives corrupted localStorage safely without JS errors", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_chowka_bara_save_v1", "{corrupt-json");
      localStorage.setItem("gpg_chowka_bara_settings_v1", '{"language":"zz","lastBoardVariant":"9x9"}');
      localStorage.setItem("gpg_chowka_bara_stats_v1", '{"gamesPlayed":"NaN","byPlayer":[]}');
    });
    await page.goto("chowka-bara/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#menu-modal")).toBeVisible();
    await expect(page.locator("#resume-box")).toBeHidden();
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
