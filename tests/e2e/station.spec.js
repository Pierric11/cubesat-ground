import fs from "node:fs";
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

test("associe et affiche un horodatage UTC lisible pour chaque trame archivée", async ({ page }) => {
  await page.goto("/");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23|MODE:NOMINAL");
  await page.click('button[type="submit"]');

  const timeLocator = page.locator("#telemetry-rows tr").first().locator("time");
  await expect(timeLocator).toBeVisible();
  await expect(timeLocator).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
  );
  await expect(timeLocator).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} UTC/);
});

test("désactive l'export CSV sans trame puis exporte toutes les archives sans les altérer", async ({ page }) => {
  await page.goto("/");

  const exportBtn = page.locator("#export-csv-btn");
  await expect(exportBtn).toBeVisible();
  await expect(exportBtn).toHaveText("Exporter en CSV");
  await expect(exportBtn).toBeDisabled();
  await expect(page.locator("#export-scope-note")).toContainText("toutes les trames archivées");

  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23|MODE:NOMINAL");
  await page.click('button[type="submit"]');
  await page.fill("#telemetry-input", "SAT1|BAT:10|TEMP:23|MODE:SAFE");
  await page.click('button[type="submit"]');

  await expect(exportBtn).toBeEnabled();

  // Active un filtre d'affichage : l'export doit tout de même exporter toutes les archives
  await page.selectOption("#status-filter", "ok");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(1);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    exportBtn.click(),
  ]);

  expect(download.suggestedFilename()).toBe("telemetrie-cubesat.csv");
  const downloadPath = await download.path();
  const csvContent = fs.readFileSync(downloadPath, "utf8").trim();
  const lines = csvContent.split(/\r?\n/);

  expect(lines).toHaveLength(3);
  expect(lines[0]).toBe(
    "horodatage_utc,satellite,format,batterie,temperature,mode,etat"
  );
  expect(lines[1]).toMatch(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z,SAT1,v1,10,23,SAFE,ALERTE$/
  );
  expect(lines[2]).toMatch(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z,SAT1,v1,82,23,NOMINAL,OK$/
  );

  // Vérifie que les archives et compteurs restent intacts après export
  await expect(page.locator("#count-total")).toHaveText("2");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("1");
  await page.selectOption("#status-filter", "all");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(2);
});

test("affiche l'historique des alertes vide à l'ouverture", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /Historique des alertes/i })
  ).toBeVisible();
  await expect(page.locator("#alert-history-rows tr")).toHaveCount(0);
  await expect(page.locator("#empty-alerts")).toBeVisible();
  await expect(page.locator("#empty-alerts")).toContainText("Aucune alerte");
});

test("affiche le motif détaillé des alertes dans le journal et l'historique des alertes", async ({ page }) => {
  await page.goto("/");

  // 1. Trame OK -> aucun motif d'alerte dans le journal, absente de l'historique des alertes
  await page.fill("#telemetry-input", "SAT1|BAT:82|TEMP:23|MODE:NOMINAL");
  await page.click('button[type="submit"]');
  await expect(page.locator("#telemetry-rows tr").first()).toContainText("—");
  await expect(page.locator("#alert-history-rows tr")).toHaveCount(0);

  // 2. Batterie faible seule
  await page.fill("#telemetry-input", "SAT1|BAT:10|TEMP:23|MODE:SAFE");
  await page.click('button[type="submit"]');
  await expect(page.locator("#telemetry-rows tr").first()).toContainText("Batterie faible");

  // 3. Température anormale seule
  await page.fill("#telemetry-input", "SAT2|BAT:82|TEMP:75|MODE:NOMINAL");
  await page.click('button[type="submit"]');
  await expect(page.locator("#telemetry-rows tr").first()).toContainText("Température anormale");

  // 4. Anomalie multiple (batterie faible + température anormale)
  await page.fill("#telemetry-input", "SAT3|BAT:15|TEMP:60|MODE:SAFE");
  await page.click('button[type="submit"]');
  await expect(page.locator("#telemetry-rows tr").first()).toContainText(
    "Batterie faible, Température anormale"
  );

  // Vérifie l'historique des alertes (3 alertes uniquement, avec horodatage UTC, satellite et motifs)
  await expect(page.locator("#empty-alerts")).toBeHidden();
  const alertRows = page.locator("#alert-history-rows tr");
  await expect(alertRows).toHaveCount(3);
  await expect(alertRows.nth(0)).toContainText("SAT3");
  await expect(alertRows.nth(0)).toContainText("Batterie faible, Température anormale");
  await expect(alertRows.nth(0).locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
  );
  await expect(alertRows.nth(1)).toContainText("SAT2");
  await expect(alertRows.nth(1)).toContainText("Température anormale");
  await expect(alertRows.nth(2)).toContainText("SAT1");
  await expect(alertRows.nth(2)).toContainText("Batterie faible");

  // Le filtrage du journal principal sur OK ne vide pas l'historique des alertes ni les compteurs
  await page.selectOption("#status-filter", "ok");
  await expect(page.locator("#telemetry-rows tr")).toHaveCount(1);
  await expect(page.locator("#alert-history-rows tr")).toHaveCount(3);
  await expect(page.locator("#count-total")).toHaveText("4");
  await expect(page.locator("#count-ok")).toHaveText("1");
  await expect(page.locator("#count-alert")).toHaveText("3");
});
