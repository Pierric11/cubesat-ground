---
name: telemetry-unit-test
description: >-
  Guides writing and running Node.js native unit tests (node --test and
  node:assert/strict) for the telemetry domain logic in src/telemetry.js. Use
  this skill when adding unit tests, testing v1/v2 frame parsing, alert
  thresholds, or pass-window calculations, or running npm run test:unit.
---

# Tests unitaires Télémétrie (`node --test`)

Workflow pour tester et faire évoluer la logique métier pure de `src/telemetry.js` avec le runner natif de Node.js (`>=22`).

## Contrat actuel de `src/telemetry.js`
- `parseTelemetryFrame(rawLine)` :
  - Format `v1` : `SAT1|BAT:85|TEMP:21|MODE:NOMINAL`
  - Format `v2` : `V2|SAT1|BAT:64|TEMP:28|SOLAR:1|MODE:PAYLOAD`
  - Retourne `{ valid: false, error }` si invalide, ou `{ valid: true, version, satId, battery, temp, solarActive, mode, alert, raw }`.
  - Seuil d'alerte : `BAT < 20` ou `TEMP > 45` (ou valeur numérique manquante/`NaN` selon les règles validées).
- `evaluatePassWindow(elevationDeg, minElevationDeg = 15)` :
  - Lève `Error("Élévation invalide")` si `elevationDeg` n'est pas un nombre valide.
  - Retourne `{ visible: elevationDeg >= minElevationDeg, elevationDeg, minElevationDeg }`.

## Étapes
1. Importer `test` depuis `"node:test"`, `assert` depuis `"node:assert/strict"`, et les fonctions depuis `"../../src/telemetry.js"`.
2. Couvrir systématiquement :
   - **Cas nominaux** (`v1`, `v2`, `SOLAR:0`/`1`, `MODE` par défaut).
   - **Cas limites** (`BAT:20` vs `BAT:19`, `TEMP:45` vs `TEMP:46`, `elevationDeg === 15`).
   - **Cas d'erreur** (chaîne vide, non-chaîne, identifiant satellite manquant, champ sans `:`, trame tronquée sans `BAT` ou `TEMP`, élévation `NaN` ou chaîne).
3. Exécuter la suite unitaire :
   ```bash
   npm run test:unit
   ```
4. Pour cibler un seul test lors du cycle TDD :
   ```bash
   node --test --test-name-pattern="motif" tests/unit/telemetry.test.js
   ```

## Validation
- `npm run test:unit` se termine avec le code de sortie `0` et `src/telemetry.js` reste dépourvu de toute référence au DOM.
