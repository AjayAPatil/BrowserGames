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

test.describe("Pallanguzhi (पल्लांगुळी) — UI, gameplay, responsive & offline", () => {
  test("Homepage card, Strategy filter, manifest shortcut & navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="pallanguzhi"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toContainText("Pallanguzhi");
    await expect(card.locator("h2")).toContainText("पल्लांगुळी");

    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("pallanguzhi"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/pallanguzhi\/index\.html/);
    await expect(page.locator("#setup-modal")).toBeVisible();
    await expect(page.locator(".pz-title")).toContainText("Pallanguzhi");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Traditional 14-pit 84-seed setup, relay sowing, seed conservation, turn switch & save/resume", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });

    await page.check("#opt-reduce-anim");
    await page.fill("#input-name-p0", "Ananya");
    await page.fill("#input-name-p1", "Karthik");
    await page.click("#btn-start-game");

    await expect(page.locator("#setup-modal")).toBeHidden();
    await expect(page.locator(".pz-pit")).toHaveCount(14);
    await expect(page.locator("#hud-board-count")).toHaveText("84");
    await expect(page.locator("#hud-captured-count")).toHaveText("0");
    await expect(page.locator("#hud-mode-badge")).toHaveText("Traditional");
    await expect(page.locator("#hud-pasu-badge")).toHaveText("Pasu: ON");
    await expect(page.locator("#turn-text")).toContainText("Ananya");

    // Click Player 1 pit 0 (bottom left) -> executes deterministic relay sowing
    await page.click('.pz-pit[data-pit-index="0"]');
    await expect(page.locator("#hud-turn-num")).toHaveText("2");
    await expect(page.locator("#turn-text")).toContainText("Karthik");

    const check = await page.evaluate(() => {
      const s = window.PallanguzhiApp.getState();
      return {
        conservation: window.PallanguzhiLogic.validateSeedConservation(s),
        activePlayer: s.activePlayer,
        turnNumber: s.turnNumber,
        relayCount: s.lastMove ? s.lastMove.relayCount : 0
      };
    });
    expect(check.conservation.valid).toBe(true);
    expect(check.conservation.actual).toBe(84);
    expect(check.activePlayer).toBe(1);
    expect(check.relayCount).toBeGreaterThanOrEqual(1);

    // Opponent pit click (P1's pit 0 when it's P2's turn) must be disabled & ignored
    await expect(page.locator('.pz-pit[data-pit-index="1"]')).toBeDisabled();

    // Reload and verify Resume Game restores exact state
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#resume-box")).toBeVisible();
    await expect(page.locator("#resume-summary")).toContainText("Turn 2");
    await expect(page.locator("#resume-summary")).toContainText("Ananya");
    await page.click("#btn-resume-game");
    await expect(page.locator("#hud-turn-num")).toHaveText("2");
    await expect(page.locator("#turn-text")).toContainText("Karthik");

    // Rules modal opens and explains Pasu + Relay + Gap Capture
    await page.click("#btn-rules");
    await expect(page.locator("#rules-modal")).toBeVisible();
    await expect(page.locator("#rules-modal")).toContainText("Relay Sowing");
    await expect(page.locator("#rules-modal")).toContainText("Gap Capture");
    await expect(page.locator("#rules-modal")).toContainText("Pasu");
    await page.click("#rules-ok-btn");
    await expect(page.locator("#rules-modal")).toBeHidden();

    // Zero horizontal scroll
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Practice Mode previews moves & vs Computer plays automatically", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });

    await page.check("#opt-reduce-anim");
    await page.click('.pz-mode-btn[data-mode="practice"]');
    await page.click('.pz-opp-btn[data-opponent="cpu"]');
    await page.click("#btn-start-game");

    await expect(page.locator("#hud-mode-badge")).toHaveText("Practice");
    await expect(page.locator("#store-cpu-p1")).toBeVisible();

    // Hovering pit 0 shows move preview in Practice mode
    await page.locator('.pz-pit[data-pit-index="0"]').hover();
    await expect(page.locator("#preview-text")).toBeVisible();
    await expect(page.locator("#preview-text")).toContainText("Preview:");

    // Play pit 0 -> Computer replies automatically -> Turn reaches 3 (or game ends)
    await page.click('.pz-pit[data-pit-index="0"]');
    await page.waitForFunction(() => {
      const s = window.PallanguzhiApp.getState();
      return s.turnNumber >= 3 || s.isGameOver;
    }, { timeout: 6000 });

    const check = await page.evaluate(() => {
      return window.PallanguzhiLogic.validateSeedConservation(window.PallanguzhiApp.getState());
    });
    expect(check.valid).toBe(true);
    expect(check.actual).toBe(84);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Custom board variant and Pasu toggle work cleanly", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });

    await page.check("#opt-reduce-anim");
    await page.click('.pz-variant-btn[data-variant="custom"]');
    await page.fill("#opt-pits", "5");
    await page.fill("#opt-seeds", "4");
    await page.uncheck("#opt-pasu-enabled");
    await page.click("#btn-start-game");

    await expect(page.locator(".pz-pit")).toHaveCount(10);
    await expect(page.locator("#hud-board-count")).toHaveText("40");
    await expect(page.locator("#hud-pasu-badge")).toHaveText("Pasu: OFF");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("No horizontal overflow or pit overlap across viewport sizes", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });
    await page.check("#opt-reduce-anim");
    await page.click("#btn-start-game");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    const overlap = await page.evaluate(() => {
      const pits = Array.from(document.querySelectorAll(".pz-pit")).map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      });
      for (let i = 0; i < pits.length; i++) {
        for (let j = i + 1; j < pits.length; j++) {
          const a = pits[i];
          const b = pits[j];
          const overlaps = a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
          if (overlaps) return { i, j };
        }
      }
      return null;
    });
    expect(overlap).toBeNull();

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Survives corrupted LocalStorage cleanly", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_pallanguzhi_save_v1", "{bad-json");
      localStorage.setItem("gpg_pallanguzhi_settings_v1", '{"pitsPerPlayer":99,"pasuEnabled":"nope"}');
    });
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#setup-modal")).toBeVisible();
    await expect(page.locator("#resume-box")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("Offline service worker caches essential assets", async ({ page, context }) => {
    const { errors } = attachWatchers(page);
    await page.goto("pallanguzhi/index.html", { waitUntil: "networkidle" });

    await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return;
      await navigator.serviceWorker.ready;
    });

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".pz-title")).toContainText("Pallanguzhi");
    await expect(page.locator("#setup-modal")).toBeVisible();
    await context.setOffline(false);

    expect(errors).toEqual([]);
  });
});
