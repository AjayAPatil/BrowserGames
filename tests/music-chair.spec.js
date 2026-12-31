// @ts-check
const { test, expect } = require("@playwright/test");

/**
 * Generates a minimal valid mono PCM WAV file Buffer in memory for real
 * HTMLAudioElement playback tests (zero external fixtures needed).
 * @param {number} durationSec
 * @param {number} freqHz
 */
function createWavBuffer(durationSec, freqHz = 440) {
  const sampleRate = 8000;
  const numSamples = Math.max(1, Math.floor(sampleRate * durationSec));
  const dataSize = numSamples;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.round(128 + 30 * Math.sin(2 * Math.PI * freqHz * t));
    buffer.writeUInt8(Math.max(0, Math.min(255, sample)), 44 + i);
  }
  return buffer;
}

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

test.describe("Music Chair — local-only device audio", () => {
  test("Hub card, Party filter, manifest shortcut, and no YouTube references", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="music-chair"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Music Chair");

    await page.click('.cat-pill[data-cat="party"]');
    await expect(card).toBeVisible();
    await expect(page.locator(".game-card:visible")).toHaveCount(1);

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("music-chair"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/music-chair\/index\.html/);
    await expect(page.locator(".mc-title")).toHaveText("MUSIC CHAIR");
    await expect(page.locator("#main-btn-text")).toHaveText("PLAY MUSIC");
    await expect(page.locator("#meta-available")).toHaveText("0");

    // Verify no YouTube player or online provider exists
    const htmlCheck = await page.evaluate(() => ({
      hasOnlineProvider: Boolean(window.OnlineAudioProvider),
      hasYtSlot: Boolean(document.getElementById("yt-player-slot")),
      hasYtText: /youtube/i.test(document.body.innerText)
    }));
    expect(htmlCheck.hasOnlineProvider).toBe(false);
    expect(htmlCheck.hasYtSlot).toBe(false);
    expect(htmlCheck.hasYtText).toBe(false);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Provider interface and independent song selector rules", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });

    const report = await page.evaluate(() => {
      const app = window.MusicChairApp;
      const C = window.MusicChairConfig;
      const S = window.MusicChairSongSelector;
      const methods = ["initialize", "play", "stop", "getStatus", "dispose"];
      const localHasAll = methods.every((m) => typeof app.localProvider[m] === "function");

      let minDur = Infinity;
      let maxDur = -Infinity;
      for (let i = 0; i < 500; i++) {
        const d = S.generateRandomDurationSec();
        if (d < minDur) minDur = d;
        if (d > maxDur) maxDur = d;
      }

      const fake = [
        { id: "a", title: "A", availability: "available" },
        { id: "b", title: "B", availability: "available" }
      ];
      let repeated = false;
      for (let i = 0; i < 20; i++) {
        const pick = S.selectSong({ mode: "random", localSongs: fake, lastSongId: "a" });
        if (!pick.song || pick.song.id === "a") repeated = true;
      }

      const single = S.selectSong({ mode: "random", localSongs: [fake[0]], lastSongId: "a" });
      const empty = S.selectSong({ mode: "random", localSongs: [] });
      const specFail = S.selectSong({
        mode: "specific",
        localSongs: [{ id: "u", title: "Broken", availability: "unavailable", availabilityReason: "bad" }, fake[1]],
        specificSongId: "u"
      });

      return {
        localHasAll,
        minDur,
        maxDur,
        repeated,
        singleOk: single.song && single.song.id === "a",
        emptyCode: empty.code,
        specFailCode: specFail.code,
        specFailSong: specFail.song,
        clampLow: C.clampTimerSec(1),
        clampHigh: C.clampTimerSec(999)
      };
    });

    expect(report.localHasAll).toBe(true);
    expect(report.minDur).toBeGreaterThanOrEqual(5);
    expect(report.maxDur).toBeLessThanOrEqual(120);
    expect(report.repeated).toBe(false);
    expect(report.singleOk).toBe(true);
    expect(report.emptyCode).toBe("NO_SONGS");
    expect(report.specFailCode).toBe("SPECIFIC_UNAVAILABLE");
    expect(report.specFailSong).toBeNull();
    expect(report.clampLow).toBe(5);
    expect(report.clampHigh).toBe(120);
    expect(errors).toEqual([]);
  });

  test("Shows error when playing with no loaded songs", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });

    await page.click("#main-play-btn");
    await expect(page.locator("#state-badge")).toHaveText("ERROR");
    await expect(page.locator("#alert-banner")).toBeVisible();
    await expect(page.locator("#alert-banner")).toContainText(/LOAD MY SONGS/i);
    expect(errors).toEqual([]);
  });

  test("Local library: load 10 songs, reject extras (>10), replace, and remove", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });
    await page.click("#tab-library");

    const wav = createWavBuffer(1.0);
    const twelveFiles = Array.from({ length: 12 }, (_, i) => ({
      name: `song-${i + 1}.wav`,
      mimeType: "audio/wav",
      buffer: wav
    }));

    await page.setInputFiles("#local-files-input", twelveFiles);
    await expect(page.locator("#local-count-label")).toHaveText("10 / 10 songs loaded");
    await expect(page.locator("#local-songs-list .mc-song-item")).toHaveCount(10);
    await expect(page.locator("#local-feedback")).toContainText("Maximum limit of 10");

    const resUnsupported = await page.evaluate(() => {
      const badFile = new File(["hello"], "notes.txt", { type: "text/plain" });
      return window.MusicChairApp.localProvider.addFiles([badFile]);
    });
    expect(resUnsupported.added.length).toBe(0);
    expect(resUnsupported.rejected.length).toBe(1);

    await page.locator("#local-songs-list .mc-song-item").first().getByRole("button", { name: "Replace" }).click();
    await page.setInputFiles("#replace-file-input", {
      name: "party-replaced.wav",
      mimeType: "audio/wav",
      buffer: wav
    });
    await expect(page.locator("#local-songs-list .mc-song-item").first()).toContainText("party-replaced");

    await page.locator("#local-songs-list .mc-song-item").first().getByRole("button", { name: "Remove" }).click();
    await expect(page.locator("#local-count-label")).toHaveText("9 / 10 songs loaded");
    await expect(page.locator("#local-songs-list .mc-song-item")).toHaveCount(9);

    expect(errors).toEqual([]);
  });

  test("Playback: fixed 5s auto-stop, hidden/visible countdown, manual stop, no-repeat & no auto-restart", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });
    await page.click("#tab-library");

    await page.setInputFiles("#local-files-input", [
      { name: "track-alpha.wav", mimeType: "audio/wav", buffer: createWavBuffer(8.0, 330) },
      { name: "track-beta.wav", mimeType: "audio/wav", buffer: createWavBuffer(8.0, 520) }
    ]);

    await page.click('.mc-seg-btn[data-timer-mode="fixed"]');
    await page.click('.mc-preset-btn[data-sec="5"]');
    await page.click("#tab-play");

    // Round 1 with hidden countdown (default)
    await page.click("#main-play-btn");
    await expect(page.locator("#state-badge")).toHaveText("PLAYING", { timeout: 5000 });
    await expect(page.locator("#main-btn-text")).toHaveText("STOP MUSIC");
    await expect(page.locator("#countdown-chip")).toBeHidden();
    const snap1 = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(snap1.remainingSec).toBeNull();
    const song1 = snap1.currentSong.id;

    // Wait for automatic stop at ~5s
    await expect(page.locator("#state-badge")).toHaveText("MUSIC STOPPED", { timeout: 7500 });
    await expect(page.locator("#main-btn-text")).toHaveText("PLAY MUSIC");
    await page.waitForTimeout(700);
    const afterAuto = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(afterAuto.state).toBe("IDLE");

    // Round 2 with visible countdown -> picks different song
    await page.click("#tab-library");
    await page.check("#toggle-countdown");
    await page.click("#tab-play");
    await page.click("#main-play-btn");
    await expect(page.locator("#state-badge")).toHaveText("PLAYING", { timeout: 5000 });
    await expect(page.locator("#countdown-chip")).toBeVisible();
    const snap2 = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(snap2.currentSong.id).not.toBe(song1);
    expect(snap2.remainingSec).toBeGreaterThan(0);
    expect(snap2.remainingSec).toBeLessThanOrEqual(5);

    // Manual stop
    await page.click("#main-play-btn");
    await expect(page.locator("#state-badge")).toHaveText("STOPPED", { timeout: 3000 });
    await expect(page.locator("#main-btn-text")).toHaveText("PLAY MUSIC");

    expect(errors).toEqual([]);
  });

  test("Short song ends naturally before timer without auto-starting next round", async ({ page }) => {
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });
    await page.click("#tab-library");
    await page.setInputFiles("#local-files-input", [
      { name: "short-clip.wav", mimeType: "audio/wav", buffer: createWavBuffer(1.0, 440) }
    ]);
    await page.click('.mc-seg-btn[data-timer-mode="fixed"]');
    await page.click('.mc-preset-btn[data-sec="30"]');
    await page.click("#tab-play");

    await page.click("#main-play-btn");
    await expect(page.locator("#state-badge")).toHaveText("PLAYING", { timeout: 4000 });
    await expect(page.locator("#state-badge")).toHaveText("SONG ENDED", { timeout: 5000 });
    await page.waitForTimeout(500);
    const snap = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(snap.state).toBe("IDLE");
  });

  test("Specific song mode, rapid clicks, and corrupt localStorage resilience", async ({ page }) => {
    const { errors } = attachWatchers(page);
    await page.addInitScript(() => {
      localStorage.setItem("gpg_music_chair_v2", "{bad-json");
    });
    await page.goto("music-chair/index.html", { waitUntil: "networkidle" });
    await page.click("#tab-library");
    await page.setInputFiles("#local-files-input", [
      { name: "only-one.wav", mimeType: "audio/wav", buffer: createWavBuffer(6.0, 390) }
    ]);
    await page.locator("#local-songs-list .mc-song-item").first().getByRole("button", { name: "Select" }).click();
    await expect(page.locator("#meta-mode")).toHaveText("Specific Song");

    await page.evaluate(async () => {
      const c = window.MusicChairApp.controller;
      await Promise.all([c.handlePrimaryAction(), c.handlePrimaryAction(), c.handlePrimaryAction()]);
    });
    await page.waitForTimeout(250);
    const afterRapid = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(["IDLE", "PLAYING", "ERROR"]).toContain(afterRapid.state);

    // Removing selected song stops cleanly and next Play reports an error
    await page.evaluate(async () => {
      const app = window.MusicChairApp;
      await app.controller.stop("STOPPED");
      const firstId = app.localProvider.getSongs()[0].id;
      app.localProvider.removeSong(firstId);
      app.controller.handleSongRemoved(firstId);
      await app.controller.play();
    });
    const removedSnap = await page.evaluate(() => window.MusicChairApp.controller.getSnapshot());
    expect(removedSnap.state).toBe("ERROR");
    expect(errors).toEqual([]);
  });

  test("Responsive layout: zero scroll and all buttons visible (idle & error) across desktop and mobile", async ({ page }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
      { width: 1280, height: 600 },
      { width: 1366, height: 640 },
      { width: 1024, height: 580 },
      { width: 390, height: 844 },
      { width: 360, height: 640 },
      { width: 740, height: 360 }
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("music-chair/index.html", { waitUntil: "networkidle" });

      for (const phase of ["idle", "error"]) {
        if (phase === "error") {
          await page.click("#main-play-btn");
          await expect(page.locator("#alert-banner")).toBeVisible();
        }
        const check = await page.evaluate(() => {
          const stage = document.querySelector(".mc-stage").getBoundingClientRect();
          const loadBtn = document.querySelector("#quick-load-btn").getBoundingClientRect();
          const setBtn = document.querySelector("#quick-settings-btn").getBoundingClientRect();
          const playBtn = document.querySelector("#main-play-btn").getBoundingClientRect();
          return {
            x: document.documentElement.scrollWidth - window.innerWidth,
            y: document.documentElement.scrollHeight - window.innerHeight,
            playVisible: playBtn.top >= 0 && playBtn.bottom <= Math.min(stage.bottom, window.innerHeight) + 2,
            loadVisible: loadBtn.top >= 0 && loadBtn.bottom <= Math.min(stage.bottom, window.innerHeight) + 2,
            setVisible: setBtn.top >= 0 && setBtn.bottom <= Math.min(stage.bottom, window.innerHeight) + 2
          };
        });
        expect(check.x, `Horizontal overflow ${phase} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(2);
        expect(check.y, `Vertical overflow ${phase} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(2);
        expect(check.playVisible, `Play button clipped ${phase} at ${vp.width}x${vp.height}`).toBe(true);
        expect(check.loadVisible, `Load button clipped ${phase} at ${vp.width}x${vp.height}`).toBe(true);
        expect(check.setVisible, `Settings button clipped ${phase} at ${vp.width}x${vp.height}`).toBe(true);
      }

      await page.click("#tab-library");
      const libCheck = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - window.innerWidth,
        y: document.documentElement.scrollHeight - window.innerHeight
      }));
      expect(libCheck.x, `Library horizontal overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(2);
      expect(libCheck.y, `Library vertical overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(2);
    }
  });
});
