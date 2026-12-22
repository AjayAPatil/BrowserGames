// @ts-check
const { test, expect } = require("@playwright/test");

function attachErrorWatchers(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith("http://127.0.0.1:4173")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, consoleErrors, failedRequests };
}

test.describe("Typing Master — Full Functional Suite", () => {
  test("dashboard, theme toggle, language toggle, and navigation across all 8 modules", async ({ page }) => {
    const { pageErrors, consoleErrors, failedRequests } = attachErrorWatchers(page);
    await page.goto("TypingMaster/index.html", { waitUntil: "networkidle" });

    await expect(page).toHaveTitle(/Typing Master/i);
    await expect(page.locator(".module-card")).toHaveCount(8);

    // Light -> Dark -> Light theme toggle
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.click("#toggle-theme-btn");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.click("#toggle-theme-btn");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Navigate through every module & verify zero horizontal overflow
    const modules = ["learn", "alphabet", "numbers", "special", "typing", "challenge", "shortcuts", "progress"];
    for (const mod of modules) {
      await page.evaluate((m) => {
        const btn = document.querySelector(`.sidebar-nav [data-nav="${m}"]`);
        if (btn) btn.click();
      }, mod);
      await expect(page.locator(`#view-${mod}`)).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Overflow in module ${mod}`).toBeLessThanOrEqual(2);
    }

    expect(pageErrors, "pageErrors").toEqual([]);
    expect(consoleErrors, "consoleErrors").toEqual([]);
    expect(failedRequests, "failedRequests").toEqual([]);
  });

  test("virtual keyboard renders all key groups and detects physical key presses", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop physical keyboard test");
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("TypingMaster/index.html#learn", { waitUntil: "networkidle" });

    const kb = page.locator("#learn-keyboard-mount");
    // Check exact total count: 16 + 15 + 15 + 14 + 13 + 11 = 84 keys
    await expect(kb.locator(".vk-key")).toHaveCount(84);

    // Verify essential keys exist
    for (const code of ["Escape", "F1", "F12", "Digit0", "Digit9", "KeyA", "KeyZ", "Tab", "CapsLock", "ShiftLeft", "ControlLeft", "AltLeft", "MetaLeft", "Fn", "Space", "Enter", "Backspace", "Delete", "Insert", "Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
      await expect(kb.locator(`.vk-key[data-code="${code}"]`), `Missing key ${code}`).toBeVisible();
    }

    // Physical key press highlights key & updates description
    await page.keyboard.down("KeyG");
    await expect(kb.locator('.vk-key[data-code="KeyG"]')).toHaveClass(/is-pressed/);
    await expect(page.locator("#learn-key-name")).toHaveText("Letter G");
    await page.keyboard.up("KeyG");
    await expect(kb.locator('.vk-key[data-code="KeyG"]')).not.toHaveClass(/is-pressed/);

    // Shift updates label casing & LED
    await page.keyboard.down("ShiftLeft");
    await expect(page.locator("#led-shift")).toHaveClass(/on/);
    await expect(kb.locator('.vk-key[data-code="KeyA"] .vk-main-lbl')).toHaveText("A");
    await page.keyboard.up("ShiftLeft");
    await expect(kb.locator('.vk-key[data-code="KeyA"] .vk-main-lbl')).toHaveText("a");

    // Next / Previous buttons work
    await page.click("#learn-next-btn");
    const afterNext = await page.locator("#learn-key-name").innerText();
    expect(afterNext).not.toEqual("Letter G");
    await page.click("#learn-prev-btn");
    await expect(page.locator("#learn-key-name")).toHaveText("Letter G");

    expect(pageErrors).toEqual([]);
  });

  test("alphabet practice, number practice, and special keys interactive demos work", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("TypingMaster/index.html#alphabet", { waitUntil: "networkidle" });

    // Alphabet Practice: tap the highlighted letter via virtual key (works on both desktop & mobile!)
    const targetLetter = await page.locator("#alpha-target-upper").innerText();
    await page.locator(`#alpha-keyboard-mount .vk-key[data-code="Key${targetLetter}"]`).dispatchEvent("pointerdown");
    await expect(page.locator("#alpha-hits")).toHaveText("1");
    await expect(page.locator("#alpha-feedback")).toContainText("Great job");

    // Number Practice
    await page.evaluate(() => document.querySelector('.sidebar-nav [data-nav="numbers"]').click());
    await expect(page.locator("#view-numbers")).toBeVisible();
    const targetNum = await page.locator("#num-target-display").innerText();
    await page.locator(`#num-keyboard-mount .vk-key[data-code="Digit${targetNum}"]`).dispatchEvent("pointerdown");
    await expect(page.locator("#num-hits")).toHaveText("1");

    // Special Keys
    await page.evaluate(() => document.querySelector('.sidebar-nav [data-nav="special"]').click());
    await expect(page.locator("#view-special")).toBeVisible();
    await page.click("#special-mark-btn");
    await expect(page.locator("#special-progress-badge")).toContainText("1 / 13");

    expect(pageErrors).toEqual([]);
  });

  test("typing practice computes WPM & accuracy accurately and persists progress", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop typing flow test");
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("TypingMaster/index.html#typing", { waitUntil: "networkidle" });

    // Complete a short beginner lesson by typing every character displayed
    const expectedText = await page.locator("#typing-chars").innerText();
    expect(expectedText.length).toBeGreaterThan(5);

    for (let i = 0; i < expectedText.length; i++) {
      await page.keyboard.type(expectedText[i]);
    }

    await expect(page.locator("#typing-result-card")).toBeVisible();
    await expect(page.locator("#res-acc")).toHaveText("100%");
    const wpmText = await page.locator("#res-wpm").innerText();
    expect(parseInt(wpmText, 10)).toBeGreaterThan(0);

    // Reload and confirm progress persisted in localStorage
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => document.querySelector('.sidebar-nav [data-nav="progress"]').click());
    await expect(page.locator("#pg-best-acc")).toHaveText("100%");
    await expect(page.locator("#pg-history-tbody tr")).toHaveCount(1);

    // Reset confirmation cancels cleanly, then resets on confirm
    await page.click("#reset-progress-btn");
    await expect(page.locator("#confirm-modal")).toBeVisible();
    await page.click("#confirm-cancel-btn");
    await expect(page.locator("#confirm-modal")).toBeHidden();
    await expect(page.locator("#pg-best-acc")).toHaveText("100%");

    await page.click("#reset-progress-btn");
    await page.click("#confirm-ok-btn");
    await expect(page.locator("#pg-best-acc")).toHaveText("0%");

    expect(pageErrors).toEqual([]);
  });

  test("find the key challenge & keyboard shortcuts simulations work", async ({ page }) => {
    const { pageErrors } = attachErrorWatchers(page);
    await page.goto("TypingMaster/index.html#challenge", { waitUntil: "networkidle" });

    await page.click("#ch-start-btn");
    await expect(page.locator("#ch-game-panel")).toBeVisible();
    const targetCode = await page.locator("#ch-keyboard-mount .vk-key.is-target").getAttribute("data-code");
    expect(targetCode).toBeTruthy();
    await page.locator(`#ch-keyboard-mount .vk-key[data-code="${targetCode}"]`).dispatchEvent("pointerdown");
    await expect(page.locator("#ch-found")).toHaveText("1");
    await expect(page.locator("#ch-score")).not.toHaveText("0");
    await page.click("#ch-quit-btn");
    await expect(page.locator("#ch-result-panel")).toBeVisible();

    // Shortcuts module simulation
    await page.evaluate(() => document.querySelector('.sidebar-nav [data-nav="shortcuts"]').click());
    await expect(page.locator("#view-shortcuts")).toBeVisible();
    await page.click("#sc-run-sim-btn");
    await expect(page.locator("#sc-progress-badge")).toContainText("1 / 10");

    // Check OS-only shortcut notice (Alt+Tab)
    await page.locator("#sc-list .list-item-btn", { hasText: "Alt + Tab" }).click();
    await expect(page.locator("#sc-os-badge")).toBeVisible();
    await page.click("#sc-run-sim-btn");
    await expect(page.locator("#sc-progress-badge")).toContainText("2 / 10");

    expect(pageErrors).toEqual([]);
  });
});
