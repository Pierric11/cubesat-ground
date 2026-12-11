---
name: playwright-e2e
description: >-
  Writes, runs, and debugs Playwright acceptance and end-to-end tests in
  tests/e2e/ against the local http-server configured in playwright.config.js.
  Use this skill when creating or updating E2E scenarios, running
  npm run test:e2e, or diagnosing Playwright failures and reports.
---

# Tests d'acceptation Playwright (`tests/e2e/`)

Workflow dédié aux tests fonctionnels et d'acceptation exécutés avec `@playwright/test` sur `http://127.0.0.1:4173`.

## Configuration du projet
- Fichier de configuration : `playwright.config.js` (`testDir: "./tests/e2e"`, `timeout: 30_000`, `headless: true`).
- Serveur web automatique : `npx http-server src -p 4173 -c-1` (`reuseExistingServer: !process.env.CI`).
- Sélecteurs actuels dans `src/index.html` :
  - `#elevation-input`, `#pass-status` (`data-visible="true|false"`)
  - `#telemetry-form`, `#telemetry-input`, bouton `button[type="submit"]`
  - `#feedback` (classes `feedback ok`, `feedback alert`, `feedback error`)
  - `#telemetry-rows` (`tbody` des trames archivées)

## Bonnes pratiques d'écriture (ATDD)
1. Importer `{ test, expect } from "@playwright/test"`.
2. Commencer chaque scénario par `await page.goto("/")` pour repartir d'un journal vide (`history` en mémoire dans `src/app.js`).
3. Formuler des scénarios orientés utilisateur en français (ex. archivage v1/v2, déclenchement d'alerte batterie/température, changement de fenêtre de passage, rejet d'une trame invalide).
4. Utiliser exclusivement des assertions web-first (`toBeVisible`, `toContainText`, `toHaveCount`, `toHaveAttribute`, `toHaveClass`) et éviter `page.waitForTimeout`.

## Exécution et diagnostic
1. Lancer toute la suite E2E :
   ```bash
   npm run test:e2e
   ```
2. Lancer un seul fichier ou un test filtré par titre :
   ```bash
   npx playwright test tests/e2e/station.spec.js -g "nom du test"
   ```
3. Si Chromium manque en local :
   ```bash
   npx playwright install chromium
   ```
4. En cas d'échec, inspecter la sortie console et les artefacts générés dans `test-results/` ou `playwright-report/` sans modifier les assertions pour masquer un défaut réel.

## Validation
- Tous les tests de `tests/e2e/` passent via `npm run test:e2e` avec le serveur démarré par Playwright (ou `npm start` déjà actif).
