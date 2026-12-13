import { test, expect } from "@playwright/test";

const MAX_ATTEMPTS = Number(process.env.SMOKE_ATTEMPTS ?? 5);
const RETRY_DELAY_MS = Number(process.env.SMOKE_RETRY_DELAY_MS ?? 5_000);

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isIgnorableFaviconUrl(url) {
  return url.endsWith("/favicon.ico");
}

test("vérifie l'application déployée sur GitHub Pages (Smoke Test)", async ({ page }) => {
  const targetUrl = process.env.SMOKE_URL?.trim();
  if (!targetUrl) {
    throw new Error(
      "La variable d'environnement SMOKE_URL est requise pour exécuter le smoke test."
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error(`URL SMOKE_URL invalide : "${targetUrl}"`);
  }

  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const pageErrors = [];
    const consoleErrors = [];
    const failedAssetResponses = [];
    const requestFailures = [];

    const onPageError = (error) => {
      pageErrors.push(error.message);
    };
    const onConsole = (msg) => {
      if (msg.type() === "error" && !msg.text().includes("favicon.ico")) {
        consoleErrors.push(msg.text());
      }
    };
    const onResponse = (response) => {
      if (response.status() >= 400 && !isIgnorableFaviconUrl(response.url())) {
        failedAssetResponses.push(`${response.status()} ${response.url()}`);
      }
    };
    const onRequestFailed = (request) => {
      if (!isIgnorableFaviconUrl(request.url())) {
        const reason = request.failure()?.errorText ?? "échec réseau";
        requestFailures.push(`${request.url()} (${reason})`);
      }
    };

    page.on("pageerror", onPageError);
    page.on("console", onConsole);
    page.on("response", onResponse);
    page.on("requestfailed", onRequestFailed);

    try {
      const response = await page.goto(parsedUrl.toString(), {
        waitUntil: "domcontentloaded",
      });

      expect(response, "Aucune réponse HTTP reçue lors du chargement initial").not.toBeNull();
      expect(
        response.status(),
        `Réponse HTTP invalide pour ${parsedUrl.toString()}`
      ).toBe(200);

      await expect(page).toHaveTitle(/CubeSat 3U/i);
      await expect(
        page.getByRole("heading", { name: /Station Sol CubeSat 3U/i })
      ).toBeVisible();

      await expect(page.locator("#elevation-input")).toBeVisible();
      await expect(page.locator("#telemetry-form")).toBeVisible();
      await expect(page.locator("#telemetry-input")).toBeVisible();
      await expect(page.locator("#pass-status")).toBeVisible();
      await expect(page.locator("#pass-status")).toContainText("Passage actif");
      await expect(page.locator("#telemetry-rows")).toBeAttached();

      expect(
        pageErrors,
        `Erreurs JavaScript non interceptées : ${pageErrors.join(" | ")}`
      ).toEqual([]);
      expect(
        consoleErrors,
        `Erreurs console navigateur : ${consoleErrors.join(" | ")}`
      ).toEqual([]);
      expect(
        failedAssetResponses,
        `Ressources HTTP en erreur : ${failedAssetResponses.join(" | ")}`
      ).toEqual([]);
      expect(
        requestFailures,
        `Requêtes réseau échouées : ${requestFailures.join(" | ")}`
      ).toEqual([]);

      console.log(
        `[smoke] Succès à la tentative ${attempt}/${MAX_ATTEMPTS} sur ${parsedUrl.toString()}`
      );
      return;
    } catch (error) {
      lastError = error;
      console.error(
        `[smoke] Tentative ${attempt}/${MAX_ATTEMPTS} échouée sur ${parsedUrl.toString()} : ${error.message}`
      );
      if (attempt < MAX_ATTEMPTS) {
        console.log(
          `[smoke] Nouvelle tentative dans ${RETRY_DELAY_MS} ms (délai de propagation GitHub Pages)...`
        );
        await wait(RETRY_DELAY_MS);
      }
    } finally {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
      page.off("response", onResponse);
      page.off("requestfailed", onRequestFailed);
    }
  }

  throw lastError;
});
