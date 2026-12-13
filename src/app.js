import {
  parseTelemetryFrame,
  evaluatePassWindow,
  computeTelemetryStats,
  filterTelemetryFrames,
  formatTelemetryTimestamp,
  formatTelemetryCsv,
  formatAlertReasons,
  getAlertHistory,
} from "./telemetry.js";

function createCell(doc, text) {
  const td = doc.createElement("td");
  td.textContent = text;
  return td;
}

function createTimestampCell(doc, isoTimestamp) {
  const td = doc.createElement("td");
  const timeEl = doc.createElement("time");
  timeEl.setAttribute("datetime", isoTimestamp);
  timeEl.textContent = formatTelemetryTimestamp(isoTimestamp);
  td.appendChild(timeEl);
  return td;
}

function buildTelemetryRow(doc, item) {
  const tr = doc.createElement("tr");
  tr.append(
    createTimestampCell(doc, item.receivedAt),
    createCell(doc, item.satId),
    createCell(doc, item.version),
    createCell(doc, Number.isNaN(item.battery) ? "N/A" : `${item.battery}%`),
    createCell(doc, Number.isNaN(item.temp) ? "N/A" : `${item.temp}°C`),
    createCell(doc, item.mode),
    createCell(doc, item.alert ? "ALERTE" : "OK"),
    createCell(doc, formatAlertReasons(item.alertReasons))
  );
  return tr;
}

function buildAlertHistoryRow(doc, item) {
  const tr = doc.createElement("tr");
  tr.append(
    createTimestampCell(doc, item.receivedAt),
    createCell(doc, item.satId),
    createCell(doc, formatAlertReasons(item.alertReasons))
  );
  return tr;
}

function downloadCsvFile(doc, filename, content) {
  const urlApi = doc.defaultView?.URL ?? URL;
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const objectUrl = urlApi.createObjectURL(blob);
  const link = doc.createElement("a");
  link.href = objectUrl;
  link.setAttribute("download", filename);
  doc.body.appendChild(link);
  link.click();
  link.remove();
  urlApi.revokeObjectURL(objectUrl);
}

export function initApp(doc = document) {
  const history = [];
  const form = doc.getElementById("telemetry-form");
  const input = doc.getElementById("telemetry-input");
  const elevationInput = doc.getElementById("elevation-input");
  const passStatus = doc.getElementById("pass-status");
  const feedback = doc.getElementById("feedback");
  const tbody = doc.getElementById("telemetry-rows");
  const countTotal = doc.getElementById("count-total");
  const countOk = doc.getElementById("count-ok");
  const countAlert = doc.getElementById("count-alert");
  const statusFilter = doc.getElementById("status-filter");
  const emptyLog = doc.getElementById("empty-log");
  const exportBtn = doc.getElementById("export-csv-btn");
  const alertHistoryRows = doc.getElementById("alert-history-rows");
  const emptyAlerts = doc.getElementById("empty-alerts");

  if (!form || !input || !tbody) return;

  const updatePass = () => {
    const elev = Number(elevationInput?.value ?? 0);
    try {
      const res = evaluatePassWindow(elev);
      passStatus.textContent = res.visible
        ? `Passage actif (${res.elevationDeg}° ≥ ${res.minElevationDeg}°)`
        : `Hors fenêtre (${res.elevationDeg}° < ${res.minElevationDeg}°)`;
      passStatus.dataset.visible = String(res.visible);
    } catch (err) {
      passStatus.textContent = err.message;
    }
  };

  const renderJournal = () => {
    const stats = computeTelemetryStats(history);
    if (countTotal) countTotal.textContent = String(stats.total);
    if (countOk) countOk.textContent = String(stats.ok);
    if (countAlert) countAlert.textContent = String(stats.alert);
    if (exportBtn) exportBtn.disabled = history.length === 0;

    const activeFilter = statusFilter?.value || "all";
    const visibleFrames = filterTelemetryFrames(history, activeFilter);

    tbody.replaceChildren(
      ...visibleFrames.map((item) => buildTelemetryRow(doc, item))
    );

    if (emptyLog) {
      emptyLog.hidden = visibleFrames.length > 0;
      emptyLog.textContent =
        history.length === 0
          ? "Aucune trame archivée."
          : "Aucune trame ne correspond au filtre sélectionné.";
    }

    const alertFrames = getAlertHistory(history);
    if (alertHistoryRows) {
      alertHistoryRows.replaceChildren(
        ...alertFrames.map((item) => buildAlertHistoryRow(doc, item))
      );
    }
    if (emptyAlerts) {
      emptyAlerts.hidden = alertFrames.length > 0;
    }
  };

  elevationInput?.addEventListener("input", updatePass);
  statusFilter?.addEventListener("change", renderJournal);
  exportBtn?.addEventListener("click", () => {
    if (history.length === 0) return;
    const csv = formatTelemetryCsv(history);
    downloadCsvFile(doc, "telemetrie-cubesat.csv", csv);
    if (feedback) {
      feedback.textContent = `Export CSV téléchargé (${history.length} trame(s) archivée(s)).`;
      feedback.className = "feedback ok";
    }
  });

  updatePass();
  renderJournal();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const parsed = parseTelemetryFrame(input.value);

    if (!parsed.valid) {
      feedback.textContent = `Erreur : ${parsed.error}`;
      feedback.className = "feedback error";
      return;
    }

    history.unshift(parsed);
    feedback.textContent = parsed.alert
      ? `Alerte détectée sur ${parsed.satId} (${parsed.version})`
      : `Trame ${parsed.version} archivée pour ${parsed.satId}`;
    feedback.className = parsed.alert ? "feedback alert" : "feedback ok";

    renderJournal();
    input.value = "";
  });
}

if (typeof document !== "undefined") {
  initApp(document);
}
