// @ts-check
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173/BrowserGames/",
    trace: "on-first-retry",
    serviceWorkers: "allow"
  },
  webServer: {
    command: "node tests/serve.js",
    url: "http://127.0.0.1:4173/BrowserGames/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 }
      }
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 7"],
        isMobile: true,
        hasTouch: true
      }
    },
    {
      name: "mobile-landscape-chromium",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 844, height: 390 },
        isMobile: true,
        hasTouch: true
      }
    }
  ]
});
