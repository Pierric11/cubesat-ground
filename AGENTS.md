# AGENTS.md — Station Sol CubeSat 3U (MVP)

## Présentation du projet
Application web statique (Vanilla JS, ES Modules, HTML/CSS) simulant la réception, le décodage et l'archivage de télémétrie d'une station sol CubeSat 3U.

- **Langue du projet** : Français (interface utilisateur, messages d'erreur, libellés de tests, documentation).
- **Stack technique** :
  - Node.js `>=22` (CI sur Node `24`), ES Modules natifs (`"type": "module"` dans `package.json`).
  - Serveur statique local : `http-server` (`npm start` sur `http://127.0.0.1:4173`).
  - Tests unitaires : `node --test` + `node:assert/strict` (`tests/unit/*.test.js`).
  - Tests d'acceptation / E2E : `@playwright/test` (`tests/e2e/*.spec.js`, configuré dans `playwright.config.js`).
  - CI/CD : GitHub Actions (`.github/workflows/ci-cd.yml`) — job `test-and-verify` puis déploiement statique de `src/` via `deploy-pages` sur GitHub Pages.

## Commandes de référence
- `npm start` : démarre le serveur local sur `http://127.0.0.1:4173`.
- `npm run test:unit` : exécute les tests unitaires (`node --test tests/unit/*.test.js`).
- `npm run test:e2e` : exécute les tests fonctionnels Playwright (`playwright test`).
- `SMOKE_URL=<url> npm run test:smoke` : exécute le test de fumée post-déploiement (`playwright test -c playwright.smoke.config.js`).
- `npm test` : exécute les tests unitaires puis les tests E2E.

## Contraintes d'architecture strictes
1. **Zéro étape de build** : le workflow `deploy-pages` publie directement le dossier `src/`. Aucun bundler, transpiler (TypeScript/JSX), ni import vers `node_modules` n'est autorisé dans `src/`.
2. **Séparation domaine / interface** : la logique métier (décodage des trames, validation, seuils d'alerte, fenêtre de passage) réside dans `src/telemetry.js` sous forme de fonctions pures sans dépendance au DOM. L'orchestration DOM reste dans `src/app.js`.
3. **Intégrité des tests** : ne jamais affaiblir, contourner ou supprimer une assertion existante pour faire passer un test ; corriger l'implémentation ou mettre à jour le comportement attendu de façon explicite.

## Méthodologie ATDD (Acceptance Test-Driven Development)
Toute nouvelle fonctionnalité ou correction de comportement suit la double boucle ATDD :
1. **Critères d'acceptation** : formuler le comportement attendu côté opérateur (Étant donné / Quand / Alors).
2. **Boucle externe — Rouge (E2E)** : écrire ou adapter le test d'acceptation Playwright dans `tests/e2e/` et vérifier avec `npm run test:e2e` qu'il échoue pour la bonne raison.
3. **Boucle interne — TDD unitaire** : pour toute règle métier, écrire d'abord les tests unitaires dans `tests/unit/` (`npm run test:unit`), implémenter le minimum nécessaire dans `src/telemetry.js`, puis refactoriser.
4. **Boucle externe — Vert & Vérification** : raccorder à `src/app.js` / `src/index.html` / `src/styles.css`, vérifier que `npm test` passe intégralement et qu'aucun artefact généré (`playwright-report/`, `test-results/`) n'est commité.

## Skills disponibles
Consulter et activer les skills dans `.agents/skills/` selon le besoin :
- `atdd-cycle` : pilotage complet d'une fonctionnalité ou d'un correctif en ATDD.
- `playwright-e2e` : écriture, exécution et diagnostic des tests d'acceptation Playwright.
- `telemetry-unit-test` : tests unitaires `node --test` sur `src/telemetry.js`.
- `ci-cd-verify` : vérification locale avant push vis-à-vis de `.github/workflows/ci-cd.yml`.
- `coverage-badge` : ajout réutilisable d'une mesure de couverture et d'un badge SVG local sans service tiers.
