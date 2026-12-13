# AGENTS.md — Suite de tests (`tests/`)

## Organisation ATDD
- **`tests/e2e/*.spec.js` (Tests d'acceptation — boucle externe)** :
  - Écrits avec `@playwright/test` (`import { test, expect } from "@playwright/test"`).
  - Expriment des scénarios observables par l'opérateur de la station sol (fenêtre de passage, décodage/archivage de trame, alertes, messages d'erreur).
  - S'appuient sur `baseURL: "http://127.0.0.1:4173"` et le `webServer` définis dans `playwright.config.js`.
  - Utiliser uniquement des assertions web-first (`await expect(locator).toContainText(...)`, `toHaveCount`, `toBeVisible`) — jamais de `waitForTimeout` arbitraire.
  - Privilégier les sélecteurs accessibles (`getByRole`, `getByLabel`) ou les IDs stables existants (`#telemetry-input`, `#elevation-input`, `#pass-status`, `#feedback`, `#telemetry-rows`).
- **`tests/unit/*.test.js` (Tests unitaires — boucle interne)** :
  - Écrits avec les modules natifs Node.js (`import test from "node:test"` et `import assert from "node:assert/strict"`).
  - Couvrent les cas nominaux, les cas limites (seuils `BAT = 20`, `TEMP = 45`, élévation `15°`) et les entrées invalides ou tronquées.
  - Doivent s'exécuter rapidement sans navigateur ni serveur HTTP.
- **`tests/smoke/*.spec.js` (Tests de fumée post-déploiement)** :
  - Configurés dans `playwright.smoke.config.js` (sans `webServer` local) et exécutés après `deploy-pages` via `npm run test:smoke` contre `SMOKE_URL`.

## Conventions de nommage et vérification
- Rédiger les intitulés `test("...", ...)` en français, sous forme d'énoncés comportementaux clairs.
- Avant de considérer une tâche terminée, exécuter `npm test` pour valider à la fois la boucle unitaire et la boucle d'acceptation.
