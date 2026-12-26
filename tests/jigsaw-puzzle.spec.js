// @ts-check
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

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

test.describe("Jigsaw Puzzle — Complete Verification Suite", () => {
  test("all 50 built-in images & thumbnails load with exact category counts", async ({ page }) => {
    const { pageErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });

    // Main menu sections visible
    await expect(page.locator("#nav-play")).toBeVisible();
    await expect(page.locator("#nav-uploads")).toBeVisible();
    await expect(page.locator("#nav-ai")).toBeVisible();
    await expect(page.locator("#nav-continue")).toBeVisible();
    await expect(page.locator("#nav-completed")).toBeVisible();
    await expect(page.locator("#nav-settings")).toBeVisible();
    await expect(page.locator("#daily-puzzle-card")).toBeVisible();

    await expect(page.locator("#gallery-grid .img-card")).toHaveCount(50);

    const check = await page.evaluate(async () => {
      const list = window.__JIGSAW__.getManifest();
      const counts = {};
      const broken = [];
      for (const item of list) {
        counts[item.category] = (counts[item.category] || 0) + 1;
        const r1 = await fetch(item.thumb);
        const r2 = await fetch(item.file);
        if (!r1.ok || !r2.ok) broken.push(item.id);
      }
      return { total: list.length, counts, broken };
    });

    expect(check.total).toBe(50);
    expect(check.counts).toEqual({
      "Nature and Landscapes": 10,
      "Animals and Birds": 10,
      "Vehicles and Machines": 8,
      "Flowers and Gardens": 7,
      "Buildings and Places": 5,
      "Cartoon-style Illustrations": 5,
      "Space and Fantasy": 5
    });
    expect(check.broken).toEqual([]);

    // Category filter works
    await page.click('.cat-pill:has-text("Animals and Birds")');
    await expect(page.locator("#gallery-grid .img-card")).toHaveCount(10);
    await page.click('.cat-pill:has-text("All")');
    await expect(page.locator("#gallery-grid .img-card")).toHaveCount(50);

    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("all 7 difficulty levels generate valid piece counts & interlocking grids", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });

    const difficulties = [4, 9, 16, 25, 36, 64, 100];
    for (const count of difficulties) {
      const info = await page.evaluate(async (n) => {
        await window.__JIGSAW__.startBuiltInById("nature-01", { pieces: n });
        const eng = window.__JIGSAW__.getEngine();
        const hud = eng.getHudState();
        const ser = eng.serializeProgress();
        return { total: hud.total, cols: ser.cols, rows: ser.rows, edgesOk: ser.pieces.every((p) => {
          const e = p.edges;
          const borderOk =
            (p.row === 0 ? e.top === 0 : e.top !== 0) &&
            (p.row === ser.rows - 1 ? e.bottom === 0 : e.bottom !== 0) &&
            (p.col === 0 ? e.left === 0 : e.left !== 0) &&
            (p.col === ser.cols - 1 ? e.right === 0 : e.right !== 0);
          return borderOk;
        }) };
      }, count);
      expect(info.total).toBe(count);
      expect(info.cols * info.rows).toBe(count);
      expect(info.edgesOk).toBe(true);
    }

    // Verify 100-piece tray renders 100 interactive pieces smoothly
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(100);
  });

  test("snapping, undo, hint, pause, completion detection & stats tracking", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });

    await page.selectOption("#select-difficulty", "4");
    await page.locator("#gallery-grid .img-card .btn-start").first().click();
    await expect(page.locator("#screen-play")).toBeVisible();
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(4);

    // Hint highlights a piece
    await page.click("#btn-hint");
    await expect(page.locator("#piece-tray .tray-slot.is-hinted")).toHaveCount(1);

    // Snap piece 0 into exact target spot
    await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      eng.placeOnBoard(0, 0.25, 0.25);
    });
    await expect(page.locator("#hud-percent")).toHaveText("25%");
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(3);

    // Undo restores piece 0 back to tray
    await page.click("#btn-undo");
    await expect(page.locator("#hud-percent")).toHaveText("0%");
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(4);

    // Pause / Resume
    await page.click("#btn-pause");
    await expect(page.locator("#pause-overlay")).toBeVisible();
    await page.click("#btn-resume");
    await expect(page.locator("#pause-overlay")).toBeHidden();

    // Place all 4 pieces to complete
    await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      eng.placeOnBoard(0, 0.25, 0.25);
      eng.placeOnBoard(1, 0.75, 0.25);
      eng.placeOnBoard(2, 0.25, 0.75);
      eng.placeOnBoard(3, 0.75, 0.75);
    });

    await expect(page.locator("#modal-complete")).toBeVisible();
    await expect(page.locator("#complete-title")).toHaveText("Puzzle Complete!");
    await expect(page.locator("#res-best-chip")).toBeVisible();

    await page.click("#btn-complete-menu");
    await page.click("#nav-completed");
    await expect(page.locator("#stat-total-completed")).toHaveText("1");
    expect(pageErrors).toEqual([]);
  });

  test("drag and drop from tray to board works with pointer events", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(() => window.__JIGSAW__.startBuiltInById("animal-01", { pieces: 4 }));
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(4);

    const slot = page.locator("#piece-tray .tray-slot").first();
    const canvas = page.locator("#puzzle-canvas");
    const sb = await slot.boundingBox();
    const cb = await canvas.boundingBox();
    expect(sb && cb).toBeTruthy();

    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await page.mouse.down();
    await page.mouse.move(cb.x + cb.width * 0.5, cb.y + cb.height * 0.5, { steps: 6 });
    await page.mouse.up();

    // Piece moved out of tray onto board (or snapped!)
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(3);
    const moves = Number(await page.locator("#hud-moves").textContent());
    expect(moves).toBeGreaterThanOrEqual(1);
  });

  test("save and restore unfinished puzzle across page refresh", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.__JIGSAW__.startBuiltInById("space-01", { pieces: 4 });
      window.__JIGSAW__.getEngine().placeOnBoard(0, 0.25, 0.25);
    });
    await page.waitForTimeout(350); // allow debounced IndexedDB save

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("#nav-continue")).toBeEnabled();
    await expect(page.locator("#nav-continue-meta")).toContainText("Saturn Nebula Voyage (1/4)");

    await page.click("#nav-continue");
    await expect(page.locator("#screen-play")).toBeVisible();
    await expect(page.locator("#hud-percent")).toHaveText("25%");
    await expect(page.locator("#piece-tray .tray-slot")).toHaveCount(3);
  });

  test("custom image upload (PNG/WebP/invalid), IndexedDB persistence & delete confirm", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.click("#nav-uploads");

    // Reject invalid non-image file gracefully
    await page.setInputFiles("#upload-file-input", {
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image")
    });
    await expect(page.locator("#upload-error")).toBeVisible();
    await expect(page.locator("#upload-error")).toContainText("Unsupported format");

    // Upload valid WebP from bundled image
    const sampleWebp = fs.readFileSync(path.resolve("JigsawPuzzle/assets/images/flower-01.webp"));
    await page.setInputFiles("#upload-file-input", {
      name: "my-garden.webp",
      mimeType: "image/webp",
      buffer: sampleWebp
    });
    await expect(page.locator("#modal-crop")).toBeVisible();
    await page.fill("#crop-name", "Garden Snapshot");
    await page.click("#btn-crop-rot-right");
    await page.click("#btn-crop-save");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(1);
    await expect(page.locator("#uploads-grid .img-card-name")).toHaveText("Garden Snapshot");

    // Persist after refresh (stored in IndexedDB!)
    await page.reload({ waitUntil: "networkidle" });
    await page.click("#nav-uploads");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(1);

    // Delete with confirmation modal
    await page.click("#uploads-grid .img-card .btn-danger-outline");
    await expect(page.locator("#modal-confirm")).toBeVisible();
    await page.click("#btn-confirm-ok");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(0);
  });

  test("AI generator shows honest unavailable fallback when unconfigured", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.click("#nav-ai");
    await expect(page.locator("#ai-unconfigured-banner")).toBeVisible();
    await expect(page.locator("#ai-unconfigured-banner")).toContainText("unavailable");

    await page.click('.chip-btn:has-text("Green village")');
    await page.click("#btn-ai-generate");
    await expect(page.locator("#ai-error")).toBeVisible();
    await expect(page.locator("#ai-error")).toContainText("unavailable");

    // Built-in fallback button returns to 50 images
    await page.click("#btn-ai-browse-builtin");
    await expect(page.locator("#panel-gallery")).toBeVisible();
    await expect(page.locator("#gallery-grid .img-card")).toHaveCount(50);
  });

  test("multi-image selection, privacy copy, zero external upload & clear library", async ({ page }) => {
    const externalRequests = [];
    page.on("request", (req) => {
      if (!req.url().startsWith("http://127.0.0.1:4173") && !req.url().startsWith("blob:") && !req.url().startsWith("data:")) {
        externalRequests.push(req.url());
      }
    });

    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.click("#nav-uploads");

    // Verify Choose Image button & multiple attribute & privacy disclosure
    await expect(page.locator("#btn-trigger-upload")).toContainText("Choose Image");
    await expect(page.locator("#upload-file-input")).toHaveAttribute("multiple", "");
    await expect(page.locator(".privacy-details")).toContainText(".photos");
    await expect(page.locator(".privacy-details")).toContainText(".myphoto");

    // Select 2 valid images + 1 invalid file
    const imgA = fs.readFileSync(path.resolve("JigsawPuzzle/assets/images/nature-01.webp"));
    const imgB = fs.readFileSync(path.resolve("JigsawPuzzle/assets/images/animal-01.webp"));
    await page.setInputFiles("#upload-file-input", [
      { name: "lake-trip.webp", mimeType: "image/webp", buffer: imgA },
      { name: "garden-elephant.webp", mimeType: "image/webp", buffer: imgB },
      { name: "readme.txt", mimeType: "text/plain", buffer: Buffer.from("skip me") }
    ]);

    await expect(page.locator("#modal-batch-import")).toBeVisible();
    await expect(page.locator("#batch-grid .batch-card")).toHaveCount(2);
    await expect(page.locator("#batch-skipped-note")).toContainText("Skipped 1");
    await expect(page.locator("#batch-selected-count")).toHaveText("2 selected");

    // Import both into IndexedDB
    await page.click("#btn-batch-import");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(2);

    // Persists after reload
    await page.reload({ waitUntil: "networkidle" });
    await page.click("#nav-uploads");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(2);

    // Clear library clearly states originals are untouched
    await page.click("#btn-clear-library");
    await expect(page.locator("#modal-confirm")).toBeVisible();
    await expect(page.locator("#confirm-message")).toContainText("original photos");
    await page.click("#btn-confirm-ok");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(0);
    await expect(page.locator("#btn-clear-library")).toBeDisabled();

    // Persists empty after reload
    await page.reload({ waitUntil: "networkidle" });
    await page.click("#nav-uploads");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(0);

    expect(externalRequests).toEqual([]);
  });

  test("folder picker (hidden .photos folder, permission denied & unsupported fallback)", async ({ page }) => {
    const imgBase64 = fs.readFileSync(path.resolve("JigsawPuzzle/assets/images/space-01.webp")).toString("base64");

    // 1. Mock showDirectoryPicker returning a hidden dot-folder (.photos)
    await page.addInitScript((b64) => {
      function makeFile(name) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new File([bytes], name, { type: "image/webp" });
      }
      window.__DIR_MODE__ = "hidden";
      window.showDirectoryPicker = async () => {
        if (window.__DIR_MODE__ === "denied") {
          const err = new DOMException("Permission denied", "NotAllowedError");
          throw err;
        }
        const entries = [
          ["secret-star.webp", { kind: "file", getFile: async () => makeFile("secret-star.webp") }],
          ["notes.txt", { kind: "file", getFile: async () => new File(["x"], "notes.txt", { type: "text/plain" }) }]
        ];
        return {
          name: ".photos",
          entries: async function* () {
            for (const e of entries) yield e;
          }
        };
      };
    }, imgBase64);

    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.click("#nav-uploads");
    await expect(page.locator("#folder-cap-title")).toContainText("Advanced Folder Selection Supported");

    // Pick .photos folder
    await page.click("#btn-browse-folder");
    await expect(page.locator("#modal-batch-import")).toBeVisible();
    await expect(page.locator("#batch-title")).toContainText(".photos");
    await expect(page.locator("#batch-grid .batch-card")).toHaveCount(1);
    await page.click("#btn-batch-import");
    await expect(page.locator("#uploads-grid .img-card")).toHaveCount(1);

    // Permission denied error explains OS/browser restriction clearly
    await page.evaluate(() => { window.__DIR_MODE__ = "denied"; });
    await page.click("#btn-browse-folder");
    await expect(page.locator("#upload-error")).toBeVisible();
    await expect(page.locator("#upload-error")).toContainText(".photos");
    await expect(page.locator("#upload-error")).toContainText("restricted");

    // 2. Simulate browser without showDirectoryPicker (e.g. Android Chrome)
    await page.addInitScript(() => {
      delete window.showDirectoryPicker;
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.click("#nav-uploads");
    await expect(page.locator("#folder-cap-title")).not.toContainText("Advanced Folder Selection Supported");
  });

  test("service worker registers and caches shell + images for offline play", async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Run SW offline test once");
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.waitForFunction(async () => {
      if (!navigator.serviceWorker) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    }, null, { timeout: 20000 });

    // Confirm offline reload works cleanly (shell + cached manifest + WebP image!)
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/Jigsaw Puzzle/i);
    await expect(page.locator("#nav-play")).toBeVisible();
    await expect(page.locator("#gallery-grid .img-card")).toHaveCount(50);
    const offlineImgOk = await page.evaluate(async () => {
      const res = await fetch("./assets/images/nature-01.webp");
      return res.ok;
    });
    expect(offlineImgOk).toBe(true);
    await context.setOffline(false);
  });
});

