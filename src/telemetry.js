/**
 * Parse une ligne de télémétrie simplifiée au format :
 * - v1 : "SAT1|BAT:78|TEMP:24|MODE:NOMINAL"
 * - v2 : "V2|SAT1|BAT:78|TEMP:24|SOLAR:1|MODE:NOMINAL"
 */
export function parseTelemetryFrame(rawLine) {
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

  const alert = battery < 20 || temp > 45;

  return {
    valid: true,
    version: isV2 ? "v2" : "v1",
    satId,
    battery,
    temp,
    solarActive: isV2 ? fields.SOLAR === "1" : null,
    mode: fields.MODE || "UNKNOWN",
    alert,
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
