/**
 * Builds src/frontend/src/assets/survival/tree-sprites.png from DawnLike trees.
 *
 * DawnLike draws every tree as a 16x16 tile on a fixed DB16-style palette. The
 * game draws a 32x32 tree with four independent sway bands, so this tool
 * remaps each source sprite onto its biome's five-tone tree ramp from
 * survivalTerrain.json, re-inks the outline with the art-style outline, scales
 * it 2x with nearest neighbours, and splits it into a trunk band plus three
 * canopy bands.
 *
 * Usage: node tools/tree-art/build.mjs [--preview]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  INK,
  loadDawnlike,
  remapSprite,
  rgb,
} from "../art-remap.mjs";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const terrain = JSON.parse(
  fs.readFileSync(
    path.join(root, "src/frontend/src/data/survivalTerrain.json"),
    "utf8",
  ),
);

/** DawnLike file names, without the .png extension. */
const SHAPES = {
  lightOak: "light oak nw ne sw se",
  darkOak: "dark oak nw ne sw se",
  bareOak: "bare oak nw ne sw se",
  lightSnowyOak: "light snowy oak nw ne sw se",
  darkSnowyBareOak: "dark snowy bare oak nw ne sw se",
  darkPine: "dark pine nw ne sw se",
  barePine: "bare pine nw ne sw se",
  blizzard: "blizzard tree_0",
  witheredBlizzard: "withered blizzard tree_0",
  evil: "evil tree_0",
  maelstrom: "maelstrom tree_0",
};

/** One shape per biome, in SURVIVAL_BIOMES order. */
const BIOME_SHAPES = [
  "lightOak", // 0 The meadow
  "darkOak", // 1 The Meereen
  "darkSnowyBareOak", // 2 The frozen swamp
  "bareOak", // 3 Windworn Rocky Slope
  "blizzard", // 4 Extremely cold
  "darkPine", // 5 Deep cedars
  "barePine", // 6 Ashes of the ground
  "lightSnowyOak", // 7 Hanaya
  "maelstrom", // 8 The fungus
  "lightOak", // 9 Willowbraid Delta
  "evil", // 10 Lamploom Hollows
  "witheredBlizzard", // 11 Glasswind Ridge
];

const VARIANTS = [
  { mirror: false, lean: 0 },
  { mirror: true, lean: 0 },
  { mirror: false, lean: 1 },
  { mirror: true, lean: 1 },
];

const TILE = 16;
const SCALE = 2;
const CELL = TILE * SCALE;
const BANDS = 4;
const COLUMNS = 16;

/** DawnLike's fixed palette, mapped onto the role it plays in a tree. */
const ROLES = {
  "140c1c": "ink",
  "452434": 0,
  "30346d": 0,
  "4d494d": 1,
  "346524": 1,
  "757161": 2,
  "6daa2c": 3,
  "8696a2": 3,
  dbd75d: 4,
  "6dc3cb": 4,
  d3aa9a: 4,
  d34549: 4,
  "597dcf": 1,
  "864d30": "bark2",
  d37d2c: "bark3",
};

async function loadSource(name) {
  const { data, width, height } = await loadDawnlike(
    name,
    path.join(root, ".cache/tree-art"),
  );
  if (width !== TILE || height !== TILE)
    throw new Error(`${name}: expected ${TILE}x${TILE}, got ${width}x${height}`);
  return data;
}

/** Recolors one 16x16 sprite onto a biome ramp; the outline becomes the spec ink. */
function remap(source, rampHex) {
  const ramp = rampHex.map(rgb);
  const bark = terrain.barkPalette.map(rgb);
  return remapSprite(source, {
    roles: ROLES,
    fallback: ramp,
    resolve: (role) => {
      if (role === "ink") return INK;
      if (role === "bark2") return bark[2];
      if (role === "bark3") return bark[3];
      return ramp[role];
    },
  });
}

const opaqueAt = (data, x, y) => data[(y * TILE + x) * 4 + 3] > 0;

function rowCounts(data) {
  return Array.from({ length: TILE }, (_, y) => {
    let n = 0;
    for (let x = 0; x < TILE; x++) if (opaqueAt(data, x, y)) n++;
    return n;
  });
}

/** The narrowest row in the lower half is the neck between canopy and trunk. */
function trunkRow(counts) {
  let best = 10;
  for (let y = 9; y < TILE - 1; y++) if (counts[y] < counts[best]) best = y;
  return best;
}

/** Cuts a band edge on the sparsest row near the requested split. */
function cutNear(counts, target, lo, hi) {
  let best = Math.max(lo, Math.min(hi, target));
  for (let y = Math.max(lo, target - 1); y <= Math.min(hi, target + 1); y++)
    if (counts[y] < counts[best]) best = y;
  return best;
}

