import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  parseLcov,
  formatPercentage,
  pickBadgeColor,
  renderCoverageBadgeSvg,
  generateCoverageBadge,
} from "../../scripts/coverage-badge.mjs";

test("calcule la couverture totale à partir des lignes LF et LH d'un rapport LCOV", () => {
  const lcov = [
    "TN:",
    "SF:src/telemetry.js",
    "LF:40",
    "LH:38",
    "end_of_record",
    "SF:src/app.js",
    "LF:10",
    "LH:7",
    "end_of_record",
  ].join("\n");

  const stats = parseLcov(lcov);
  assert.deepEqual(stats, {
    linesFound: 50,
    linesHit: 45,
    percentage: 90,
  });
});

test("retourne 0% quand le rapport LCOV est vide ou sans lignes instrumentées", () => {
  assert.deepEqual(parseLcov(""), {
    linesFound: 0,
    linesHit: 0,
    percentage: 0,
  });
});

test("choisit la couleur et le formatage du badge selon le pourcentage", () => {
  assert.equal(formatPercentage(100), "100%");
  assert.equal(formatPercentage(87.5), "87.5%");
  assert.equal(formatPercentage(null), "en attente");

  assert.equal(pickBadgeColor(95), "#4c1");
  assert.equal(pickBadgeColor(85), "#97ca00");
  assert.equal(pickBadgeColor(70), "#dfb317");
  assert.equal(pickBadgeColor(45), "#fe7d37");
  assert.equal(pickBadgeColor(20), "#e05d44");
  assert.equal(pickBadgeColor(null), "#9f9f9f");
});

test("génère un SVG autonome valide contenant le libellé et le pourcentage", () => {
  const svg = renderCoverageBadgeSvg(92.5, "couverture");
  assert.match(svg, /^<svg\s[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /aria-label="couverture: 92\.5%"/);
  assert.match(svg, />couverture</);
  assert.match(svg, />92\.5%</);
  assert.match(svg, /#4c1/);
  assert.match(svg, /<\/svg>\s*$/);
});

test("écrit le fichier SVG depuis un fichier lcov.info temporaire", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cubesat-cov-"));
  const lcovPath = path.join(tmpDir, "lcov.info");
  const outputPath = path.join(tmpDir, "badges", "coverage.svg");

  fs.writeFileSync(
    lcovPath,
    "SF:src/telemetry.js\nLF:20\nLH:17\nend_of_record\n",
    "utf8"
  );

  const result = generateCoverageBadge({ lcovPath, outputPath });
  assert.equal(result.percentage, 85);
  assert.equal(fs.existsSync(outputPath), true);

  const written = fs.readFileSync(outputPath, "utf8");
  assert.match(written, />85%</);
  assert.match(written, /#97ca00/);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
