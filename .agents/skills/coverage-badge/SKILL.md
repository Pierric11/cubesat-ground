---
name: coverage-badge
description: >-
  Sets up automated test coverage measurement, generates a self-contained SVG
  coverage badge locally without third-party services, updates it in GitHub
  Actions, and embeds it in README.md. Use when asked to add a test coverage
  badge, configure native CI coverage reporting, or replicate this workflow on
  any repository.
---

# Badge de couverture autonome (sans service tiers)

Skill réutilisable pour mesurer automatiquement la couverture des tests en CI, générer localement un badge SVG (`.github/badges/coverage.svg`) sans service externe (ni Codecov, ni Coveralls, ni API Shields.io), l'actualiser sur GitHub et l'afficher dans `README.md`.

## Prérequis & adaptation au projet cible
1. Identifier le langage, le framework de test et la branche principale (`main`, `master`, etc.) du dépôt cible.
2. Vérifier quel format de couverture le runner produit :
   - **Node.js `>=22` (`node --test`)** : couverture V8 native via `--experimental-test-coverage` + `--test-reporter=lcov`.
   - **Vitest / Jest / c8 / pytest-cov / Go / etc.** : configurer la sortie au format LCOV (`coverage/lcov.info`).
3. Vérifier si un workflow GitHub Pages existe déjà afin de ne pas mélanger le badge avec le dossier statique déployé (ex. `src/`, `dist/`).

## Étapes

### 1. Configurer la mesure de couverture (LCOV)
- Pour **Node.js natif (`node --test`)**, ajouter un script npm multiplateforme (Windows `cmd.exe` + Linux `sh`) :
  ```json
  "test:coverage": "node --input-type=module -e \"import fs from 'node:fs'; fs.mkdirSync('coverage', { recursive: true });\" && node --test --experimental-test-coverage \"--test-coverage-include=src/**/*.js\" --test-reporter=spec --test-reporter-destination=stdout --test-reporter=lcov --test-reporter-destination=coverage/lcov.info tests/unit/*.test.js",
  "badge:coverage": "node scripts/coverage-badge.mjs"
  ```
- **Points de vigilance** :
  - Toujours créer le dossier `coverage/` avant `--test-reporter-destination=coverage/lcov.info`.
  - Toujours entourer `--test-coverage-include="..."` de guillemets doubles pour éviter l'expansion du glob par `sh`/`bash`.
  - Vérifier que `.gitignore` ignore `coverage/` et `.github/badges/` (pour ne pas versionner `lcov.info` ni le badge généré localement sur `main`).

### 2. Ajouter le générateur SVG local et ses tests (TDD)
1. Copier [coverage-badge.mjs](./scripts/coverage-badge.mjs) vers `scripts/coverage-badge.mjs` dans le dépôt cible (ou l'adapter si le projet n'utilise pas Node.js).
2. Écrire d'abord des tests unitaires couvrant `parseLcov`, `formatPercentage`, `pickBadgeColor`, `renderCoverageBadgeSvg` et `generateCoverageBadge` (cas nominal, LCOV vide, seuils de couleur, écriture disque).
3. Générer un badge initial pour valider le rendu avant le premier passage CI :
   - Avec couverture réelle disponible : `npm run test:coverage && npm run badge:coverage`
   - Sans exécution préalable : `node scripts/coverage-badge.mjs --pending` (crée `.github/badges/coverage.svg` avec `en attente`).

### 3. Intégrer le badge dans `README.md`
Ajouter le lien pointant vers le SVG hébergé sur la branche dédiée `badges` (sur dépôt public GitHub) juste sous le titre principal du `README.md` :
```markdown
![Couverture des tests](https://raw.githubusercontent.com/<proprietaire>/<depot>/badges/coverage.svg)
```
Cette approche évite tout commit automatique sur `main` (fini les conflits `rejected (fetch first)`), sans requête vers un service tiers ni pollution du dossier déployé sur Pages.

### 4. Mettre à jour le workflow GitHub Actions
S'appuyer sur le modèle [workflow-template.yml](./references/workflow-template.yml) :
1. **Job de test (`test-and-verify`)** (`permissions: contents: read`) :
   - Exécuter la commande de couverture (`npm run test:coverage`) puis `npm run badge:coverage`.
   - Publier `coverage/lcov.info` en artefact (optionnel).
   - Transférer `.github/badges/coverage.svg` via `actions/upload-artifact@v7` uniquement sur la branche cible (`push` ou `workflow_dispatch`).
2. **Job de mise à jour (`update-coverage-badge`)** (`needs: test-and-verify`, `permissions: contents: write`, `concurrency: group: "coverage-badge"`) :
   - Déclenché uniquement si `(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/<branche>'`.
   - Télécharger l'artefact dans `${{ runner.temp }}/coverage-badge` avec `actions/download-artifact@v8`.
   - Basculer sur la branche orpheline `badges` (ou la créer automatiquement si elle n'existe pas encore sur `origin`), copier `coverage.svg` à sa racine et ne commiter/pousser sur `badges` que si le SVG a changé.
3. **Coexistence avec GitHub Pages** :
   - Si le workflow déploie sur Pages, séparer `package-pages` (`actions/configure-pages` + `actions/upload-pages-artifact`) et `deploy-pages` (`needs: package-pages`, `actions/deploy-pages`) dans **deux jobs distincts** pour éviter la race condition d'indexation d'artefact lorsque plusieurs artefacts coexistent dans le même run.

## Validation
- Les tests unitaires (y compris ceux du générateur de badge) et la commande de couverture passent (`npm run test:coverage`).
- Le badge généré est un SVG XML valide et l'URL dans `README.md` correspond à `https://raw.githubusercontent.com/<proprietaire>/<depot>/badges/coverage.svg`.
- Le workflow CI/CD respecte le principe du moindre privilège (`contents: write` limité au job `update-coverage-badge`), ne crée aucun commit sur `main`, et les paramètres *Workflow permissions* du dépôt GitHub autorisent l'écriture par `GITHUB_TOKEN`.
