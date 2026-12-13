import test from "node:test";
import assert from "node:assert/strict";
import {
  parseTelemetryFrame,
  evaluatePassWindow,
  computeTelemetryStats,
  filterTelemetryFrames,
} from "../../src/telemetry.js";

test("parse une trame v1 nominale", () => {
  const res = parseTelemetryFrame("SAT1|BAT:85|TEMP:21|MODE:NOMINAL");
  assert.equal(res.valid, true);
  assert.equal(res.version, "v1");
  assert.equal(res.satId, "SAT1");
  assert.equal(res.battery, 85);
  assert.equal(res.temp, 21);
  assert.equal(res.alert, false);
});

test("parse une trame v2 avec champ SOLAR", () => {
  const res = parseTelemetryFrame("V2|SAT1|BAT:64|TEMP:28|SOLAR:1|MODE:PAYLOAD");
  assert.equal(res.valid, true);
  assert.equal(res.version, "v2");
  assert.equal(res.solarActive, true);
  assert.equal(res.alert, false);
});

test("déclenche une alerte si batterie faible", () => {
  const res = parseTelemetryFrame("SAT1|BAT:15|TEMP:22|MODE:SAFE");
  assert.equal(res.valid, true);
  assert.equal(res.alert, true);
});

test("rejette une trame vide", () => {
  const res = parseTelemetryFrame("   ");
  assert.equal(res.valid, false);
});

test("rejette une trame sans |", () => {
  const res = parseTelemetryFrame("FOO");
  assert.equal(res.valid, false);
});

test("évalue correctement la fenêtre de passage", () => {
  assert.equal(evaluatePassWindow(20, 15).visible, true);
  assert.equal(evaluatePassWindow(10, 15).visible, false);
});

test("rejette une trame v1 tronquée sans champ TEMP", () => {
  const res = parseTelemetryFrame("SAT1|BAT:80|MODE:NOMINAL");
  assert.equal(res.valid, false);
});

test("rejette une trame sans champ BAT ou avec valeurs non numériques", () => {
  assert.equal(parseTelemetryFrame("SAT1|TEMP:22|MODE:NOMINAL").valid, false);
  assert.equal(parseTelemetryFrame("SAT1|BAT:|TEMP:22|MODE:NOMINAL").valid, false);
  assert.equal(parseTelemetryFrame("SAT1|BAT:abc|TEMP:22|MODE:NOMINAL").valid, false);
  assert.equal(parseTelemetryFrame("SAT1|BAT:80|TEMP:xyz|MODE:NOMINAL").valid, false);
});

test("calcule des compteurs à zéro lorsqu'aucune trame n'est archivée", () => {
  assert.deepEqual(computeTelemetryStats([]), { total: 0, ok: 0, alert: 0 });
  assert.deepEqual(filterTelemetryFrames([], "all"), []);
  assert.deepEqual(filterTelemetryFrames([], "ok"), []);
  assert.deepEqual(filterTelemetryFrames([], "alert"), []);
});

test("compte les trames totales, OK et ALERTE selon la détection existante", () => {
  const frames = [
    parseTelemetryFrame("SAT1|BAT:82|TEMP:23"),
    parseTelemetryFrame("SAT1|BAT:82|TEMP:75"),
    parseTelemetryFrame("SAT1|BAT:10|TEMP:23"),
  ];

  assert.equal(frames[0].alert, false);
  assert.equal(frames[1].alert, true);
  assert.equal(frames[2].alert, true);
  assert.equal(parseTelemetryFrame("SAT1|BAT:82").valid, false);

  assert.deepEqual(computeTelemetryStats(frames), {
    total: 3,
    ok: 1,
    alert: 2,
  });
});

test("filtre les trames par état sans modifier le tableau d'origine", () => {
  const okFrame = parseTelemetryFrame("SAT1|BAT:82|TEMP:23");
  const highTempFrame = parseTelemetryFrame("SAT1|BAT:82|TEMP:75");
  const lowBatFrame = parseTelemetryFrame("SAT1|BAT:10|TEMP:23");
  const archive = [okFrame, highTempFrame, lowBatFrame];

  const all = filterTelemetryFrames(archive, "all");
  const okOnly = filterTelemetryFrames(archive, "ok");
  const alertOnly = filterTelemetryFrames(archive, "alert");

  assert.deepEqual(all, archive);
  assert.notEqual(all, archive);
  assert.deepEqual(okOnly, [okFrame]);
  assert.deepEqual(alertOnly, [highTempFrame, lowBatFrame]);
  assert.equal(archive.length, 3);
});

test("rejette un filtre d'état inconnu", () => {
  assert.throws(
    () => filterTelemetryFrames([], "invalid"),
    /Filtre d'état invalide/
  );
});
