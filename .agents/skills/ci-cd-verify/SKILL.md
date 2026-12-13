---
name: ci-cd-verify
description: >-
  Verifies that local changes satisfy the GitHub Actions CI/CD pipeline
  (.github/workflows/ci-cd.yml) and GitHub Pages static deployment constraints
  before committing or pushing. Use this skill when preparing a commit or PR,
  modifying workflows, or debugging CI/CD failures.
---

# Vérification CI/CD et GitHub Pages

Workflow aligné sur `.github/workflows/ci-cd.yml` pour garantir que le job `test-and-verify` passe et que `deploy-pages` publie une application fonctionnelle.

## Ce que vérifie la CI (`.github/workflows/ci-cd.yml`)
1. **Job `test-and-verify`** (sur `push` et `pull_request` vers `main`, Node `24`) :
   - `npm ci`
   - `npm run test:coverage` (tests unitaires `node --test --experimental-test-coverage` + `coverage/lcov.info`)
   - `npm run badge:coverage` (génération locale de `.github/badges/coverage.svg`)
   - `npx playwright install --with-deps --only-shell chromium`
   - `npm run test:e2e`
   - Upload de `coverage/lcov.info` et de `playwright-report/` (en cas d'échec).
2. **Job `update-coverage-badge`** (sur `push` ou `workflow_dispatch` vers `main` après succès de `test-and-verify`) :
   - Publie `coverage.svg` sur la branche orpheline dédiée `badges` uniquement si le fichier a changé, sans créer de commit sur `main`.
3. **Jobs `package-pages` → `deploy-pages`** (après succès de `test-and-verify`) :
   - `package-pages` empaquette uniquement `src/` via `actions/upload-pages-artifact@v5`.
   - `deploy-pages` (`needs: package-pages`) déploie l'artefact `github-pages` sur GitHub Pages et expose `outputs.page_url`.
4. **Job `smoke-test`** (`needs: deploy-pages`) :
   - Exécute `npm run test:smoke` (`playwright.smoke.config.js`) contre `SMOKE_URL=${{ needs.deploy-pages.outputs.page_url }}` après déploiement.
   - Upload `playwright-report-smoke/` en cas d'échec.

## Checklist de vérification locale
1. **Contrôle statique de `src/`** :
   - Vérifier que `src/index.html`, `src/app.js`, `src/telemetry.js` et `src/styles.css` n'utilisent que des chemins relatifs (`./...`) et aucune dépendance hors de `src/`.
   - Vérifier que `package-lock.json` est à jour si `package.json` a changé (`npm ci` en CI échoue en cas de désynchronisation).
2. **Exécution complète des tests** :
   ```bash
   npm test
   ```
   (enchaîne `npm run test:unit` puis `npm run test:e2e`).
3. **Vérification du dépôt Git** :
   ```bash
   git status
   ```
   - S'assurer qu'aucun fichier généré (`playwright-report/`, `test-results/`, `node_modules/`) n'est prêt à être suivi.
   - Si `.github/workflows/ci-cd.yml` a été modifié, vérifier la cohérence des versions d'actions, des permissions (`contents: read`, `pages: write`, `id-token: write`) et des commandes npm.

## Validation
- `npm test` réussit sans erreur (ou les échecs attendus en phase Rouge ATDD sont explicitement identifiés) et `src/` reste autonome pour un hébergement statique GitHub Pages.
