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

test("affiche des compteurs à zéro et un journal vide à l'ouverture", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("#count-total")).toHaveText("0");
  await expect(page.locator("#count-ok")).toHaveText("0");
  await expect(page.locator("#count-alert")).toHaveText("0");
  await expect(page.locator("#status-filter")).toHaveValue("all");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(0);
  await expect(page.locator("#empty-log")).toBeVisible();
  await expect(page.locator("#empty-log")).toContainText("Aucune trame archivée");
});

test("met à jour automatiquement les compteurs après chaque trame valide et ignore les trames rejetées", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23");
  await page.click('button[type="submit"]');
  await expect(page.locator("#count-total")).toHaveText("1");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("0");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:75");
  await page.click('button[type="submit"]');
  await expect(page.locator("#count-total")).toHaveText("2");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("1");

  await page.fill("#telemetry-input", "SAT1|BAT:10|TEMP:23");
  await page.click('button[type="submit"]');
  await expect(page.locator("#count-total")).toHaveText("3");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("2");

  await page.fill("#telemetry-input", "SAT1|BAT:82");
  await page.click('button[type="submit"]');
  await expect(page.locator("#feedback")).toContainText("Erreur :");
  await expect(page.locator("#count-total")).toHaveText("3");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("2");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(3);
});

test("filtre l'affichage du journal sans modifier les données archivées ni les compteurs", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23");
  await page.click('button[type="submit"]');
  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:75");
  await page.click('button[type="submit"]');
  await page.fill("#telemetry-input", "SAT1|BAT:10|TEMP:23");
  await page.click('button[type="submit"]');

  await expect(page.locator("#telemetry-rows tr")).toHaveCount(3);

  await page.selectOption("#status-filter", "ok");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(1);
  await expect(page.locator("#telemetry-rows")).toContainText("23°C");
  await expect(page.locator("#telemetry-rows")).not.toContainText("75°C");
  await expect(page.locator("#count-total")).toHaveText("3");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("2");

  await page.selectOption("#status-filter", "alert");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(2);
  await expect(page.locator("#telemetry-rows")).toContainText("75°C");
  await expect(page.locator("#telemetry-rows")).toContainText("10%");
  await expect(page.locator("#count-total")).toHaveText("3");

  await page.selectOption("#status-filter", "all");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(3);
});

test("affiche un message dédié lorsque aucune trame archivée ne correspond au filtre", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23");
  await page.click('button[type="submit"]');

  await page.selectOption("#status-filter", "alert");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(0);
  await expect(page.locator("#empty-log")).toBeVisible();
  await expect(page.locator("#empty-log")).toContainText("Aucune trame");
  await expect(page.locator("#count-total")).toHaveText("1");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("0");
});
