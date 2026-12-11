import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Parse un rapport LCOV et calcule le taux global de couverture des lignes.
 */
export function parseLcov(lcovContent) {
  if (typeof lcovContent !== "string" || lcovContent.trim() === "") {
    return { linesFound: 0, linesHit: 0, percentage: 0 };
  }

  let linesFound = 0;
  let linesHit = 0;
  let daFound = 0;
  let daHit = 0;

  for (const rawLine of lcovContent.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith("LF:")) {
      linesFound += Number(line.slice(3)) || 0;
    } else if (line.startsWith("LH:")) {
      linesHit += Number(line.slice(3)) || 0;
    } else if (line.startsWith("DA:")) {
      const [, hitsStr] = line.slice(3).split(",");
      daFound += 1;
      if ((Number(hitsStr) || 0) > 0) {
        daHit += 1;
      }
    }
  }

  const effectiveFound = linesFound > 0 ? linesFound : daFound;
  const effectiveHit = linesFound > 0 ? linesHit : daHit;

  if (effectiveFound === 0) {
    return { linesFound: 0, linesHit: 0, percentage: 0 };
  }

  const percentage = Math.round((effectiveHit / effectiveFound) * 1000) / 10;
  return {
    linesFound: effectiveFound,
    linesHit: effectiveHit,
    percentage,
  };
}

export function formatPercentage(percentage) {
  if (percentage === null || percentage === undefined || Number.isNaN(percentage)) {
    return "en attente";
  }
  return Number.isInteger(percentage)
    ? `${percentage}%`
    : `${percentage.toFixed(1)}%`;
}

export function pickBadgeColor(percentage) {
  if (percentage === null || percentage === undefined || Number.isNaN(percentage)) {
    return "#9f9f9f";
  }
  if (percentage >= 90) return "#4c1";
  if (percentage >= 80) return "#97ca00";
  if (percentage >= 60) return "#dfb317";
  if (percentage >= 40) return "#fe7d37";
  return "#e05d44";
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function estimateTextWidth(text) {
  return Math.max(36, Math.round(text.length * 6.5) + 14);
}

/**
 * Génère un badge SVG local autonome (sans service tiers).
 */
export function renderCoverageBadgeSvg(percentage, label = "couverture") {
  const valueText = formatPercentage(percentage);
  const color = pickBadgeColor(percentage);
  const labelWidth = estimateTextWidth(label);
  const valueWidth = estimateTextWidth(valueText);
  const totalWidth = labelWidth + valueWidth;
  const labelX = Math.round(labelWidth / 2);
  const valueX = labelWidth + Math.round(valueWidth / 2);
  const title = `${label}: ${valueText}`;

  const safeLabel = escapeXml(label);
  const safeValue = escapeXml(valueText);
  const safeTitle = escapeXml(title);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${safeTitle}">
  <title>${safeTitle}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>
    <rect width="${totalWidth}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">
    <text aria-hidden="true" x="${labelX}" y="15" fill="#010101" fill-opacity=".3">${safeLabel}</text>
    <text x="${labelX}" y="14">${safeLabel}</text>
    <text aria-hidden="true" x="${valueX}" y="15" fill="#010101" fill-opacity=".3">${safeValue}</text>
    <text x="${valueX}" y="14">${safeValue}</text>
  </g>
</svg>
`;
}

export function generateCoverageBadge({
  lcovPath = "coverage/lcov.info",
  outputPath = ".github/badges/coverage.svg",
  label = "couverture",
  pending = false,
} = {}) {
  let stats = { linesFound: 0, linesHit: 0, percentage: null };
  if (!pending) {
    const lcovContent = fs.readFileSync(lcovPath, "utf8");
    stats = parseLcov(lcovContent);
  }

  const svg = renderCoverageBadgeSvg(stats.percentage, label);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, svg, "utf8");

  return {
    ...stats,
    svg,
    outputPath,
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isMainModule()) {
  const args = process.argv.slice(2);
  const pending = args.includes("--pending");
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
  };

  const lcovPath = getArg("--lcov", "coverage/lcov.info");
  const outputPath = getArg("--out", ".github/badges/coverage.svg");
  const label = getArg("--label", "couverture");

  const result = generateCoverageBadge({ lcovPath, outputPath, label, pending });
  const summary = formatPercentage(result.percentage);
  console.log(
    `Badge de couverture généré (${outputPath}) : ${summary} (${result.linesHit}/${result.linesFound} lignes)`
  );
}
