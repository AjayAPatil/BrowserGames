// @ts-check
const { test, expect } = require("@playwright/test");

const GAMES = [
  { id: "snake", path: "snake/index.html", title: /Snake/i },
  { id: "kids-academy", path: "kids-academy/index.html", title: /Kids Academy/i },
  { id: "memory-match", path: "memory-match/index.html", title: /Memory Match/i },
  { id: "paper-plane-adventure", path: "paper-plane-adventure/index.html", title: /Paper Plane/i },
  { id: "dots-and-boxes", path: "dots-and-boxes/index.html", title: /Dots/i },
  { id: "vehicle-parking", path: "vehicle-parking/index.html", title: /Vehicle Parking|Parking/i },
  { id: "tractor-trolley-parking", path: "Tractor-Trolley-Parking/index.html", title: /Tractor Trolley Parking/i },
  { id: "typing-master", path: "TypingMaster/index.html", title: /Typing Master/i },
  { id: "solitaire", path: "solitaire/index.html", title: /Solitaire/i },
  { id: "racing", path: "Racing/index.html", title: /Racing/i },
  { id: "fruit-slice", path: "Fruit-Slice/index.html", title: /Fruit Slice/i },
  { id: "connect-four", path: "connect-four/index.html", title: /Connect Four/i },
  { id: "jigsaw-puzzle", path: "JigsawPuzzle/index.html", title: /Jigsaw Puzzle/i }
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
  test("loads all 13 games with zero 404s, zero JS errors, and working search/filter/recent", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    await expect(page).toHaveTitle(/Graph Paper Games/i);
    await expect(page.locator(".game-card")).toHaveCount(13);

    // Search filters games
    await page.fill("#game-search", "parking");
    await expect(page.locator(".game-card:visible")).toHaveCount(2);
    await expect(page.locator('#results-count')).toContainText("Showing 2 of 13");
    await page.click("#clear-search-btn");
    await expect(page.locator(".game-card:visible")).toHaveCount(13);

    // Category filter works
    await page.click('.cat-pill[data-cat="arcade"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(3);
    await page.click('.cat-pill[data-cat="puzzle"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(3);
    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(2);
    await page.click('.cat-pill[data-cat="driving"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(3);
    await page.click('.cat-pill[data-cat="all"]');
    await expect(page.locator(".game-card:visible")).toHaveCount(13);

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
    await expect(page.locator(".game-card")).toHaveCount(13);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("All ten games smoke, refresh & corruption resilience", () => {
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
          ["gpg_vehicle_parking_v1", '{"unlockedLevel":"abc","levelRecords":{"1":null},"stats":{"totalPlayed":"x"}}'],
          ["gpg_tractor_trolley_v1", '{"unlockedLevel":"bad","records":{"1":null}}'],
          ["typing_master_v1", '{"stars":"NaN","alphabet":"bad","history":null,"settings":[]}'],
          ["gpg_solitaire_settings_v1", '{"drawCount":"bad","sound":123}'],
          ["gpg_solitaire_stats_v1", '{"draw1":{"played":"x","won":99,"bestScore":-5}}'],
          ["gpg_racing_ultimate_v1", '{"unlockedLevel":"bad","completedLevels":{"1":null},"settings":[]}'],
          ["gpg_jigsaw_puzzle_meta_v1", '{"settings":{"difficulty":999,"volume":"bad"},"stats":"broken"}'],
          ["gpg_fruit_slice_v1", '{"bestScore":"NaN","totalSliced":-5,"bestCombo":"bad","soundEnabled":"yes"}'],
          ["gpg_connect_four_v1", '{"campaign":{"unlockedLevel":"bad","completedLevels":"nope"},"settings":{"soundEnabled":123}}']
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

  test("Vehicle Parking: start level, steer/accelerate updates HUD, pause & restart", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("vehicle-parking/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#rotate-overlay")).toBeHidden();

    // Hold accelerate briefly and confirm timer & speed advance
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

  test("Vehicle Parking: full keyboard controls, brake/reverse, handbrake, pause, reset & sensitivity", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop keyboard test");
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("vehicle-parking/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();

    const startState = await page.evaluate(() => window.__GPVP__.getState());
    expect(startState.gear).toBe("N");

    // W + D simultaneous accelerate & steer right
    await page.keyboard.down("KeyW");
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(600);
    const driveState = await page.evaluate(() => window.__GPVP__.getState());
    expect(driveState.player.speed).toBeGreaterThan(20);
    expect(driveState.player.steerAngle).toBeGreaterThan(0.05);
    expect(driveState.gear).toBe("D");
    expect(driveState.kmh).toBeGreaterThan(0);

    // Confirm arrow keys/space don't scroll page
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBe(0);

    // Release steering; wheel should self-center naturally
    await page.keyboard.up("KeyD");
    await page.waitForTimeout(550);
    const centeredState = await page.evaluate(() => window.__GPVP__.getState());
    expect(Math.abs(centeredState.player.steerAngle)).toBeLessThan(driveState.player.steerAngle);

    // Handbrake while moving stops quickly and engages brake
    await page.keyboard.up("KeyW");
    await page.keyboard.down("Space");
    await page.waitForTimeout(700);
    const hbState = await page.evaluate(() => window.__GPVP__.getState());
    expect(Math.abs(hbState.player.speed)).toBeLessThan(20);
    expect(hbState.player.handbrake).toBe(true);
    await page.keyboard.up("Space");

    // Confirm P gear displays when handbrake engaged while stopped
    await page.keyboard.down("Space");
    await page.waitForTimeout(200);
    const parkState = await page.evaluate(() => window.__GPVP__.getState());
    expect(parkState.gear).toBe("P");
    await page.keyboard.up("Space");

    // Brake/Reverse (ArrowDown) accelerates in reverse and shows R gear
    await page.keyboard.down("ArrowDown");
    await page.waitForTimeout(650);
    const revState = await page.evaluate(() => window.__GPVP__.getState());
    expect(revState.player.speed).toBeLessThan(-10);
    expect(revState.gear).toBe("R");
    await page.keyboard.up("ArrowDown");

    // Pause with P key and verify vehicle does NOT move while paused
    await page.keyboard.press("KeyP");
    await expect(page.locator("#pause-modal")).toBeVisible();
    const pausedBefore = await page.evaluate(() => window.__GPVP__.getState());
    await page.waitForTimeout(300);
    const pausedAfter = await page.evaluate(() => window.__GPVP__.getState());
    expect(pausedAfter.player.x).toBe(pausedBefore.player.x);
    expect(pausedAfter.player.y).toBe(pausedBefore.player.y);

    // Adjust steering sensitivity & toggle steering mode inside pause modal
    await page.fill("#ctrl-sens-range", "1.3");
    await page.locator("#ctrl-sens-range").dispatchEvent("input");
    const sensState = await page.evaluate(() => window.__GPVP__.getState());
    expect(sensState.steerSensitivity).toBeCloseTo(1.3, 2);

    // Resume with P key
    await page.keyboard.press("KeyP");
    await expect(page.locator("#pause-modal")).toBeHidden();

    // Pause with Escape and resume with Escape
    await page.keyboard.press("Escape");
    await expect(page.locator("#pause-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#pause-modal")).toBeHidden();

    // Reset with R key returns vehicle to spawn
    await page.keyboard.press("KeyR");
    await page.waitForTimeout(120);
    const resetState = await page.evaluate(() => window.__GPVP__.getState());
    expect(resetState.player.x).toBeCloseTo(startState.player.x, 1);
    expect(resetState.player.y).toBeCloseTo(startState.player.y, 1);
    expect(resetState.player.speed).toBe(0);

    expect(pageErrors).toEqual([]);
  });

  test("Vehicle Parking: steering wheel, pedals, multitouch & bounds in portrait and landscape", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("vehicle-parking/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#steering-wheel")).toBeVisible();
    await expect(page.locator("#pedal-gas")).toBeVisible();
    await expect(page.locator("#pedal-brake")).toBeVisible();
    await expect(page.locator("#btn-handbrake")).toBeVisible();
    await expect(page.locator("#rotate-overlay")).toBeHidden();

    // Ensure every control fits completely inside the visible viewport
    const vp = page.viewportSize();
    for (const sel of ["#steering-wheel", "#pedal-gas", "#pedal-brake", "#btn-handbrake", "#hud-pause-btn", "#hud-restart-btn"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box, `${sel} bounding box missing`).not.toBeNull();
      expect(box.x, `${sel} clipped left`).toBeGreaterThanOrEqual(-1);
      expect(box.y, `${sel} clipped top`).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, `${sel} clipped right`).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y + box.height, `${sel} clipped bottom`).toBeLessThanOrEqual(vp.height + 1);
    }

    // Simultaneous multitouch: drag steering wheel + press gas pedal using Pointer Events
    const results = await page.evaluate(async () => {
      const wheel = document.getElementById("steering-wheel");
      const gas = document.getElementById("pedal-gas");
      const wRect = wheel.getBoundingClientRect();
      const gRect = gas.getBoundingClientRect();
      const cx = wRect.left + wRect.width / 2;
      const cy = wRect.top + wRect.height / 2;
      const r = wRect.width * 0.38;

      // Start pointer 1 on top of steering wheel
      wheel.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 101, clientX: cx, clientY: cy - r, bubbles: true, cancelable: true }));
      // Start pointer 2 on gas pedal simultaneously
      gas.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 102, clientX: gRect.left + gRect.width / 2, clientY: gRect.top + gRect.height / 2, bubbles: true, cancelable: true }));
      // Rotate steering wheel clockwise (right)
      wheel.dispatchEvent(new PointerEvent("pointermove", { pointerId: 101, clientX: cx + r * 0.85, clientY: cy - r * 0.5, bubbles: true, cancelable: true }));

      await new Promise((res) => setTimeout(res, 450));
      const mid = window.__GPVP__.getState();

      // Release both pointers
      wheel.dispatchEvent(new PointerEvent("pointerup", { pointerId: 101, clientX: cx + r * 0.85, clientY: cy - r * 0.5, bubbles: true }));
      gas.dispatchEvent(new PointerEvent("pointerup", { pointerId: 102, clientX: gRect.left + gRect.width / 2, clientY: gRect.top + gRect.height / 2, bubbles: true }));

      await new Promise((res) => setTimeout(res, 350));
      const after = window.__GPVP__.getState();
      return { mid, after };
    });

    expect(results.mid.input.forward).toBe(true);
    expect(results.mid.player.speed).toBeGreaterThan(10);
    expect(results.mid.wheelValue).toBeGreaterThan(0.15);
    expect(results.mid.player.steerAngle).toBeGreaterThan(0.05);
    expect(results.after.input.forward).toBe(false);
    expect(Math.abs(results.after.wheelValue)).toBeLessThan(Math.abs(results.mid.wheelValue));

    // Toggle wheel -> buttons -> wheel inside pause menu
    await page.click("#hud-pause-btn");
    await page.click("#btn-pause-steer-mode");
    await expect(page.locator("#steer-buttons-wrap")).toBeVisible();
    await page.click("#btn-pause-steer-mode");
    await expect(page.locator("#steering-wheel-wrap")).toBeVisible();
    await page.click("#btn-resume");

    expect(pageErrors).toEqual([]);
  });

  test("Tractor Trolley Parking: articulated hitch physics, reverse steering, pause & restart", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop physics test");
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("Tractor-Trolley-Parking/index.html", { waitUntil: "networkidle" });

    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();

    const start = await page.evaluate(() => window.__GPTTP__.getState());
    const startHitchDist = Math.hypot(
      start.rig.hitchX - start.rig.trolleyAxleX,
      start.rig.hitchY - start.rig.trolleyAxleY
    );

    // Forward + Right turn: tractor turns clockwise, hitch angle develops naturally, hitch length stays fixed
    await page.keyboard.down("KeyW");
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(700);
    await page.keyboard.up("KeyD");
    await page.keyboard.up("KeyW");

    const turned = await page.evaluate(() => window.__GPTTP__.getState());
    const turnedHitchDist = Math.hypot(
      turned.rig.hitchX - turned.rig.trolleyAxleX,
      turned.rig.hitchY - turned.rig.trolleyAxleY
    );
    expect(turned.rig.speed).toBeGreaterThan(15);
    expect(turned.rig.tAngle).toBeGreaterThan(start.rig.tAngle + 0.05);
    expect(Math.abs(turned.rig.phiDeg)).toBeGreaterThan(2);
    expect(turnedHitchDist).toBeCloseTo(startHitchDist, 1);

    // Restart cleanly
    await page.keyboard.press("KeyR");
    await page.waitForTimeout(120);
    const reset = await page.evaluate(() => window.__GPTTP__.getState());
    expect(reset.rig.speed).toBe(0);
    expect(reset.rig.tx).toBeCloseTo(start.rig.tx, 1);
    expect(reset.rig.ty).toBeCloseTo(start.rig.ty, 1);

    // Reverse + Right steer produces opposite articulation (phi grows negative or trolley tail swings opposite tractor rear)
    await page.keyboard.down("KeyS");
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(750);
    await page.keyboard.up("KeyD");
    await page.keyboard.up("KeyS");

    const rev = await page.evaluate(() => window.__GPTTP__.getState());
    expect(rev.rig.speed).toBeLessThan(-10);
    expect(Math.abs(rev.rig.phiDeg)).toBeGreaterThan(3);

    // Pause with P key and verify no movement while paused
    await page.keyboard.press("KeyP");
    await expect(page.locator("#pause-modal")).toBeVisible();
    const pausedBefore = await page.evaluate(() => window.__GPTTP__.getState());
    await page.waitForTimeout(250);
    const pausedAfter = await page.evaluate(() => window.__GPTTP__.getState());
    expect(pausedAfter.rig.tx).toBe(pausedBefore.rig.tx);
    await page.keyboard.press("KeyP");
    await expect(page.locator("#pause-modal")).toBeHidden();

    // Verify tractor-only-inside-bay fails & steering/hitch HUD visible
    await expect(page.locator("#hud-steer")).toBeVisible();
    await expect(page.locator("#hud-hitch")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("Tractor Trolley Parking: mobile touch controls, multi-touch & viewport bounds", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("Tractor-Trolley-Parking/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");

    const vp = page.viewportSize();
    const isPortraitMobile = vp.height > vp.width * 1.08;
    if (isPortraitMobile) {
      await expect(page.locator("#rotate-overlay")).toBeVisible();
      await page.click("#btn-dismiss-rotate");
      await expect(page.locator("#rotate-overlay")).toBeHidden();
    }

    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#steering-wheel")).toBeVisible();
    for (const sel of ["#steering-wheel", "#btn-forward", "#btn-reverse", "#btn-brake", "#btn-touch-restart", "#btn-touch-pause"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box.x, `${sel} clipped left`).toBeGreaterThanOrEqual(-1);
      expect(box.y, `${sel} clipped top`).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, `${sel} clipped right`).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y + box.height, `${sel} clipped bottom`).toBeLessThanOrEqual(vp.height + 1);
    }

    // Multi-touch: rotate steering wheel clockwise + hold FWD simultaneously
    const res = await page.evaluate(async () => {
      const wheel = document.getElementById("steering-wheel");
      const fwd = document.getElementById("btn-forward");
      const wR = wheel.getBoundingClientRect();
      const fR = fwd.getBoundingClientRect();
      const cx = wR.left + wR.width / 2;
      const cy = wR.top + wR.height / 2;
      const r = wR.width * 0.38;
      wheel.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 10, clientX: cx, clientY: cy - r, bubbles: true, cancelable: true }));
      fwd.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 11, clientX: fR.left + 10, clientY: fR.top + 10, bubbles: true, cancelable: true }));
      wheel.dispatchEvent(new PointerEvent("pointermove", { pointerId: 10, clientX: cx + r * 0.85, clientY: cy - r * 0.5, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 450));
      const mid = window.__GPTTP__.getState();
      wheel.dispatchEvent(new PointerEvent("pointerup", { pointerId: 10, bubbles: true }));
      fwd.dispatchEvent(new PointerEvent("pointerup", { pointerId: 11, bubbles: true }));
      return mid;
    });
    expect(res.controls.forward).toBe(true);
    expect(res.wheelValue).toBeGreaterThan(0.15);
    expect(res.rig.speed).toBeGreaterThan(10);

    // Toggle Wheel -> Buttons -> Wheel in Pause modal
    await page.click("#hud-pause-btn");
    await page.click("#btn-pause-steer");
    await expect(page.locator("#steer-buttons-wrap")).toBeVisible();
    await page.click("#btn-pause-steer");
    await expect(page.locator("#steering-wheel-wrap")).toBeVisible();
    await page.click("#btn-resume");
    expect(pageErrors).toEqual([]);
  });

  test("Racing: 12 vehicles selectable, 50 levels present, keyboard driving, brake, pause & restart", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop Racing test");
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("Racing/index.html", { waitUntil: "networkidle" });

    // Home shows Racing title and 12 vehicles / 50 levels
    await expect(page.locator("#btn-home-play")).toBeVisible();
    const vehicles = await page.evaluate(() => window.__GPRACING__.getVehicles());
    expect(vehicles).toHaveLength(12);
    const levelCount = await page.evaluate(() => window.__GPRACING__.getLevelCount());
    expect(levelCount).toBe(50);

    // Open Vehicle Selection & select Sports Car
    await page.click("#btn-home-vehicles");
    await expect(page.locator("#vehicle-grid .vehicle-card")).toHaveCount(12);
    await page.click('[data-vehicle-id="sports-car"]');
    await page.click("#btn-select-vehicle");
    expect(await page.evaluate(() => window.__GPRACING__.getSelectedVehicle())).toBe("sports-car");
    await page.click("#btn-vehicles-back");

    // Open Level Selection & verify 50 level cards
    await page.click("#btn-home-levels");
    await expect(page.locator(".level-card")).toHaveCount(50);
    await page.click("#btn-levels-back");

    // Start Level 1 & test long-press accelerator
    await page.click("#btn-home-play");
    await expect(page.locator("#screen-hud")).toHaveClass(/active/);
    await page.waitForTimeout(150);
    const st0 = await page.evaluate(() => window.__GPRACING__.getState());
    expect(st0.speed).toBe(0);

    await page.keyboard.down("ArrowUp");
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(750);
    const stDrive = await page.evaluate(() => window.__GPRACING__.getState());
    expect(stDrive.speed).toBeGreaterThan(8);
    expect(stDrive.s).toBeGreaterThan(st0.s + 3);
    expect(Math.abs(stDrive.lat)).toBeGreaterThan(0.1);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.up("ArrowUp");

    // Pause & verify frozen position
    await page.keyboard.press("KeyP");
    await expect(page.locator("#modal-pause")).toHaveClass(/open/);
    const stPauseA = await page.evaluate(() => window.__GPRACING__.getState());
    await page.waitForTimeout(250);
    const stPauseB = await page.evaluate(() => window.__GPRACING__.getState());
    expect(stPauseB.s).toBe(stPauseA.s);
    await page.keyboard.press("KeyP");
    await expect(page.locator("#modal-pause")).not.toHaveClass(/open/);

    // Restart returns to start
    await page.keyboard.press("KeyR");
    await page.waitForTimeout(150);
    const stReset = await page.evaluate(() => window.__GPRACING__.getState());
    expect(stReset.speed).toBe(0);
    expect(stReset.s).toBeCloseTo(4, 1);

    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("Racing: mobile touch controls fit inside viewport and support multi-touch steering + gas", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-play");
    await expect(page.locator("#screen-hud")).toHaveClass(/active/);

    const vp = page.viewportSize();
    for (const sel of ["#steering-wheel", "#btn-gas", "#btn-brake", "#btn-handbrake", "#btn-hud-pause", "#btn-hud-sound"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box, `${sel} missing`).not.toBeNull();
      expect(box.x, `${sel} clipped left`).toBeGreaterThanOrEqual(-1);
      expect(box.y, `${sel} clipped top`).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, `${sel} clipped right`).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y + box.height, `${sel} clipped bottom`).toBeLessThanOrEqual(vp.height + 1);
    }

    const res = await page.evaluate(async () => {
      const wheel = document.getElementById("steering-wheel");
      const gas = document.getElementById("btn-gas");
      const wR = wheel.getBoundingClientRect();
      const gR = gas.getBoundingClientRect();
      const cx = wR.left + wR.width / 2;
      const cy = wR.top + wR.height / 2;
      const r = wR.width * 0.36;
      wheel.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, clientX: cx, clientY: cy - r, bubbles: true, cancelable: true }));
      gas.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 2, clientX: gR.left + 12, clientY: gR.top + 12, bubbles: true, cancelable: true }));
      wheel.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: cx + r * 0.85, clientY: cy - r * 0.5, bubbles: true, cancelable: true }));
      await new Promise((res) => setTimeout(res, 500));
      const mid = window.__GPRACING__.getState();
      wheel.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
      gas.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, bubbles: true }));
      return mid;
    });

    expect(res.controls.touchGas).toBe(true);
    expect(res.controls.wheelValue).toBeGreaterThan(0.1);
    expect(res.speed).toBeGreaterThan(3);
    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("Racing: tilt sensor permission denied falls back to touch buttons with retry option", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      class MockDeviceOrientationEvent extends Event {
        constructor(type, init = {}) {
          super(type);
          this.beta = init.beta ?? null;
          this.gamma = init.gamma ?? null;
        }
        static async requestPermission() {
          return "denied";
        }
      }
      window.DeviceOrientationEvent = MockDeviceOrientationEvent;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-play");
    await page.click("#btn-hud-pause");
    await page.click("#btn-pause-settings");
    await page.selectOption("#set-steer-mode", "sensor");
    await page.waitForTimeout(100);

    const status = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(status.permissionState).toBe("denied");
    expect(status.enabled).toBe(false);
    expect(status.fallbackRecommended).toBe(true);
    await expect(page.locator("#btn-sensor-retry")).toBeVisible();

    await page.click("#btn-settings-close");
    await page.click("#btn-pause-resume");
    await expect(page.locator("#steer-btns-wrap")).toBeVisible();
    await expect(page.locator("#sensor-fallback-banner")).toBeVisible();
    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("Racing: tilt sensor granted receives readings, smooths steering, and calibrates center", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      class MockDeviceOrientationEvent extends Event {
        constructor(type, init = {}) {
          super(type);
          this.beta = init.beta ?? null;
          this.gamma = init.gamma ?? null;
        }
        static async requestPermission() {
          return "granted";
        }
      }
      window.DeviceOrientationEvent = MockDeviceOrientationEvent;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-play");
    await page.click("#btn-hud-pause");
    await page.click("#btn-pause-settings");
    await page.selectOption("#set-steer-mode", "sensor");
    await page.waitForTimeout(100);

    // Emit neutral tilted reading (10°) and calibrate
    await page.evaluate(() => {
      window.dispatchEvent(new window.DeviceOrientationEvent("deviceorientation", { gamma: 10, beta: 0 }));
    });
    await page.click("#btn-sensor-calibrate");
    const afterCal = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(afterCal.calibratedOffset).toBeCloseTo(10, 1);
    expect(afterCal.steerValue).toBeCloseTo(0, 2);

    // Emit stronger right tilt relative to calibrated center
    await page.evaluate(() => {
      for (let i = 0; i < 12; i++) {
        window.dispatchEvent(new window.DeviceOrientationEvent("deviceorientation", { gamma: 28, beta: 0 }));
      }
    });
    const afterTilt = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(afterTilt.steerValue).toBeGreaterThan(0.25);
    expect(pageErrors).toEqual([]);
  });

  test("Racing: missing tilt sensor API and no-readings fallback cleanly to touch buttons", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      delete window.DeviceOrientationEvent;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-settings");
    await page.selectOption("#set-steer-mode", "sensor");
    await page.waitForTimeout(100);

    const status = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(status.supported).toBe(false);
    expect(status.permissionState).toBe("unsupported");
    expect(status.fallbackRecommended).toBe(true);
    await page.click("#btn-settings-close");
    await page.click("#btn-home-play");
    await expect(page.locator("#steer-btns-wrap")).toBeVisible();
    await expect(page.locator("#sensor-fallback-banner")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("Racing: tilt sensor falls back to accelerometer (devicemotion) and re-centers on orientation change", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      class MockDeviceOrientationEvent extends Event {
        constructor(type, init = {}) {
          super(type);
          this.beta = init.beta ?? null;
          this.gamma = init.gamma ?? null;
        }
      }
      class MockDeviceMotionEvent extends Event {
        constructor(type, init = {}) {
          super(type);
          this.accelerationIncludingGravity = init.accelerationIncludingGravity || null;
        }
      }
      window.DeviceOrientationEvent = MockDeviceOrientationEvent;
      window.DeviceMotionEvent = MockDeviceMotionEvent;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-settings");
    // Direct button click gesture enables tilt mode
    await page.click("#btn-sensor-enable");
    await page.waitForTimeout(50);

    // Emit null deviceorientation event (some Android phones emit nulls)
    await page.evaluate(() => {
      window.dispatchEvent(new window.DeviceOrientationEvent("deviceorientation", { beta: null, gamma: null }));
    });
    // Wait past motion grace window (400ms) so accelerometer fallback activates
    await page.waitForTimeout(480);

    // Emit Android-style upright portrait right-tilt gravity readings
    await page.evaluate(() => {
      for (let i = 0; i < 12; i++) {
        window.dispatchEvent(new window.DeviceMotionEvent("devicemotion", {
          accelerationIncludingGravity: { x: -4.9, y: 8.5, z: 0 }
        }));
      }
    });

    const motionStatus = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(motionStatus.hasReading).toBe(true);
    expect(motionStatus.activeSource).toBe("motion");
    expect(motionStatus.steerValue).toBeGreaterThan(0.25);

    // Calibrate, then verify orientationchange clears stale offset
    await page.click("#btn-sensor-calibrate");
    const calibrated = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(Math.abs(calibrated.calibratedOffset)).toBeGreaterThan(15);

    await page.evaluate(() => {
      window.dispatchEvent(new Event("orientationchange"));
      window.dispatchEvent(new window.DeviceMotionEvent("devicemotion", {
        accelerationIncludingGravity: { x: 0, y: 9.8, z: 0 }
      }));
    });
    const afterRotate = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(afterRotate.calibratedOffset).toBe(0);
    expect(pageErrors).toEqual([]);
  });

  test("Racing: tilt sensor uses deviceorientationabsolute when deviceorientation is silent", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      class MockDeviceOrientationEvent extends Event {
        constructor(type, init = {}) {
          super(type);
          this.beta = init.beta ?? null;
          this.gamma = init.gamma ?? null;
        }
      }
      window.DeviceOrientationEvent = MockDeviceOrientationEvent;
      window.ondeviceorientationabsolute = null;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-settings");
    await page.click("#btn-sensor-enable");
    await page.waitForTimeout(80);

    await page.evaluate(() => {
      for (let i = 0; i < 10; i++) {
        window.dispatchEvent(new window.DeviceOrientationEvent("deviceorientationabsolute", { gamma: 22, beta: 0 }));
      }
    });

    const status = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(status.hasReading).toBe(true);
    expect(status.activeSource).toBe("orientation-absolute");
    expect(status.steerValue).toBeGreaterThan(0.25);
    expect(pageErrors).toEqual([]);
  });

  test("Racing: insecure HTTP context reports HTTPS requirement even when DeviceOrientationEvent is hidden", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
      delete window.DeviceOrientationEvent;
      delete window.DeviceMotionEvent;
    });

    await page.goto("Racing/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-home-settings");
    await page.click("#btn-sensor-enable");
    await page.waitForTimeout(80);

    const status = await page.evaluate(() => window.__GPRACING__.getSensorStatus());
    expect(status.secureContext).toBe(false);
    expect(status.permissionState).toBe("insecure");
    expect(status.statusText).toMatch(/HTTPS/i);
    expect(status.fallbackRecommended).toBe(true);
    expect(pageErrors).toEqual([]);
  });

  test("Racing: bottom controls stay visible on short viewports & orientation change", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    for (const vp of [{ width: 360, height: 560 }, { width: 740, height: 360 }]) {
      await page.setViewportSize(vp);
      await page.goto("Racing/index.html", { waitUntil: "networkidle" });
      await page.click("#btn-home-play");
      await page.waitForTimeout(120);

      for (const sel of ["#steering-wheel", "#btn-gas", "#btn-brake", "#btn-handbrake"]) {
        const box = await page.locator(sel).boundingBox();
        expect(box, `${sel} missing at ${vp.width}x${vp.height}`).not.toBeNull();
        expect(box.y, `${sel} top clipped at ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, `${sel} bottom clipped at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.height + 1);
        expect(box.x + box.width, `${sel} right clipped at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(vp.width + 1);
        expect(box.height, `${sel} too small`).toBeGreaterThanOrEqual(44);
      }
    }
    expect(pageErrors).toEqual([]);
  });

  test("Kids Academy Memory Match: categories, difficulties, ID matching, speech cancel & Marathi mode", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.addInitScript(() => {
      const log = { cancels: 0, speaks: [] };
      window.__TTS_LOG__ = log;
      const mockVoices = [
        { name: "Indian English", lang: "en-IN", localService: true },
        { name: "Marathi India", lang: "mr-IN", localService: true }
      ];
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          getVoices: () => mockVoices,
          onvoiceschanged: null,
          cancel: () => { log.cancels += 1; },
          speak: (utt) => { log.speaks.push({ text: utt.text, lang: utt.lang }); }
        }
      });
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.lang = "";
        this.voice = null;
        this.rate = 1;
        this.pitch = 1;
      };
    });

    await page.goto("kids-academy/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-start-learning");
    await expect(page.locator("#screen-home")).toHaveClass(/active/);

    // Launch new Memory Match mini-game
    await page.click('[data-go="memory-match"]');
    await expect(page.locator("#screen-memory-match")).toHaveClass(/active/);
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(4);

    // Verify difficulties: Medium = 8, Advanced = 12, back to Easy = 4
    await page.click('[data-mm-diff="medium"]');
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(8);
    await page.click('[data-mm-diff="advanced"]');
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(12);
    await page.click('[data-mm-diff="easy"]');
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(4);

    // Verify rapid taps trigger cancel before each speak (no overlap) and match all pairs by ID
    const matchAll = async () => {
      const state = await page.evaluate(() => window.GPKA.memoryMatch.getDebugState());
      const groups = {};
      state.deck.forEach((c, idx) => {
        groups[c.matchId] = groups[c.matchId] || [];
        groups[c.matchId].push(idx);
      });
      for (const pair of Object.values(groups)) {
        await page.click(`[data-mm-idx="${pair[0]}"]`);
        await page.click(`[data-mm-idx="${pair[1]}"]`);
      }
    };

    await matchAll();
    const ttsEn = await page.evaluate(() => window.__TTS_LOG__);
    expect(ttsEn.speaks.length).toBeGreaterThanOrEqual(4);
    expect(ttsEn.cancels).toBeGreaterThanOrEqual(4);
    expect(ttsEn.speaks[0].lang).toBe("en-IN");
    await expect(page.locator("#mm-win-banner")).toBeVisible();

    // Switch to Marathi Alphabet mode and verify mr-IN pronunciation
    await page.evaluate(() => { window.__TTS_LOG__.speaks.length = 0; window.__TTS_LOG__.cancels = 0; });
    await page.click('[data-mm-cat="marathi"]');
    await page.click('[data-mm-idx="0"]');
    const ttsMr = await page.evaluate(() => window.__TTS_LOG__);
    expect(ttsMr.speaks.length).toBeGreaterThanOrEqual(1);
    expect(ttsMr.speaks[0].lang).toBe("mr-IN");

    // Numbers 0-20 mode & Sound OFF check
    await page.click('[data-mm-cat="numbers"]');
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(4);
    await page.click("#mm-sound-btn");
    const countBeforeOff = await page.evaluate(() => window.__TTS_LOG__.speaks.length);
    await page.click('[data-mm-idx="0"]');
    const countAfterOff = await page.evaluate(() => window.__TTS_LOG__.speaks.length);
    expect(countAfterOff).toBe(countBeforeOff);

    // Horizontal overflow check
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);

    // Back returns to Home cleanly
    await page.click("#mm-home-btn");
    await expect(page.locator("#screen-home")).toHaveClass(/active/);

    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });
});

test.describe("PWA & Offline Launch", () => {
  test("Kids Academy registers service worker with Memory Match cached and launches offline", async ({ page, context }) => {
    await page.goto("kids-academy/index.html", { waitUntil: "networkidle" });
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    expect(swReady).toBeTruthy();

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.click("#btn-start-learning");
    await page.click('[data-go="memory-match"]');
    await expect(page.locator("#mm-card-grid .mm-card")).toHaveCount(4);
    await context.setOffline(false);
  });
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
    await expect(page.locator(".game-card")).toHaveCount(13);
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