/** Splits a sprite into trunk + three canopy bands, top band last. */
function splitBands(data, counts) {
  const top = counts.findIndex((n) => n > 0);
  const neck = trunkRow(counts);
  const height = neck - top;
  const cutA = cutNear(counts, top + Math.round(height / 3), top + 2, neck - 4);
  const cutB = cutNear(counts, top + Math.round((height * 2) / 3), cutA + 2, neck - 2);
  return [
    { y0: neck, y1: TILE },
    { y0: cutB, y1: neck },
    { y0: cutA, y1: cutB },
    { y0: 0, y1: cutA },
  ];
}

/** Nearest-neighbour 2x scale of one horizontal slice of a sprite. */
function scaleBand(data, y0, y1, { mirror, lean }, band) {
  const cell = Buffer.alloc(CELL * CELL * 4);
  const offset = band === 0 ? 0 : lean * SCALE;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < TILE; x++) {
      const s = (y * TILE + x) * 4;
      if (!data[s + 3]) continue;
      const dx = (mirror ? TILE - 1 - x : x) * SCALE + offset;
      const dy = y * SCALE;
      for (let yy = 0; yy < SCALE; yy++) {
        for (let xx = 0; xx < SCALE; xx++) {
          const tx = dx + xx;
          const ty = dy + yy;
          if (tx < 0 || ty < 0 || tx >= CELL || ty >= CELL) continue;
          const d = (ty * CELL + tx) * 4;
          cell[d] = data[s];
          cell[d + 1] = data[s + 1];
          cell[d + 2] = data[s + 2];
          cell[d + 3] = 255;
        }
      }
    }
  }
  return cell;
}

function blitCell(sheet, sheetW, cell, column, row) {
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const s = (y * CELL + x) * 4;
      if (!cell[s + 3]) continue;
      const d = ((row * CELL + y) * sheetW + column * CELL + x) * 4;
      sheet[d] = cell[s];
      sheet[d + 1] = cell[s + 1];
      sheet[d + 2] = cell[s + 2];
      sheet[d + 3] = 255;
    }
  }
}

const sources = {};
for (const name of new Set(Object.values(SHAPES))) sources[name] = await loadSource(name);

const treesPerBiome = VARIANTS.length;
const treeCount = BIOME_SHAPES.length * treesPerBiome;
const cells = treeCount * BANDS;
const rows = Math.ceil(cells / COLUMNS);
const sheetW = COLUMNS * CELL;
const sheetH = rows * CELL;
const sheet = Buffer.alloc(sheetW * sheetH * 4);
const report = [];

BIOME_SHAPES.forEach((shape, biome) => {
  const source = sources[SHAPES[shape]];
  const remapped = remap(source, terrain.treePalettes[biome]);
  const counts = rowCounts(remapped);
  const bands = splitBands(remapped, counts);
  VARIANTS.forEach((variant, v) => {
    const tree = biome * treesPerBiome + v;
    bands.forEach((band, b) => {
      const index = tree * BANDS + b;
      blitCell(
        sheet,
        sheetW,
        scaleBand(remapped, band.y0, band.y1, variant, b),
        index % COLUMNS,
        Math.floor(index / COLUMNS),
      );
    });
  });
  report.push(`${biome} ${shape} trunk=${bands[0].y0} bands=${bands.map((b) => `${b.y0}-${b.y1}`).join(",")}`);
});

const png = encodeRgbaPng(sheetW, sheetH, sheet);
const assetPath = path.join(root, "src/frontend/src/assets/survival/tree-sprites.png");
fs.writeFileSync(assetPath, png);

const meta = {
  tile: CELL,
  columns: COLUMNS,
  bands: BANDS,
  variants: treesPerBiome,
  trees: BIOME_SHAPES.map((_, biome) =>
    VARIANTS.map((__, v) => biome * treesPerBiome + v),
  ),
};
const treeLines = meta.trees.map((cells) => `    [${cells.join(", ")}]`).join(",\n");
const metadata = [
  "{",
  `  "tile": ${meta.tile},`,
  `  "columns": ${meta.columns},`,
  `  "bands": ${meta.bands},`,
  `  "variants": ${meta.variants},`,
  '  "trees": [',
  treeLines,
  "  ]",
  "}",
  "",
].join("\n");
fs.writeFileSync(
  path.join(root, "src/frontend/src/data/survivalTreeSheet.json"),
  metadata,
);

console.log(report.join("\n"));
console.log(
  `${path.relative(root, assetPath)} ${sheetW}x${sheetH}, ${treeCount} trees, ${cells} cells`,
);

if (process.argv.includes("--preview")) {
  const out = path.join(root, ".cache/tree-art/preview.png");
  const preview = await sharp(sheet, { raw: { width: sheetW, height: sheetH, channels: 4 } })
    .flatten({ background: "#26402c" })
    .resize(sheetW * 2, sheetH * 2, { kernel: "nearest" })
    .png()
    .toBuffer();
  fs.writeFileSync(out, preview);
  console.log(path.relative(root, out));
}
