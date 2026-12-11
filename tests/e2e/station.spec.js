import { test, expect } from "@playwright/test";

test("affiche la fenêtre de passage et archive une trame décodée", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Station Sol CubeSat 3U/i })).toBeVisible();
  await expect(page.locator("#pass-status")).toContainText("Passage actif");

  await page.fill("#telemetry-input", "SAT1|BAT:75|TEMP:25|MODE:NOMINAL");
  await page.click('button[type="submit"]');

  await expect(page.locator("#feedback")).toContainText("Trame v1 archivée pour SAT1");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(1);
  await expect(page.locator("#telemetry-rows")).toContainText("75%");
  await expect(page.locator("#telemetry-rows")).toContainText("25°C");
});

test("signale une erreur sur une trame mal formée", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "CHAMP_SANS_DEUX_POINTS");
  await page.click('button[type="submit"]');

  await expect(page.locator("#feedback")).toContainText("Erreur :");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(0);
});

test("rejette une trame tronquée sans champ TEMP côté opérateur", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "SAT1|BAT:80|MODE:NOMINAL");
  await page.click('button[type="submit"]');

  await expect(page.locator("#feedback")).toContainText("Erreur :");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(0);
});
