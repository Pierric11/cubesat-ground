# AGENTS.md — Code source (`src/`)

## Règles de développement frontend & domaine
- **ES Modules natifs navigateur** : utiliser exclusivement des imports relatifs avec extension `.js` explicite (ex. `import { parseTelemetryFrame } from "./telemetry.js"`).
- **Aucune dépendance externe dans `src/`** : le dossier `src/` est servi tel quel par `http-server` et GitHub Pages.
- **Pureté de `src/telemetry.js`** :
  - Ne jamais accéder à `document`, `window` ou au DOM dans `src/telemetry.js`.
  - Toute fonction exportée doit pouvoir être importée et testée directement sous Node.js (`node --test`).
  - Respecter le format des trames (`v1` : `SAT1|BAT:85|TEMP:21|MODE:NOMINAL`, `v2` : `V2|SAT1|BAT:64|TEMP:28|SOLAR:1|MODE:PAYLOAD`) et les seuils d'alerte (`BAT < 20` ou `TEMP > 45`).
- **Gestion du DOM dans `src/app.js`** :
  - Conserver la signature testable `initApp(doc = document)`.
  - Garder les identifiants et rôles utilisés par l'UI et les tests d'acceptation (`#telemetry-form`, `#telemetry-input`, `#elevation-input`, `#pass-status`, `#feedback`, `#telemetry-rows`, `role="status"`).
  - Veiller à la sûreté d'affichage lors de l'injection de valeurs issues de trames brutes dans le DOM (éviter d'introduire des failles XSS si des champs textuels sont affichés).
- **Cohérence linguistique** : les messages affichés à l'opérateur (`#feedback`, `#pass-status`, erreurs de parsing) doivent rester en français.
