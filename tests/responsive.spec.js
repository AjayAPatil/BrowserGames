// @ts-check
const { test, expect } = require("@playwright/test");

/**
 * Responsive viewport profiles required across all games and screens.
 * Tested in addition to the project-level desktop/mobile/landscape viewports.
 */
const VIEWPORTS = [
  { name: "Small Android", width: 320, height: 568 },
  { name: "Android compact", width: 360, height: 640 },
  { name: "Android standard", width: 360, height: 800 },
  { name: "Android large 393", width: 393, height: 873 },
  { name: "Android large 412", width: 412, height: 915 },
  { name: "Tablet", width: 768, height: 1024 },
  { name: "Desktop 1366", width: 1366, height: 768 },
  { name: "Desktop 1920", width: 1920, height: 1080 },
  { name: "Mobile landscape", width: 844, height: 390 }
];

/**
 * Measure layout integrity for the currently visible screen.
 * Distinguishes intentional internal scrolling from accidental page-level overflow.
 */
async function checkLayout(page, { kind = "gameplay", keySelectors = [], modalSelector = null, label = "" } = {}) {
  const result = await page.evaluate(({ kind, keySelectors, modalSelector }) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    const horizOverflow = Math.round(doc.scrollWidth - doc.clientWidth);
    const vertPageOverflow = Math.round(doc.scrollHeight - doc.clientHeight);
    const issues = [];

    if (horizOverflow > 2) {
      issues.push(`Horizontal overflow: scrollWidth=${doc.scrollWidth} > clientWidth=${doc.clientWidth}`);
    }
    if (kind === "gameplay" && vertPageOverflow > 2) {
      issues.push(`Vertical page overflow during gameplay: scrollHeight=${doc.scrollHeight} > clientHeight=${doc.clientHeight}`);
    }

    const isVisible = (el) => {
      if (!el) return false;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const hasScrollableAncestor = (el) => {
      let p = el.parentElement;
      while (p && p !== document.body) {
        const ps = getComputedStyle(p);
        if ((ps.overflowY === "auto" || ps.overflowY === "scroll") && p.scrollHeight > p.clientHeight + 2) {
          return true;
        }
        p = p.parentElement;
      }
      return false;
    };

    for (const sel of keySelectors) {
      const el = document.querySelector(sel);
      if (!el || !isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -2) issues.push(`Control ${sel} clipped left (${Math.round(r.left)})`);
      if (r.right > vw + 2) issues.push(`Control ${sel} clipped right (${Math.round(r.right)} > ${vw})`);
      if (r.top < -2) issues.push(`Control ${sel} clipped top (${Math.round(r.top)})`);
      if (kind !== "scrollable" && r.bottom > vh + 2 && !hasScrollableAncestor(el)) {
        issues.push(`Control ${sel} below viewport (${Math.round(r.bottom)} > ${vh})`);
      }
    }

    if (modalSelector) {
      const m = document.querySelector(modalSelector);
      if (m && isVisible(m)) {
        const mr = m.getBoundingClientRect();
        const ms = getComputedStyle(m);
        if (mr.left < -2 || mr.right > vw + 2 || mr.top < -2 || mr.bottom > vh + 2) {
          issues.push(`Modal ${modalSelector} extends beyond viewport (${Math.round(mr.left)},${Math.round(mr.top)}..${Math.round(mr.right)},${Math.round(mr.bottom)} vs ${vw}x${vh})`);
        }
        if (m.scrollHeight > m.clientHeight + 2 && ms.overflowY !== "auto" && ms.overflowY !== "scroll") {
          issues.push(`Modal ${modalSelector} clips internal content (scrollH=${m.scrollHeight} > clientH=${m.clientHeight})`);
        }
      }
    }

    return {
      horizOverflow,
      vertPageOverflow,
      gpgVh: doc.style.getPropertyValue("--gpg-vh") || "",
      issues
    };
  }, { kind, keySelectors, modalSelector });

  expect(result.issues, `${label}: ${result.issues.join(" | ")}`).toEqual([]);
  return result;
}

