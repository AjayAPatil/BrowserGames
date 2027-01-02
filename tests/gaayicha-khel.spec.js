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

test.describe("गायीचा खेळ (Gaayicha Khel) — UI, gameplay, responsive & offline", () => {
  test("Homepage card, Strategy filter, manifest shortcut & navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="gaayicha-khel"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toContainText("गायीचा खेळ");
    await expect(card.locator("h2")).toContainText("Gaayicha Khel");

    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("gaayicha-khel"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/gaayicha-khel\/index\.html/);
    await expect(page.locator("#setup-modal")).toBeVisible();
    await expect(page.locator(".gk-title")).toContainText("गायीचा खेळ");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Supports 2–6 players setup, Relaxed/Normal modes, sowing, piece conservation & save/resume", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("gaayicha-khel/index.html", { waitUntil: "networkidle" });

    // Reduce animations for snappy deterministic testing
    await page.check("#opt-reduce-anim");

    // Select 4 players & Relaxed Mode & custom name
    await page.click('.gk-count-btn[data-count="4"]');
    await page.click('.gk-mode-btn[data-mode="relaxed"]');
    await page.fill('input[data-player-name-idx="0"]', "Asha");
    await page.click("#btn-start-game");

    await expect(page.locator("#setup-modal")).toBeHidden();
    await expect(page.locator(".gk-pit")).toHaveCount(20);
    await expect(page.locator("#hud-board-count")).toHaveText("100");
    await expect(page.locator("#hud-collected-count")).toHaveText("0");
    await expect(page.locator("#hud-mode-badge")).toHaveText("Relaxed");
    await expect(page.locator("#turn-text")).toContainText("Asha");

    // Click Player 1 Box 1 (pos 0) — triggers relay sowing on initial all-5 board!
    await page.click('.gk-pit[data-pos="0"]');
    await expect(page.locator("#hud-turn-num")).toHaveText("2");

    // Verify conservation and relay lap execution in JS
    const stateCheck = await page.evaluate(() => {
      const s = window.GaayichaKhelApp.getState();
      return {
        conservation: window.GaayichaKhelLogic.validatePieceConservation(s),
        relayCount: s.lastMove ? s.lastMove.relayCount : 0
      };
    });
    expect(stateCheck.conservation.valid).toBe(true);
    expect(stateCheck.conservation.total).toBe(100);
    expect(stateCheck.relayCount).toBeGreaterThanOrEqual(1);

    // Clicking opponent pit (P1) when it is P2's turn must NOT advance turn
    await page.click('.gk-pit[data-pos="1"]', { force: true });
    await expect(page.locator("#hud-turn-num")).toHaveText("2");

    // Reload page and verify Resume Game restores Turn 2, 4 players & custom name
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#resume-box")).toBeVisible();
    await expect(page.locator("#resume-summary")).toContainText("4 Players");
    await expect(page.locator("#resume-summary")).toContainText("Turn 2");
    await page.click("#btn-resume-game");
    await expect(page.locator("#hud-turn-num")).toHaveText("2");
    await expect(page.locator('.gk-player-card[data-card-player="0"]')).toContainText("Asha");

    // Verify Slow animation speed is default and speed buttons work
    await page.click("#btn-menu");
    await expect(page.locator('.gk-speed-btn[data-speed="slow"]')).toHaveAttribute("aria-checked", "true");
    await page.click('.gk-speed-btn[data-speed="normal"]');
    await expect(page.locator('.gk-speed-btn[data-speed="normal"]')).toHaveAttribute("aria-checked", "true");
    await page.click("#setup-close-btn");

    // Rules modal opens & closes cleanly
    await page.click("#btn-rules");
    await expect(page.locator("#rules-modal")).toBeVisible();
    await expect(page.locator("#rules-modal")).toContainText("Relay Sowing");
    await expect(page.locator("#rules-modal")).toContainText("गाय नियम");
    await page.click("#rules-ok-btn");
    await expect(page.locator("#rules-modal")).toBeHidden();

    // No horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("All player counts (2, 3, 5, 6) render zero-overlap boards without horizontal scroll", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("gaayicha-khel/index.html", { waitUntil: "networkidle" });
    await page.check("#opt-reduce-anim");

    for (const count of [2, 3, 5, 6]) {
      if (count !== 2) {
        await page.click("#btn-menu");
        await expect(page.locator("#setup-modal")).toBeVisible();
      }
      await page.click(`.gk-count-btn[data-count="${count}"]`);
      await page.click("#btn-start-game");

      await expect(page.locator(".gk-pit")).toHaveCount(count * 5);
      await expect(page.locator("#hud-board-count")).toHaveText(String(count * 25));

      // Verify zero pairwise overlap among pit buttons
      const overlap = await page.evaluate(() => {
        const pits = Array.from(document.querySelectorAll(".gk-pit")).map((el) => {
          const r = el.getBoundingClientRect();
          return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.width / 2 };
        });
        for (let i = 0; i < pits.length; i++) {
          for (let j = i + 1; j < pits.length; j++) {
            const d = Math.hypot(pits[i].cx - pits[j].cx, pits[i].cy - pits[j].cy);
            if (d < pits[i].r + pits[j].r - 2) {
              return { i, j, d, sumR: pits[i].r + pits[j].r };
            }
          }
        }
        return null;
      });
      expect(overlap, `${count}P pits overlapped: ${JSON.stringify(overlap)}`).toBeNull();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${count}P horizontal overflow`).toBeLessThanOrEqual(2);
    }

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Solo vs Computer mode supports multiple CPU players and auto-plays computer turns", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("gaayicha-khel/index.html", { waitUntil: "networkidle" });
    await page.check("#opt-reduce-anim");

    // 4 players: Human vs 3 Computers!
    await page.click('.gk-count-btn[data-count="4"]');
    await page.click("#btn-preset-solo");
    await expect(page.locator("#ai-diff-row")).toBeVisible();
    await expect(page.locator('.gk-name-type-btn[data-player-type-idx="0"]')).toHaveText("Human");
    await expect(page.locator('.gk-name-type-btn[data-player-type-idx="1"]')).toHaveText("CPU");
    await expect(page.locator('.gk-name-type-btn[data-player-type-idx="2"]')).toHaveText("CPU");
    await expect(page.locator('.gk-name-type-btn[data-player-type-idx="3"]')).toHaveText("CPU");
    await page.click("#btn-start-game");

    // Scoreboard shows CPU badges for players 2..4
    await expect(page.locator(".gk-pc-cpu-tag")).toHaveCount(3);

    // Human plays Turn 1 -> Computers (P2, P3, P4) should automatically play back to Turn 5 (or game over)!
    await page.click('.gk-pit[data-pos="0"]');
    await page.waitForFunction(() => {
      const s = window.GaayichaKhelApp.getState();
      return s.turnNumber >= 5 || s.isGameOver;
    }, { timeout: 8000 });

    const check = await page.evaluate(() => {
      const s = window.GaayichaKhelApp.getState();
      return window.GaayichaKhelLogic.validatePieceConservation(s);
    });
    expect(check.valid).toBe(true);
    expect(check.total).toBe(100);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Survives corrupted LocalStorage cleanly", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_gaayicha_khel_save_v1", "{not-json");
      localStorage.setItem("gpg_gaayicha_khel_settings_v1", '{"lastPlayerCount":99,"soundEnabled":"bad"}');
    });
    await page.goto("gaayicha-khel/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#setup-modal")).toBeVisible();
    await expect(page.locator("#resume-box")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("Offline service worker caches essential assets", async ({ page, context }) => {
    const { errors } = attachWatchers(page);
    await page.goto("gaayicha-khel/index.html", { waitUntil: "networkidle" });

    // Wait briefly for SW registration & activation
    await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return;
      await navigator.serviceWorker.ready;
    });

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".gk-title")).toContainText("गायीचा खेळ");
    await expect(page.locator("#setup-modal")).toBeVisible();
    await context.setOffline(false);

    expect(errors).toEqual([]);
  });
});