test.describe("Jigsaw Puzzle — Drag, Reposition & Locking Regressions", () => {
  async function dragCanvasPiece(page, fromClientX, fromClientY, toClientX, toClientY, pointerType = "mouse") {
    if (pointerType === "touch") {
      await page.evaluate(({ x1, y1, x2, y2 }) => {
        const canvas = document.getElementById("puzzle-canvas");
        const mk = (type, x, y) => new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 42,
          pointerType: "touch",
          isPrimary: true,
          clientX: x,
          clientY: y,
          button: 0
        });
        canvas.dispatchEvent(mk("pointerdown", x1, y1));
        const steps = 6;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          window.dispatchEvent(mk("pointermove", x1 + (x2 - x1) * t, y1 + (y2 - y1) * t));
        }
        window.dispatchEvent(mk("pointerup", x2, y2));
      }, { x1: fromClientX, y1: fromClientY, x2: toClientX, y2: toClientY });
    } else {
      await page.mouse.move(fromClientX, fromClientY);
      await page.mouse.down();
      await page.mouse.move(toClientX, toClientY, { steps: 6 });
      await page.mouse.up();
    }
    await page.waitForTimeout(80);
  }

  test("Tests 1–5: incorrect drop stays unlocked, visibly redraws, repositions repeatedly, snaps & locks", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.__JIGSAW__.startBuiltInById("nature-01", { pieces: 4 });
    });

    // Capture baseline empty-board canvas pixels
    const beforeCanvas = await page.locator("#puzzle-canvas").screenshot();

    // Test 1: Drag piece 0 from tray to WRONG spot (bottom-right: 0.75, 0.75)
    const traySlot0 = page.locator('#piece-tray .tray-slot[data-piece-id="0"]');
    await traySlot0.scrollIntoViewIfNeeded();
    const sb = await traySlot0.boundingBox();
    const br = await page.evaluate(() => window.__JIGSAW__.getEngine().getBoardRect());
    const wrong1X = br.left + br.boardX + br.boardW * 0.75;
    const wrong1Y = br.top + br.boardY + br.boardH * 0.75;

    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await page.mouse.down();
    await page.mouse.move(wrong1X, wrong1Y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(100);

    // Verify piece is unlocked, unplaced, not dragging, and ACTUALLY rendered on canvas!
    let snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(snap.location).toBe("board");
    expect(snap.isPlaced).toBe(false);
    expect(snap.isLocked).toBe(false);
    expect(snap.isDragging).toBe(false);

    const afterWrongDropCanvas = await page.locator("#puzzle-canvas").screenshot();
    expect(Buffer.compare(beforeCanvas, afterWrongDropCanvas)).not.toBe(0);

    // Test 2 & Test 5: Pick up the misplaced piece and move it to MULTIPLE wrong spots
    const wrongSpots = [
      [0.25, 0.75],
      [0.75, 0.25],
      [0.65, 0.65]
    ];
    for (const [nx, ny] of wrongSpots) {
      const cur = await page.evaluate(() => {
        const eng = window.__JIGSAW__.getEngine();
        const r = eng.getBoardRect();
        const p = eng.getPieceSnapshot(0);
        return { x: r.left + p.screenX, y: r.top + p.screenY, tx: r.left + r.boardX + r.boardW * 0, ty: r.top + r.boardY + r.boardH * 0, r };
      });
      const destX = cur.r.left + cur.r.boardX + cur.r.boardW * nx;
      const destY = cur.r.top + cur.r.boardY + cur.r.boardH * ny;
      await dragCanvasPiece(page, cur.x, cur.y, destX, destY, "mouse");

      snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
      expect(snap.location).toBe("board");
      expect(snap.isPlaced).toBe(false);
      expect(snap.isLocked).toBe(false);
      expect(snap.isDragging).toBe(false);
      expect(Math.abs(snap.currentX - nx)).toBeLessThan(0.08);
      expect(Math.abs(snap.currentY - ny)).toBeLessThan(0.08);
    }

    // Test 3: Drag misplaced piece to its CORRECT position (0.25, 0.25) -> snaps & locks
    const beforeCorrect = await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      const r = eng.getBoardRect();
      const p = eng.getPieceSnapshot(0);
      return { fx: r.left + p.screenX, fy: r.top + p.screenY, tx: r.left + p.targetX, ty: r.top + p.targetY };
    });
    await dragCanvasPiece(page, beforeCorrect.fx, beforeCorrect.fy, beforeCorrect.tx, beforeCorrect.ty, "mouse");

    snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(snap.location).toBe("placed");
    expect(snap.isPlaced).toBe(true);
    expect(snap.isLocked).toBe(true);
    expect(snap.isDragging).toBe(false);
    expect(snap.currentX).toBeCloseTo(snap.correctX, 4);
    expect(snap.currentY).toBeCloseTo(snap.correctY, 4);
    await expect(page.locator("#hud-percent")).toHaveText("25%");

    // Test 4: Attempt to drag the LOCKED piece -> must NOT move!
    const lockedStart = { x: beforeCorrect.tx, y: beforeCorrect.ty };
    await dragCanvasPiece(page, lockedStart.x, lockedStart.y, lockedStart.x + 120, lockedStart.y + 100, "mouse");
    snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(snap.isPlaced).toBe(true);
    expect(snap.isLocked).toBe(true);
    expect(snap.currentX).toBeCloseTo(snap.correctX, 4);
    expect(snap.currentY).toBeCloseTo(snap.correctY, 4);
  });

  test("Test 6: overlapping movable pieces select topmost first and remain movable", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.__JIGSAW__.startBuiltInById("animal-01", { pieces: 4 });
      const eng = window.__JIGSAW__.getEngine();
      // Drop piece 0 and piece 1 overlapping at bottom-right (0.75, 0.75), far from both targets (0.25,0.25) & (0.75,0.25)
      eng.placeOnBoard(0, 0.75, 0.75);
      eng.placeOnBoard(1, 0.77, 0.77);
    });

    // Drag topmost piece (piece 1) away to bottom-left (0.20, 0.80)
    const pos = await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      const r = eng.getBoardRect();
      const p1 = eng.getPieceSnapshot(1);
      return { fx: r.left + p1.screenX, fy: r.top + p1.screenY, dx: r.left + r.boardX + r.boardW * 0.2, dy: r.top + r.boardY + r.boardH * 0.8 };
    });
    await dragCanvasPiece(page, pos.fx, pos.fy, pos.dx, pos.dy, "mouse");

    const p0After1 = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    const p1After1 = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(1));
    expect(p1After1.currentX).toBeCloseTo(0.2, 1);
    expect(p0After1.currentX).toBeCloseTo(0.75, 1);
    expect(p0After1.isLocked).toBe(false);
    expect(p1After1.isLocked).toBe(false);

    // Now underlying piece 0 is exposed and can also be dragged to its correct spot (0.25, 0.25)
    const pos0 = await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      const r = eng.getBoardRect();
      const p0 = eng.getPieceSnapshot(0);
      return { fx: r.left + p0.screenX, fy: r.top + p0.screenY, tx: r.left + p0.targetX, ty: r.top + p0.targetY };
    });
    await dragCanvasPiece(page, pos0.fx, pos0.fy, pos0.tx, pos0.ty, "mouse");
    const p0Final = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(p0Final.isLocked).toBe(true);
    expect(p0Final.isPlaced).toBe(true);
  });

  test("Test 7: mobile touch incorrect drop, reposition, pointercancel safety", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.__JIGSAW__.startBuiltInById("space-01", { pieces: 4 });
      window.__JIGSAW__.getEngine().placeOnBoard(0, 0.72, 0.72);
    });

    // Reposition with touch pointer events to (0.28, 0.72)
    const pStart = await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      const r = eng.getBoardRect();
      const p = eng.getPieceSnapshot(0);
      return { fx: r.left + p.screenX, fy: r.top + p.screenY, nx: r.left + r.boardX + r.boardW * 0.28, ny: r.top + r.boardY + r.boardH * 0.72 };
    });
    await dragCanvasPiece(page, pStart.fx, pStart.fy, pStart.nx, pStart.ny, "touch");

    let snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(snap.isLocked).toBe(false);
    expect(snap.isDragging).toBe(false);
    expect(Math.abs(snap.currentX - 0.28)).toBeLessThan(0.08);

    // Fire pointercancel mid-drag -> must NOT lock or stick isDragging!
    await page.evaluate(() => {
      const eng = window.__JIGSAW__.getEngine();
      const r = eng.getBoardRect();
      const p = eng.getPieceSnapshot(0);
      const canvas = document.getElementById("puzzle-canvas");
      const fx = r.left + p.screenX;
      const fy = r.top + p.screenY;
      canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 99, pointerType: "touch", isPrimary: true, clientX: fx, clientY: fy, button: 0 }));
      window.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, cancelable: true, pointerId: 99, pointerType: "touch", isPrimary: true, clientX: fx + 80, clientY: fy - 60, button: 0 }));
      window.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, cancelable: true, pointerId: 99, pointerType: "touch", isPrimary: true, clientX: fx + 80, clientY: fy - 60, button: 0 }));
    });
    snap = await page.evaluate(() => window.__JIGSAW__.getEngine().getPieceSnapshot(0));
    expect(snap.isDragging).toBe(false);
    expect(snap.isLocked).toBe(false);
    expect(Math.abs(snap.currentX - 0.28)).toBeLessThan(0.08);
  });

  test("Test 8: full completion after multiple wrong drops reaches 100%", async ({ page }) => {
    await page.goto("JigsawPuzzle/index.html", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await window.__JIGSAW__.startBuiltInById("flower-01", { pieces: 4 });
      const eng = window.__JIGSAW__.getEngine();
      // Drop every piece incorrectly first
      eng.placeOnBoard(0, 0.75, 0.75);
      eng.placeOnBoard(1, 0.25, 0.75);
      eng.placeOnBoard(2, 0.75, 0.25);
      eng.placeOnBoard(3, 0.25, 0.25);
    });
    await expect(page.locator("#hud-percent")).toHaveText("0%");

    // Drag every misplaced piece onto its exact target slot
    for (let id = 0; id < 4; id++) {
      const coords = await page.evaluate((pid) => {
        const eng = window.__JIGSAW__.getEngine();
        const r = eng.getBoardRect();
        const p = eng.getPieceSnapshot(pid);
        return { fx: r.left + p.screenX, fy: r.top + p.screenY, tx: r.left + p.targetX, ty: r.top + p.targetY };
      }, id);
      await dragCanvasPiece(page, coords.fx, coords.fy, coords.tx, coords.ty, "mouse");
    }

    await expect(page.locator("#hud-percent")).toHaveText("100%");
    await expect(page.locator("#modal-complete")).toBeVisible();
    await expect(page.locator("#complete-title")).toHaveText("Puzzle Complete!");
  });
});
