import test from "node:test";
import assert from "node:assert/strict";
import {
  parseTelemetryFrame,
  evaluatePassWindow,
  computeTelemetryStats,
  filterTelemetryFrames,
  formatTelemetryTimestamp,
  formatTelemetryCsv,
  detectAlertReasons,
  formatAlertReasons,
  getAlertHistory,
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

test("associe automatiquement un horodatage UTC ISO-8601 à chaque trame valide", () => {
  const fixedDate = new Date("2026-12-13T21:32:45.123Z");
  const res = parseTelemetryFrame("SAT1|BAT:82|TEMP:23", fixedDate);
  assert.equal(res.valid, true);
  assert.equal(res.receivedAt, "2026-12-13T21:32:45.123Z");

  const autoRes = parseTelemetryFrame("SAT1|BAT:82|TEMP:23");
  assert.match(
    autoRes.receivedAt,
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
  );

  assert.throws(
    () => parseTelemetryFrame("SAT1|BAT:82|TEMP:23", "date-invalide"),
    /Horodatage invalide/
  );
});

test("formate un horodatage UTC de manière lisible pour l'opérateur", () => {
  assert.equal(
    formatTelemetryTimestamp("2026-12-13T09:05:04.000Z"),
    "13/12/2026 09:05:04 UTC"
  );
  assert.throws(
    () => formatTelemetryTimestamp("invalide"),
    /Horodatage invalide/
  );
});

test("sérialise les trames archivées en CSV sans altérer les données d'origine", () => {
  const ts1 = new Date("2026-12-13T21:00:00.000Z");
  const ts2 = new Date("2026-12-13T21:05:10.000Z");
  const frameOk = parseTelemetryFrame("SAT1|BAT:82|TEMP:-5|MODE:NOMINAL", ts1);
  const frameAlert = parseTelemetryFrame(
    'V2|SAT,2|BAT:10|TEMP:50|SOLAR:1|MODE:SAFE"1',
    ts2
  );
  const archive = [frameAlert, frameOk];

  const csv = formatTelemetryCsv(archive);
  const lines = csv.split("\n");

  assert.equal(
    lines[0],
    "horodatage_utc,satellite,format,batterie,temperature,mode,etat"
  );
  assert.equal(
    lines[1],
    '2026-12-13T21:05:10.000Z,"SAT,2",v2,10,50,"SAFE""1",ALERTE'
  );
  assert.equal(
    lines[2],
    "2026-12-13T21:00:00.000Z,SAT1,v1,82,-5,NOMINAL,OK"
  );
  assert.equal(archive.length, 2);
});

test("génère uniquement l'en-tête CSV lorsqu'aucune trame n'est archivée", () => {
  assert.equal(
    formatTelemetryCsv([]),
    "horodatage_utc,satellite,format,batterie,temperature,mode,etat"
  );
});

test("identifie les motifs d'alerte selon les seuils existants sans nouveau seuil", () => {
  assert.deepEqual(detectAlertReasons(20, 45), []);
  assert.deepEqual(detectAlertReasons(19, 45), ["Batterie faible"]);
  assert.deepEqual(detectAlertReasons(20, 46), ["Température anormale"]);
  assert.deepEqual(detectAlertReasons(10, 60), [
    "Batterie faible",
    "Température anormale",
  ]);

  const nominal = parseTelemetryFrame("SAT1|BAT:20|TEMP:45|MODE:NOMINAL");
  assert.equal(nominal.alert, false);
  assert.deepEqual(nominal.alertReasons, []);

  const combined = parseTelemetryFrame("SAT1|BAT:15|TEMP:60|MODE:SAFE");
  assert.equal(combined.alert, true);
  assert.deepEqual(combined.alertReasons, [
    "Batterie faible",
    "Température anormale",
  ]);
});

test("formate les motifs d'alerte et extrait l'historique des alertes", () => {
  assert.equal(formatAlertReasons([]), "—");
  assert.equal(formatAlertReasons(["Batterie faible"]), "Batterie faible");
  assert.equal(
    formatAlertReasons(["Batterie faible", "Température anormale"]),
    "Batterie faible, Température anormale"
  );

  const ok = parseTelemetryFrame("SAT1|BAT:82|TEMP:23");
  const alert1 = parseTelemetryFrame("SAT2|BAT:10|TEMP:23");
  const alert2 = parseTelemetryFrame("SAT3|BAT:10|TEMP:75");
  const archive = [alert2, alert1, ok];

  const alertsOnly = getAlertHistory(archive);
  assert.deepEqual(alertsOnly, [alert2, alert1]);
  assert.equal(archive.length, 3);
  assert.deepEqual(getAlertHistory([]), []);
});