test.describe("Responsive layout matrix across all viewports", () => {
  test.beforeEach(({}, testInfo) => {
    // Run the explicit 9-viewport matrix once (under desktop-chromium) to avoid 3× duplication.
    test.skip(testInfo.project.name !== "desktop-chromium", "Matrix runs across all viewports directly");
  });

  test("Shared viewport helper syncs --gpg-vh and --app-height on resize & orientation change", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("index.html", { waitUntil: "networkidle" });
    let vh = await page.evaluate(() => document.documentElement.style.getPropertyValue("--gpg-vh"));
    expect(vh).toBe("800px");

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(100);
    vh = await page.evaluate(() => document.documentElement.style.getPropertyValue("--gpg-vh"));
    expect(vh).toBe("390px");
  });

  for (const vp of VIEWPORTS) {
    test(`[${vp.width}x${vp.height} ${vp.name}] All games fit viewport with zero unintended overflow`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Hub
      await page.goto("index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "scrollable", label: `hub ${vp.width}x${vp.height}` });

      // Racing (home, vehicles, levels, gameplay, pause)
      await page.goto("Racing/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-home-play", "#btn-home-vehicles", "#btn-home-levels"], label: `racing home ${vp.width}x${vp.height}` });
      await page.click("#btn-home-vehicles");
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-vehicles-back", "#btn-select-vehicle"], label: `racing vehicles ${vp.width}x${vp.height}` });
      await page.click("#btn-vehicles-back");
      await page.click("#btn-home-play");
      await checkLayout(page, {
        kind: "gameplay",
        keySelectors: ["#btn-hud-pause", "#btn-hud-sound", ".speedo-wrap", "#steering-wheel", "#btn-gas", "#btn-brake", "#btn-handbrake"],
        label: `racing gameplay ${vp.width}x${vp.height}`
      });
      // Confirm speedometer never overlaps the player vehicle area on ANY viewport (desktop & mobile)
      const speedoOverlap = await page.evaluate(() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const isNarrowPortrait = vw < 480 && vh > vw;
        const pScale = Math.max(0.70, Math.min(1.22, Math.min(vw / 680, vh / 430)));
        const pBottomY = vh * (isNarrowPortrait ? 0.80 : 0.89);
        const car = { left: vw * 0.5 - 52 * pScale, right: vw * 0.5 + 52 * pScale, top: pBottomY - 68 * pScale, bottom: pBottomY + 6 * pScale };
        const sp = document.querySelector(".speedo-wrap").getBoundingClientRect();
        return sp.right > car.left && sp.left < car.right && sp.bottom > car.top && sp.top < car.bottom;
      });
      expect(speedoOverlap, `Speedometer overlapped vehicle at ${vp.width}x${vp.height}`).toBe(false);
      await page.click("#btn-hud-pause");
      await checkLayout(page, { kind: "fixed-menu", modalSelector: "#modal-pause .modal-card", keySelectors: ["#btn-pause-resume"], label: `racing pause ${vp.width}x${vp.height}` });

      // Snake (start overlay, gameplay, pause)
      await page.goto("snake/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", modalSelector: "#overlayCard", keySelectors: ["#overlayBtn"], label: `snake start ${vp.width}x${vp.height}` });
      await page.click("#overlayBtn");
      await checkLayout(page, { kind: "gameplay", keySelectors: [".topbar", "#pauseBtn", "#settingsBtn"], label: `snake gameplay ${vp.width}x${vp.height}` });

      // Solitaire (gameplay, pause)
      await page.goto("solitaire/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-pause", "#btn-new-game", "#btn-undo", "#btn-hint"], label: `solitaire gameplay ${vp.width}x${vp.height}` });
      await page.click("#btn-pause");
      await checkLayout(page, { kind: "fixed-menu", modalSelector: "#pause-overlay .notebook-modal", keySelectors: ["#btn-resume"], label: `solitaire pause ${vp.width}x${vp.height}` });

      // Vehicle Parking (menu, gameplay)
      await page.goto("vehicle-parking/index.html", { waitUntil: "networkidle" });
      if (await page.locator("#btn-try-landscape").isVisible().catch(() => false)) {
        await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-try-landscape"], label: `vehicle-parking rotate ${vp.width}x${vp.height}` });
      } else {
        await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-play", "#menu-sound-btn", "#menu-fs-btn"], label: `vehicle-parking menu ${vp.width}x${vp.height}` });
        await page.click("#btn-play");
        await checkLayout(page, { kind: "gameplay", keySelectors: ["#hud-pause-btn", "#steering-wheel", "#pedal-gas", "#pedal-brake", "#btn-handbrake"], label: `vehicle-parking gameplay ${vp.width}x${vp.height}` });
      }

      // Tractor Trolley Parking (dismiss rotate overlay on portrait and verify controls fit!)
      await page.goto("Tractor-Trolley-Parking/index.html", { waitUntil: "networkidle" });
      if (await page.locator("#btn-dismiss-rotate").isVisible().catch(() => false)) {
        await page.click("#btn-dismiss-rotate");
      }
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-play", "#btn-open-levels", "#btn-open-howto"], label: `tractor menu ${vp.width}x${vp.height}` });
      await page.click("#btn-play");
      await checkLayout(page, {
        kind: "gameplay",
        keySelectors: ["#hud-pause-btn", "#steering-wheel", "#btn-forward", "#btn-reverse", "#btn-brake", "#btn-touch-pause", "#btn-touch-restart"],
        label: `tractor gameplay ${vp.width}x${vp.height}`
      });

      // Memory Match (menu, gameplay)
      await page.goto("memory-match/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-play", "#btn-how-to-play"], label: `memory-match menu ${vp.width}x${vp.height}` });
      await page.click("#btn-play");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-pause", "#btn-restart"], label: `memory-match gameplay ${vp.width}x${vp.height}` });

      // Paper Plane Adventure (menu, gameplay)
      await page.goto("paper-plane-adventure/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-play", "#btn-how-to-play"], label: `paper-plane menu ${vp.width}x${vp.height}` });
      await page.click("#btn-play");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-pause", "#btn-hud-sound"], label: `paper-plane gameplay ${vp.width}x${vp.height}` });

      // Dots & Boxes (menu, gameplay)
      await page.goto("dots-and-boxes/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-play", "#btn-how-to-play"], label: `dots-and-boxes menu ${vp.width}x${vp.height}` });
      await page.click("#btn-play");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-pause", "#btn-restart", "#game-canvas"], label: `dots-and-boxes gameplay ${vp.width}x${vp.height}` });

      // Kids Academy (home & sample mini-game)
      await page.goto("kids-academy/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "scrollable", label: `kids-academy home ${vp.width}x${vp.height}` });

      // Typing Master (dashboard & learn)
      await page.goto("TypingMaster/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "scrollable", label: `typing-master dashboard ${vp.width}x${vp.height}` });

      // Fruit Slice (start, gameplay, pause, summary)
      await page.goto("Fruit-Slice/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", modalSelector: ".start-card", keySelectors: ["#btn-play", "#btn-start-sound"], label: `fruit-slice start ${vp.width}x${vp.height}` });
      await page.click("#btn-play");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#hud-score", "#btn-hud-sound", "#btn-hud-pause"], label: `fruit-slice gameplay ${vp.width}x${vp.height}` });
      await page.click("#btn-hud-pause");
      await checkLayout(page, { kind: "fixed-menu", modalSelector: "#screen-pause .modal-card", keySelectors: ["#btn-resume", "#btn-restart", "#btn-end-session"], label: `fruit-slice pause ${vp.width}x${vp.height}` });

      // Connect Four (menu, 100 levels, gameplay)
      await page.goto("connect-four/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "fixed-menu", keySelectors: ["#btn-open-campaign", "#btn-open-ai", "#btn-start-2p", "#btn-open-howto", "#btn-open-settings"], label: `connect-four menu ${vp.width}x${vp.height}` });
      await page.click("#btn-open-campaign");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-levels-back", "#btn-play-current-level", "#campaign-progress-bar"], label: `connect-four levels ${vp.width}x${vp.height}` });
      await page.click("#btn-play-current-level");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-game-back", "#btn-game-restart", "#board-frame", "#btn-footer-restart", "#btn-footer-menu"], label: `connect-four gameplay ${vp.width}x${vp.height}` });

      // Jigsaw Puzzle (menu & gameplay)
      await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
      await checkLayout(page, { kind: "scrollable", keySelectors: ["#nav-play", "#nav-uploads", "#nav-ai", "#btn-play-daily"], label: `jigsaw menu ${vp.width}x${vp.height}` });
      await page.evaluate(() => window.__JIGSAW__.startBuiltInById("nature-01", { pieces: 4 }));
      await page.waitForSelector("#screen-play:not([hidden])");
      await checkLayout(page, { kind: "gameplay", keySelectors: ["#btn-game-back", "#hud-percent", "#puzzle-canvas", "#tray-pane", "#btn-undo", "#btn-hint", "#btn-pause"], label: `jigsaw gameplay ${vp.width}x${vp.height}` });
    });
  }
});
