---
name: atdd-cycle
description: >-
  Guides the full Acceptance Test-Driven Development (ATDD) outer and inner
  loops for the CubeSat 3U ground station project using Playwright E2E tests
  and Node.js native unit tests (node --test). Use this skill whenever
  implementing a new feature, changing telemetry rules, fixing a behavioral
  bug, or working from user acceptance criteria.
---

# Cycle ATDD — Station Sol CubeSat 3U

Ce workflow applique la double boucle **ATDD** (boucle externe Playwright + boucle interne `node --test`) sur l'architecture statique `src/` du projet.

## Étapes

### 1. Formaliser les critères d'acceptation
Traduire la demande en scénarios observables côté opérateur :
- **Étant donné** l'état initial de l'interface (`http://127.0.0.1:4173`, élévation par défaut `22°`, journal vide).
- **Quand** l'opérateur modifie l'élévation (`#elevation-input`) ou soumet une trame (`#telemetry-input` + `#telemetry-form`).
- **Alors** l'état visible (`#pass-status`, `#feedback`, `#telemetry-rows`) reflète exactement la règle métier attendue.

### 2. Boucle externe — Rouge (Test d'acceptation Playwright)
1. Ajouter ou compléter un test dans `tests/e2e/station.spec.js` (ou un nouveau `tests/e2e/*.spec.js`).
2. Exécuter uniquement le test ciblé :
   ```bash
   npx playwright test tests/e2e/station.spec.js
   ```
3. Vérifier que le test **échoue pour la bonne raison** (comportement manquant ou incorrect, et non erreur de syntaxe ou de serveur).

### 3. Boucle interne — TDD unitaire (`node --test`)
Si le comportement implique du parsing, de la validation ou un calcul métier :
1. **Rouge** : ajouter des cas unitaires (nominal, bornes, trame invalide/tronquée) dans `tests/unit/telemetry.test.js` et exécuter :
   ```bash
   npm run test:unit
   ```
2. **Vert** : implémenter le code minimal dans `src/telemetry.js` (fonctions pures, sans accès au DOM) jusqu'à ce que `npm run test:unit` passe.
3. **Refactoriser** : nettoyer la logique de `src/telemetry.js` en gardant `npm run test:unit` vert.

### 4. Boucle externe — Vert (Intégration UI)
1. Raccorder la logique dans `src/app.js` et, si nécessaire, mettre à jour `src/index.html` et `src/styles.css` (ES Modules natifs uniquement, aucun bundler ni dépendance npm côté `src/`).
2. Exécuter les tests d'acceptation :
   ```bash
   npm run test:e2e
   ```
3. Corriger jusqu'à ce que le nouveau test d'acceptation et les tests existants passent.

### 5. Vérification globale & Refactoring final
1. Refactoriser l'UI ou les tests si du code est dupliqué, sans changer les contrats observables.
2. Lancer la suite complète :
   ```bash
   npm test
   ```
3. Vérifier avec `git status` qu'aucun rapport temporaire (`playwright-report/`, `test-results/`) n'est suivi ou laissé prêt à être commité.
