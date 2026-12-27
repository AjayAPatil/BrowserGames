// @ts-check
const { test, expect } = require("@playwright/test");

test.describe("JCB Tractor Transport — full simulation, 50 levels, physics, traffic, convoy & responsive tests", () => {
  test("Hub card links cleanly to JCB Tractor Transport", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("index.html", { waitUntil: "networkidle" });
    const card = page.locator('.game-card[data-game-id="jcb-tractor-transport"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("JCB Tractor Transport");
    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/jcb-tractor-transport\/index\.html/);
    await expect(page.locator("#menu-overlay h1")).toHaveText("JCB Tractor Transport");
    expect(errors).toEqual([]);
  });

  test("All 50 levels exist with exact N-delivery requirement and progressive difficulty", async ({ page }) => {
    await page.goto("jcb-tractor-transport/index.html", { waitUntil: "networkidle" });
    const report = await page.evaluate(() => {
      const L = window.JCBLevels;
      const fails = [];
      for (let i = 1; i <= 50; i++) {
        const lv = L.getLevel(i);
        if (lv.id !== i) fails.push(`id mismatch ${i}`);
        if (lv.requiredDeliveries !== i) fails.push(`level ${i} requiredDeliveries=${lv.requiredDeliveries}`);
        if (!lv.routePts || lv.routePts.length < 4) fails.push(`level ${i} missing route`);
        if (!lv.intersections || lv.intersections.length < 1) fails.push(`level ${i} missing intersections`);
        if (lv.convoyCount < 2 || lv.convoyCount > 5) fails.push(`level ${i} convoyCount=${lv.convoyCount}`);
      }
      const l1 = L.getLevel(1);
      const l50 = L.getLevel(50);
      return {
        total: L.TOTAL_LEVELS,
        l1Req: l1.requiredDeliveries,
        l50Req: l50.requiredDeliveries,
        l1Convoy: l1.convoyCount,
        l50Convoy: l50.convoyCount,
        l1Traffic: l1.trafficDensity,
        l50Traffic: l50.trafficDensity,
        envs: new Set(L.LEVELS.map((l) => l.env.id)).size,
        weathers: new Set(L.LEVELS.map((l) => l.weather.id)).size,
        fails
      };
    });
    expect(report.total).toBe(50);
    expect(report.l1Req).toBe(1);
    expect(report.l50Req).toBe(50);
    expect(report.l50Traffic).toBeGreaterThan(report.l1Traffic);
    expect(report.l50Convoy).toBeGreaterThanOrEqual(report.l1Convoy);
    expect(report.envs).toBe(8);
    expect(report.weathers).toBe(3);
    expect(report.fails).toEqual([]);
  });

  test("Core mechanics: JCB digging/loading cap, no empty delivery, articulated trailer, signals, convoy, unloading & persistence", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("jcb-tractor-transport/index.html", { waitUntil: "networkidle" });

    const res = await page.evaluate(() => {
      const G = window.JCBTransport;
      const P = window.JCBPhysics;
      const S = window.JCBStorage;
      const C = window.JCBConvoy;

      // 1. Start Level 1
      G.loadLevel(1, true);
      let st = G.getState();

      // 2. Verify tractor cannot unload when trolley is empty
      st.rig.tx = st.level.targetSite.bayX;
      st.rig.ty = st.level.targetSite.bayY;
      P.syncRigGeometry(st.rig);
      G.startUnload();
      const blockedEmptyUnload = !st.unloading && st.completedDeliveries === 0;

      // 3. Reload Level 1 and simulate JCB auto-scoop cycles until trolley reaches 100% (never exceeding 100%)
      G.loadLevel(1, true);
      st = G.getState();
      let maxSeenLoad = 0;
      for (let cycle = 0; cycle < 4; cycle++) {
        if (st.stage === "excavate") {
          G.triggerInteract();
          for (let f = 0; f < 300 && st.jcb.autoCycle; f++) {
            G.stepSimulation(1 / 60);
            if (st.rig.trolleyLoad > maxSeenLoad) maxSeenLoad = st.rig.trolleyLoad;
          }
        }
      }
      const loadedTo100 = st.rig.trolleyLoad === 100 && maxSeenLoad <= 100 && st.stage === "drive_to_site";

      // 4. Articulated trailer remains joined during sharp turns & reversing
      const initHitchGap = Math.hypot(
        st.rig.hitchX - (st.rig.trolleyCX + Math.cos(st.rig.trAngle) * (st.rig.cfg.trolleyLen / 2)),
        st.rig.hitchY - (st.rig.trolleyCY + Math.sin(st.rig.trAngle) * (st.rig.cfg.trolleyLen / 2))
      );
      for (let f = 0; f < 90; f++) {
        P.stepRig(st.rig, { forward: true, right: true }, st.level, 1 / 60, []);
      }
      const turnPhi = Math.abs(st.rig.phi);
      for (let f = 0; f < 60; f++) {
        P.stepRig(st.rig, { reverse: true, left: true }, st.level, 1 / 60, []);
      }
      const revHitchGap = Math.hypot(
        st.rig.hitchX - (st.rig.trolleyCX + Math.cos(st.rig.trAngle) * (st.rig.cfg.trolleyLen / 2)),
        st.rig.hitchY - (st.rig.trolleyCY + Math.sin(st.rig.trAngle) * (st.rig.cfg.trolleyLen / 2))
      );
      const trailerStaysConnected = Math.abs(revHitchGap - initHitchGap) < 1.5 && turnPhi > 0.05;

      // 5. Traffic lights cycle and detect red violations
      const sig = st.signals[0];
      sig.timer = sig.ix.greenSec + sig.ix.yellowSec + 0.5;
      P.stepSignals(st.signals, 0.1);
      const signalIsRed = sig.mainState === "red";
      st.rig.tx = sig.ix.x;
      st.rig.ty = sig.ix.y;
      st.rig.tAngle = Math.atan2(sig.ix.mainDirY, sig.ix.mainDirX);
      st.rig.speed = 90;
      P.syncRigGeometry(st.rig);
      const vEvents = P.checkSignalViolations(st.signals, st.rig);
      const detectedRedViolation = vEvents.some((e) => e.type === "red_violation");

      // 6. NPC convoy follows the route when signal is green and player is well ahead
      const freshConvoy = C.createConvoy(st.level);
      const npc = freshConvoy[0];
      sig.timer = 0.5;
      P.stepSignals(st.signals, 0.1);
      const farRig = Object.assign({}, st.rig, { tractorCX: st.rig.tractorCX + 800, trolleyCX: st.rig.trolleyCX + 800 });
      const d0 = npc.dist;
      for (let f = 0; f < 30; f++) {
        C.stepConvoy(freshConvoy, st.level, st.signals, farRig, [], "drive_to_site", 1 / 60);
      }
      const convoyMovedOnRoute = freshConvoy.length >= 1 && npc.dist > d0 + 10;

      // 7. Unload inside target zone increments delivery & completes Level 1
      st.rig.tx = st.level.targetSite.bayX;
      st.rig.ty = st.level.targetSite.bayY;
      st.rig.tAngle = 0;
      st.rig.trAngle = 0;
      st.rig.speed = 0;
      P.syncRigGeometry(st.rig);
      G.startUnload();
      for (let f = 0; f < 220 && st.unloading; f++) {
        G.stepSimulation(1 / 60);
      }
      const level1Done = st.completedDeliveries === 1 && st.stage === "complete";
      const saved = S.load();
      const progressSaved = saved.unlockedLevel >= 2 && Boolean(saved.records[1]);

      // 8. Level 50 requires 50 deliveries (1 delivery does NOT complete it)
      G.loadLevel(50, true);
      st = G.getState();
      st.rig.trolleyLoad = 100;
      st.rig.tx = st.level.targetSite.bayX;
      st.rig.ty = st.level.targetSite.bayY;
      P.syncRigGeometry(st.rig);
      G.startUnload();
      for (let f = 0; f < 220 && st.unloading; f++) {
        G.stepSimulation(1 / 60);
      }
      const level50Continues = st.completedDeliveries === 1 && st.requiredDeliveries === 50 && st.stage === "return_to_dig";

      return {
        blockedEmptyUnload,
        loadedTo100,
        trailerStaysConnected,
        signalIsRed,
        detectedRedViolation,
        convoyMovedOnRoute,
        level1Done,
        progressSaved,
        level50Continues
      };
    });

    expect(res).toEqual({
      blockedEmptyUnload: true,
      loadedTo100: true,
      trailerStaysConnected: true,
      signalIsRed: true,
      detectedRedViolation: true,
      convoyMovedOnRoute: true,
      level1Done: true,
      progressSaved: true,
      level50Continues: true
    });
    expect(errors).toEqual([]);
  });

  test("UI controls stay completely inside viewport and zero overflow on desktop and mobile", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("jcb-tractor-transport/index.html", { waitUntil: "networkidle" });
    await page.click("#btn-play");
    await expect(page.locator("#hud")).toBeVisible();
    await expect(page.locator("#jcb-controls")).toBeVisible();

    const checkBounds = async (selector) => {
      return await page.evaluate((sel) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const overflowX = document.documentElement.scrollWidth - vw;
        const overflowY = document.documentElement.scrollHeight - vh;
        const el = document.querySelector(sel);
        const r = el.getBoundingClientRect();
        return {
          overflowX,
          overflowY,
          leftOk: r.left >= -2,
          rightOk: r.right <= vw + 2,
          topOk: r.top >= -2,
          bottomOk: r.bottom <= vh + 2
        };
      }, selector);
    };

    const jcbBounds = await checkBounds("#jcb-controls");
    expect(jcbBounds.overflowX).toBeLessThanOrEqual(2);
    expect(jcbBounds.overflowY).toBeLessThanOrEqual(2);
    expect(jcbBounds.leftOk && jcbBounds.rightOk && jcbBounds.topOk && jcbBounds.bottomOk).toBe(true);

    // Switch to driving stage and verify drive controls stay inside viewport
    await page.evaluate(() => {
      const st = window.JCBTransport.getState();
      st.rig.trolleyLoad = 100;
      st.stage = "drive_to_site";
      window.JCBTransport.setScreen("playing");
    });
    await expect(page.locator("#drive-controls")).toBeVisible();
    const driveBounds = await checkBounds("#drive-controls");
    expect(driveBounds.overflowX).toBeLessThanOrEqual(2);
    expect(driveBounds.overflowY).toBeLessThanOrEqual(2);
    expect(driveBounds.leftOk && driveBounds.rightOk && driveBounds.topOk && driveBounds.bottomOk).toBe(true);
    expect(errors).toEqual([]);
  });

  test("Survives corrupted LocalStorage cleanly", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem("gpg_jcb_tractor_transport_v1", "{bad-json");
    });
    await page.goto("jcb-tractor-transport/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#menu-overlay")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("New mechanics: independent JCB boom/stick/bucket, pile depletion, loaded vs empty physics, trailer wheels, convoy behaviors & settings", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("jcb-tractor-transport/index.html", { waitUntil: "networkidle" });

    const out = await page.evaluate(() => {
      const G = window.JCBTransport;
      const P = window.JCBPhysics;
      const C = window.JCBConvoy;
      const L = window.JCBLevels;
      const S = window.JCBStorage;

      // 1. Independent JCB boom, stick, bucket & dig position switching + pile depletion
      G.loadLevel(1, true);
      const st = G.getState();
      const b0 = st.jcb.boomExtend;
      const s0 = st.jcb.stickExtend;
      const c0 = st.jcb.bucketCurl;
      const p0 = st.jcb.digPosIdx;
      P.stepJcb(st.jcb, { extendOut: true, stickOut: true, bucketCurl: true, cyclePos: true }, st.rig, st.level.digSite, 0.25);
      const jcbIndependent = st.jcb.boomExtend > b0 && st.jcb.stickExtend > s0 && st.jcb.bucketCurl > c0 && st.jcb.digPosIdx !== p0;

      // Auto-scoop should visibly deplete soil piles
      const initialSoil = st.level.digSite.piles.reduce((acc, p) => acc + p.amount, 0);
      G.triggerInteract();
      for (let f = 0; f < 300 && st.jcb.autoCycle; f++) G.stepSimulation(1 / 60);
      const afterSoil = st.level.digSite.piles.reduce((acc, p) => acc + p.amount, 0);
      const pilesDepleted = afterSoil < initialSoil - 0.1 && st.level.digSite.removedSoil > 0;

      // 2. Loaded vs empty tractor feel + independent trailer wheel spin
      const emptyRig = P.createRig(st.level.spawn);
      const loadedRig = P.createRig(st.level.spawn);
      loadedRig.trolleyLoad = 100;
      for (let f = 0; f < 60; f++) {
        P.stepRig(emptyRig, { forward: true }, st.level, 1 / 60, []);
        P.stepRig(loadedRig, { forward: true }, st.level, 1 / 60, []);
      }
      const loadedFeelsHeavier = loadedRig.speed < emptyRig.speed - 5;
      const trailerWheelsSpin = Math.abs(loadedRig.trolleyWheelSpin) > 1.0;

      // 3. Convoy has multiple distinct behaviors on Level 50 (5 NPC tractors)
      const convoy50 = C.createConvoy(L.getLevel(50));
      const uniqueBehaviors = new Set(convoy50.map((n) => n.behavior)).size;

      // 4. Settings persistence for music, graphicsQuality, controlLayout & first_person camera
      S.updateSettings({ musicMuted: true, graphicsQuality: "low", controlLayout: "mirrored", cameraMode: "first_person" });
      const saved = S.load();
      const settingsPersisted =
        saved.settings.musicMuted === true &&
        saved.settings.graphicsQuality === "low" &&
        saved.settings.controlLayout === "mirrored" &&
        saved.settings.cameraMode === "first_person";

      return { jcbIndependent, pilesDepleted, loadedFeelsHeavier, trailerWheelsSpin, convoy50Count: convoy50.length, uniqueBehaviors, settingsPersisted };
    });

    expect(out.jcbIndependent).toBe(true);
    expect(out.pilesDepleted).toBe(true);
    expect(out.loadedFeelsHeavier).toBe(true);
    expect(out.trailerWheelsSpin).toBe(true);
    expect(out.convoy50Count).toBe(5);
    expect(out.uniqueBehaviors).toBe(5);
    expect(out.settingsPersisted).toBe(true);
    expect(errors).toEqual([]);
  });
});
