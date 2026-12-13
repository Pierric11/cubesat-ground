function toValidDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Horodatage invalide");
  }
  return date;
}

/**
 * Parse une ligne de télémétrie simplifiée au format :
 * - v1 : "SAT1|BAT:78|TEMP:24|MODE:NOMINAL"
 * - v2 : "V2|SAT1|BAT:78|TEMP:24|SOLAR:1|MODE:NOMINAL"
 */
export function parseTelemetryFrame(rawLine, receivedAt = new Date()) {
  if (typeof rawLine !== "string" || rawLine.trim() === "") {
    return { valid: false, error: "Trame vide ou invalide" };
  }

  const parts = rawLine.trim().split("|");
  const isV2 = parts[0] === "V2";
  const offset = isV2 ? 1 : 0;

  const satId = parts[offset];
  if (!satId) {
    return { valid: false, error: "Identifiant satellite manquant" };
  }
  const minParts = offset + 1;
  if(parts.length <= minParts) {
    return { valid: false, error: "Aucune donnée fournie" };
  }
  const fields = {};
  for (let i = offset + 1; i < parts.length; i++) {
    const [key, value] = parts[i].split(":");
    if (!key || value === undefined) {
      return { valid: false, error: `Champ mal formé : ${parts[i]}` };
    }
    fields[key] = value;
  }

  for (const requiredField of ["BAT", "TEMP"]) {
    if (fields[requiredField] === undefined || fields[requiredField].trim() === "") {
      return { valid: false, error: `Champ ${requiredField} manquant` };
    }
  }

  const battery = Number(fields.BAT);
  const temp = Number(fields.TEMP);
  if (!Number.isFinite(battery) || !Number.isFinite(temp)) {
    return { valid: false, error: "Valeurs BAT ou TEMP invalides" };
  }

  const alertReasons = detectAlertReasons(battery, temp);
  const alert = alertReasons.length > 0;
  const timestamp = toValidDate(receivedAt).toISOString();

  return {
    valid: true,
    version: isV2 ? "v2" : "v1",
    satId,
    battery,
    temp,
    solarActive: isV2 ? fields.SOLAR === "1" : null,
    mode: fields.MODE || "UNKNOWN",
    alert,
    alertReasons,
    receivedAt: timestamp,
    raw: rawLine.trim(),
  };
}

export function evaluatePassWindow(elevationDeg, minElevationDeg = 15) {
  if (typeof elevationDeg !== "number" || Number.isNaN(elevationDeg)) {
    throw new Error("Élévation invalide");
  }
  return {
    visible: elevationDeg >= minElevationDeg,
    elevationDeg,
    minElevationDeg,
  };
}

/**
 * Calcule les compteurs (total, OK, ALERTE) à partir des trames archivées.
 */
export function computeTelemetryStats(frames) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { total: 0, ok: 0, alert: 0 };
  }

  let alertCount = 0;
  for (const frame of frames) {
    if (frame?.alert) {
      alertCount += 1;
    }
  }

  return {
    total: frames.length,
    ok: frames.length - alertCount,
    alert: alertCount,
  };
}

const VALID_FILTERS = new Set(["all", "ok", "alert"]);

/**
 * Retourne une vue filtrée des trames archivées sans modifier le tableau d'origine.
 */
export function filterTelemetryFrames(frames, filter = "all") {
  if (!VALID_FILTERS.has(filter)) {
    throw new Error(`Filtre d'état invalide : ${filter}`);
  }
  if (!Array.isArray(frames) || frames.length === 0) {
    return [];
  }
  if (filter === "all") {
    return [...frames];
  }
  const wantAlert = filter === "alert";
  return frames.filter((frame) => Boolean(frame?.alert) === wantAlert);
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

/**
 * Formate un horodatage UTC ISO-8601 en chaîne lisible (JJ/MM/AAAA HH:MM:SS UTC).
 */
export function formatTelemetryTimestamp(isoTimestamp) {
  if (typeof isoTimestamp !== "string" && !(isoTimestamp instanceof Date)) {
    throw new Error("Horodatage invalide");
  }
  const date = toValidDate(isoTimestamp);
  const day = pad2(date.getUTCDate());
  const month = pad2(date.getUTCMonth() + 1);
  const year = date.getUTCFullYear();
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds} UTC`;
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

const CSV_HEADER =
  "horodatage_utc,satellite,format,batterie,temperature,mode,etat";

/**
 * Sérialise les trames archivées au format CSV sans altérer les données source.
 */
export function formatTelemetryCsv(frames) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return CSV_HEADER;
  }

  const rows = frames.map((frame) =>
    [
      frame.receivedAt ?? "",
      frame.satId,
      frame.version,
      Number.isNaN(frame.battery) ? "" : frame.battery,
      Number.isNaN(frame.temp) ? "" : frame.temp,
      frame.mode,
      frame.alert ? "ALERTE" : "OK",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [CSV_HEADER, ...rows].join("\n");
}

/**
 * Identifie les motifs d'alerte selon les seuils existants (BAT < 20 ou TEMP > 45).
 */
export function detectAlertReasons(battery, temp) {
  const reasons = [];
  if (battery < 20) {
    reasons.push("Batterie faible");
  }
  if (temp > 45) {
    reasons.push("Température anormale");
  }
  return reasons;
}

/**
 * Formate la liste des motifs d'alerte pour affichage dans l'interface.
 */
export function formatAlertReasons(reasons) {
  if (!Array.isArray(reasons) || reasons.length === 0) {
    return "—";
  }
  return reasons.join(", ");
}

/**
 * Extrait l'historique des trames en alerte sans modifier les archives.
 */
export function getAlertHistory(frames) {
  return filterTelemetryFrames(frames, "alert");
}
