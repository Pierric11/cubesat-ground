# Station Sol CubeSat 3U - MVP (Atelier DevOps)

![Couverture des tests](https://raw.githubusercontent.com/Pierric11/cubesat-ground/badges/coverage.svg)

Application web statique (Vanilla JS, ES Modules) simulant l'interface de réception, de décodage et d'archivage de télémétrie de la station sol du projet CubeSat 3U.

Ce dépôt sert de base à un atelier :
- d'intégration et de déploiement continus : GitHub Actions et GitHub Pages,
- de stratégie de tests automatisés : unitaires, fonctionnels, couverture, mutation, fumée
- de développement assisté par agent sous contraintes : Google Antigravity


## Architecture du projet

```text
cubesat-ground-mvp/
├── .github/
│   └── workflows/
│       └── ci-cd.yml          # Pipeline CI/CD (tests unitaires, E2E, déploiement Pages)
├── src/
│   ├── index.html             # Interface opérateur de la station sol
│   ├── styles.css             # Feuille de styles
│   ├── app.js                 # Gestion du DOM et journal de télémétrie
│   └── telemetry.js           # Décodage des trames (v1/v2) et calcul de fenêtre de passage
├── tests/
│   ├── unit/
│   │   └── telemetry.test.js  # Tests unitaires natifs Node.js (node --test)
│   └── e2e/
│       └── station.spec.js    # Tests fonctionnels de bout en bout (Playwright)
├── package.json
├── playwright.config.js
└── README.md
```

## Prérequis et démarrage local

* Node.js 22+ et npm

Installation des dépendances et lancement du serveur local :

```bash
npm ci
npm start
```

L'application est accessible sur `http://127.0.0.1:4173`.

## Format des trames de télémétrie

Le parseur (`src/telemetry.js`) prend en charge deux versions du format évolutif défini par le segment spatial[cite: 24, 31] :

* **Format `v1` :** `SAT1|BAT:85|TEMP:21|MODE:NOMINAL`
* **Format `v2` :** `V2|SAT1|BAT:64|TEMP:28|SOLAR:1|MODE:PAYLOAD`

Une alerte (`alert: true`) est déclenchée lorsque la batterie est inférieure à `20 %` (`BAT < 20`) ou que la température dépasse `45 °C` (`TEMP > 45`).

## Exécution des tests

| Commande | Rôle | Outil |
| :--- | :--- | :--- |
| `npm run test:unit` | Exécute les tests unitaires sur le parseur, les fenêtres de passage et le générateur de badge | `node --test` |
| `npm run test:coverage` | Exécute les tests unitaires avec couverture V8 native (`coverage/lcov.info`) | `node --test --experimental-test-coverage` |
| `npm run badge:coverage` | Génère le badge SVG local `.github/badges/coverage.svg` à partir de `coverage/lcov.info` | `scripts/coverage-badge.mjs` |
| `npm run test:e2e` | Exécute les tests fonctionnels dans un navigateur headless | Playwright |
| `npm run test:smoke` | Exécute le test de fumée post-déploiement sur `SMOKE_URL` | Playwright (`playwright.smoke.config.js`) |
| `npm test` | Enchaîne les tests unitaires puis les tests fonctionnels | `node --test` + Playwright |

## Pipeline CI/CD et environnements

Le workflow `.github/workflows/ci-cd.yml` est déclenché automatiquement à chaque `push` ou `pull_request` vers la branche `main` :

1. **Intégration & Vérification (`test-and-verify`) :**
   * Récupération des sources et installation des dépendances (`npm ci`).
   * Exécution des tests unitaires avec mesure native de la couverture (`npm run test:coverage`).
   * Génération locale du badge SVG (`npm run badge:coverage`) sans appel à un service tiers.
   * Exécution des tests fonctionnels (`npm run test:e2e`).
   * *Si un test échoue, le job s'arrête et bloque les étapes suivantes.*
2. **Actualisation du badge (`update-coverage-badge`) :**
   * Exécuté sur `push` ou `workflow_dispatch` vers `main` après réussite de `test-and-verify`.
   * Publie `coverage.svg` sur la branche orpheline dédiée `badges` uniquement si le badge a changé, sans jamais créer de commit automatique sur `main`.
3. **Empaquetage & Déploiement continu (`package-pages` → `deploy-pages`) :**
   * Exécuté après réussite de `test-and-verify`.
   * Empaquette et publie uniquement le contenu de `src/` sur **GitHub Pages**.
4. **Test de fumée post-déploiement (`smoke-test`) :**
   * Exécuté uniquement après réussite de `deploy-pages` sur l'URL déployée (`page_url`).
   * Vérifie la réponse HTTP `200`, le chargement de l'interface, la visibilité des éléments clés et l'absence d'erreurs JavaScript critiques (avec tentatives espacées pour la propagation GitHub Pages).

### Correspondance avec les environnements du cours

| Étape / Contexte | Environnement | Responsable / Déclenchement |
| :--- | :--- | :--- |
| Poste étudiant / espace de travail Antigravity | **Dev** | Développement local et exécution manuelle de `npm test` |
| Runner GitHub Actions (`test-and-verify`) | **Test / Préprod** | Exécution automatique sur `push` et `pull_request` |
| Déploiement GitHub Pages (`deploy-pages`) | **Prod (démo)** | Publication automatique sur `main` après validation CI |

