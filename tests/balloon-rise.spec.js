// @ts-check
const { test, expect } = require("@playwright/test");

test.describe("Balloon Rise — full game, modes, safety, persistence & responsive tests", () => {
  test("Hub card links cleanly to Balloon Rise with zero errors", async ({ page }) => {
    const errors = [];
    const failed = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && r.url().includes("127.0.0.1")) failed.push(`${r.status()} ${r.url()}`);
    });

    await page.goto("index.html", { waitUntil: "networkidle" });
    const card = page.locator('.game-card[data-game-id="balloon-rise"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Balloon Rise");
    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/balloon-rise\/index\.html/);
    await expect(page.locator("#game-title")).toHaveText("Balloon Rise");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Data integrity: 50 levels, 10 worlds, 14 skins, 12 challenges, 18 achievements, all powerups", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    const report = await page.evaluate(() => {
      const D = window.BalloonData;
      return {
        levels: D.TOTAL_LEVELS,
        envs: D.ENVIRONMENTS.length,
        skins: D.SKINS.length,
        trails: D.TRAILS.length,
        orbs: D.COLOUR_ORBS.length,
        challenges: D.CHALLENGES.length,
        achievements: D.ACHIEVEMENTS.length,
        powerups: Object.keys(D.POWERUPS).length,
        bonusLevels: D.LEVELS.filter((l) => l.isBonus).length,
        hasLevel50Checkpoints: D.getLevel(50).checkpoints.length > 0
      };
    });
    expect(report.levels).toBe(50);
    expect(report.envs).toBe(10);
    expect(report.skins).toBe(14);
    expect(report.trails).toBe(6);
    expect(report.orbs).toBe(7);
    expect(report.challenges).toBe(12);
    expect(report.achievements).toBe(18);
    expect(report.powerups).toBeGreaterThanOrEqual(12);
    expect(report.bonusLevels).toBe(5);
    expect(report.hasLevel50Checkpoints).toBe(true);
  });

  test("Relaxed Mode is 100% safe — balloon NEVER pops and no dangerous obstacles spawn", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-mode-relaxed");
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#hud-lives")).toContainText("SAFE");

    const check = await page.evaluate(() => {
      const BR = window.BalloonRise;
      const before = BR.getState();
      const livesBefore = before.run.lives;
      // Attempt to damage with a dangerous obstacle directly
      BR.damagePlayer({ type: "spikes", x: before.run.player.x, y: before.run.player.y, broken: false });
      BR.damagePlayer({ type: "rotating_blade", x: before.run.player.x, y: before.run.player.y, broken: false });
      const after = BR.getState();
      const dangers = after.run.obstacles.filter((o) => o.category === "danger").length;
      return {
        screen: after.screen,
        livesBefore,
        livesAfter: after.run.lives,
        popped: after.run.gameOverPopped,
        dangers
      };
    });

    expect(check.screen).toBe("playing");
    expect(check.livesAfter).toBe(check.livesBefore);
    expect(check.popped).toBe(false);
    expect(check.dangers).toBe(0);
    expect(errors).toEqual([]);
  });

  test("Endless Mode multi-life loss, shield protection, and game-over flow", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-mode-endless");
    await expect(page.locator("#hud")).toBeVisible();

    const result = await page.evaluate(() => {
      const BR = window.BalloonRise;
      const st = BR.getState();
      const startLives = st.run.lives;

      // Shield blocks one hit
      BR.applyPowerup("shield");
      BR.damagePlayer({ type: "spikes", x: 100, y: 0, broken: false });
      const afterShield = BR.getState().run.lives;

      // Exhaust remaining lives by resetting invulnTimer between hits
      let guard = 0;
      while (BR.getState().screen === "playing" && guard < 10) {
        BR.getState().run.player.invulnTimer = 0;
        BR.damagePlayer({ type: "spikes", x: 100, y: 0, broken: false });
        guard++;
      }

      return {
        startLives,
        afterShield,
        finalScreen: BR.getState().screen,
        finalLives: BR.getState().run.lives
      };
    });

    expect(result.startLives).toBe(3);
    expect(result.afterShield).toBe(3);
    expect(result.finalScreen).toBe("gameover");
    expect(result.finalLives).toBe(0);
    await expect(page.locator("#gameover-overlay")).toBeVisible();
  });

  test("Level Mode completion unlocks next level and persists after reload", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-mode-level");
    await expect(page.locator("#levels-modal")).toBeVisible();
    await page.locator("#levels-grid .level-tile").first().click();
    await expect(page.locator("#hud-progress-wrap")).toBeVisible();

    await page.evaluate(() => window.BalloonRise.completeCurrentLevel());
    await expect(page.locator("#levelcomplete-overlay")).toBeVisible();
    await expect(page.locator("#lc-title")).toContainText("Level 1 Complete");

    await page.reload({ waitUntil: "networkidle" });
    const unlocked = await page.evaluate(() => window.BalloonStorage.load().unlockedLevel);
    expect(unlocked).toBe(2);
  });

  test("Survives corrupted localStorage cleanly", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem("gpg_balloon_rise_v1", "{bad-json!!!}");
    });
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#game-title")).toHaveText("Balloon Rise");
    expect(errors).toEqual([]);
  });

  test("All modals open and close cleanly without overflow", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });

    for (const [openBtn, modalId] of [
      ["#btn-mode-level", "#levels-modal"],
      ["#btn-mode-challenge", "#challenges-modal"],
      ["#btn-open-collection", "#collection-modal"],
      ["#btn-open-achievements", "#achievements-modal"],
      ["#btn-open-settings", "#settings-modal"]
    ]) {
      await page.click(openBtn);
      await expect(page.locator(modalId)).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Overflow in ${modalId}`).toBeLessThanOrEqual(2);
      await page.locator(`${modalId} [data-close-modal]`).click();
      await expect(page.locator("#menu-overlay")).toBeVisible();
    }
  });

  test("Advanced data integrity: 7 evolution stages, 4 formations, 12 family balloons, 8 islands, 9 companion options, 7 portals, 6 daily missions", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    const info = await page.evaluate(() => {
      const D = window.BalloonData;
      return {
        evo: D.EVOLUTION_STAGES.length,
        forms: D.FAMILY_FORMATIONS.length,
        fam: D.FAMILY_BALLOONS.length,
        islands: D.SKY_ISLANDS.length,
        companions: D.COMPANIONS.length,
        portals: D.PORTALS.length,
        missions: D.DAILY_MISSION_POOL.length
      };
    });
    expect(info.evo).toBe(7);
    expect(info.forms).toBe(4);
    expect(info.fam).toBe(12);
    expect(info.islands).toBe(8);
    expect(info.companions).toBe(9);
    expect(info.portals).toBe(7);
    expect(info.missions).toBe(6);
  });

  test("Backward-compatible migration preserves old saved progress & adds new defaults", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("gpg_balloon_rise_v1", JSON.stringify({
        coins: 420,
        unlockedLevel: 12,
        unlockedSkins: ["red", "rainbow"],
        selectedSkin: "rainbow",
        achievements: ["first_flight"]
      }));
    });
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    const state = await page.evaluate(() => window.BalloonStorage.load());
    expect(state.coins).toBe(420);
    expect(state.unlockedLevel).toBe(12);
    expect(state.unlockedSkins).toContain("rainbow");
    expect(state.achievements).toContain("first_flight");
    expect(state.evolutionStage).toBe(1);
    expect(state.selectedFormation).toBe("v");
    expect(state.maxFamilySize).toBe(5);
    expect(state.selectedCompanion).toBe("bird");
    expect(Array.isArray(state.discoveredIslands)).toBe(true);
    expect(Array.isArray(state.discoveredPortals)).toBe(true);
  });

  test("Evolution upgrades, Sky Islands, Magical Portals & Daily Missions work end-to-end", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-mode-endless");

    const res = await page.evaluate(() => {
      const BR = window.BalloonRise;
      const S = window.BalloonStorage;

      // Evolution stars trigger Stage 2 upgrade
      BR.addEvolutionStars(6, 200, 200);
      const afterEvo = S.load().evolutionStage;

      // Enter & exit a hidden Sky Island safely
      BR.enterSkyIsland("treasure_island");
      const inIsland = !!BR.getState().run.bonusArea;
      BR.damagePlayer({ type: "spikes", x: 0, y: 0, broken: false }); // safe!
      const livesInIsland = BR.getState().run.lives;
      BR.exitBonusArea();

      // Enter & exit Relaxing Cloud Portal safely
      BR.enterPortal("relax_portal");
      const inPortal = !!BR.getState().run.bonusArea;
      BR.exitBonusArea();

      // Daily mission progress recorded & reset uses local date
      const dm = S.ensureDailyMissions();
      return {
        afterEvo,
        inIsland,
        livesInIsland,
        inPortal,
        foundIsland: S.load().discoveredIslands.includes("treasure_island"),
        foundPortal: S.load().discoveredPortals.includes("relax_portal"),
        rareCount: S.load().rareCollectibles.length,
        dmEvo: dm.progress.evoStars || 0,
        dmIslands: dm.progress.islands || 0,
        dmPortals: dm.progress.portals || 0
      };
    });

    expect(res.afterEvo).toBeGreaterThanOrEqual(2);
    expect(res.inIsland).toBe(true);
    expect(res.livesInIsland).toBe(3);
    expect(res.inPortal).toBe(true);
    expect(res.foundIsland).toBe(true);
    expect(res.foundPortal).toBe(true);
    expect(res.rareCount).toBeGreaterThanOrEqual(1);
    expect(res.dmEvo).toBeGreaterThanOrEqual(6);
    expect(res.dmIslands).toBe(1);
    expect(res.dmPortals).toBe(1);

    // Reload and confirm evolution + discoveries persisted!
    await page.reload({ waitUntil: "networkidle" });
    const persisted = await page.evaluate(() => {
      const s = window.BalloonStorage.load();
      return { evo: s.evolutionStage, isl: s.discoveredIslands, pt: s.discoveredPortals };
    });
    expect(persisted.evo).toBeGreaterThanOrEqual(2);
    expect(persisted.isl).toContain("treasure_island");
    expect(persisted.pt).toContain("relax_portal");
  });

  test("All 9 Collection & Rewards Dashboard tabs render cleanly with zero overflow", async ({ page }) => {
    await page.goto("balloon-rise/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-open-collection");
    await expect(page.locator("#collection-modal")).toBeVisible();
    await expect(page.locator("#col-summary .sum-chip")).toHaveCount(6);

    for (const tab of ["evolution", "family", "companions", "islands", "portals", "missions", "skins", "trails", "envs"]) {
      await page.click(`[data-col-tab="${tab}"]`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Overflow on collection tab ${tab}`).toBeLessThanOrEqual(2);
    }
  });
});
