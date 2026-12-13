import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/smoke",
  timeout: 90_000,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report-smoke", open: "never" }],
  ],
  use: {
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
