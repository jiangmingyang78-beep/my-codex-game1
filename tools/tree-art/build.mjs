/**
 * Survival trees, native 32px drawings. Run pnpm assets:trees [--preview].
 * The previous DawnLike import is credited in tree-sprites.LICENSE.txt.
 * These new branch profiles and leaf stamps use no imported sprite pixels.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { INK, rgb } from "../art-remap.mjs";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const terrain = JSON.parse(
  fs.readFileSync(
    path.join(root, "src/frontend/src/data/survivalTerrain.json"),
    "utf8",
  ),
);

const CELL = 32;
const BANDS = 4;
const COLUMNS = 16;
const BIOME_SHAPES = [
  "oak", "cedar", "bog", "bare", "frost", "pine",
  "ash", "bloom", "fungus", "willow", "thorn", "rime",
];

// Each tier has an outer bough and a shorter counterweight. Coordinates are
// the attachment points under the leaf pads, from lowest bough to leader.
const VARIANTS = [
  [[8, 20], [24, 18], [20, 13], [8, 11], [14, 8]],
  [[23, 21], [9, 17], [24, 14], [13, 12], [19, 9]],
  [[8, 19], [21, 20], [24, 12], [12, 14], [11, 7]],
  [[23, 18], [9, 21], [9, 13], [19, 14], [17, 7]],
];

// Digits select the five-tone biome ramp. The broken lower edges leave
// slivers of sky visible between the separate shelves of needles.
const cloud = [
  ".....4433.....",
  "...343323.33..",
  "..4322223322..",
  ".322211221112.",
  "22212001121112",
  ".1000..100001.",
  "00......0..0..",
];
const needles = [
  ".....43.......",
  "....43323..3..",
  "..332221232...",
  ".421112211123.",
  "21001111101122",
  "0..00.01..001.",
  "......0......0",
];
const tuft = [
  "...43....",
  "..32233..",
  ".3211222.",
  "211011112",
  "0.00.00.1",
];
const cap = [
  "....44433.....",
  "..44333223....",
  ".33223222233..",
  "3222222122123.",
  "11111111111111",
  ".000100001000.",
];

// Draw branches behind the three independently moving bands, so the
// silhouette can flex at high wind without tearing the trunk into strips.
function drawTree(shape, palette, variant) {
  const layers = Array.from({ length: BANDS }, () => Buffer.alloc(CELL * CELL * 4));
  const ramp = palette.map(rgb);
  const bark = terrain.barkPalette.map(rgb);
  function dot(band, x, y, color) {
    if (x < 1 || y < 1 || x >= CELL - 1 || y >= CELL - 1)
      throw new RangeError(`${shape}/${variant}: pixel outside cell at ${x},${y}`);
    layers[band].set([...color.slice(0, 3), 255], (y * CELL + x) * 4);
  }

  function stroke(points, color, width = 1) {
    for (let j = 1; j < points.length; j++) {
      const [x, y] = points[j - 1];
      const [dx, dy] = [points[j][0] - x, points[j][1] - y];
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let i = 0; i <= steps; i++) {
        const px = x + Math.round(dx * i / steps);
        const py = y + Math.round(dy * i / steps);
        for (let k = 0; k < width; k++) dot(0, px + k, py, color);
      }
    }
  }

  const pine = shape === "pine" || shape === "frost";
  const bare = shape === "bare" || shape === "ash" || shape === "rime";
  const [low, far, mid, near, high] = VARIANTS[variant].map(([x, y], i) => {
    const taper = pine ? [0, 1, 3, 4, 5][i] : 0;
    return [x + Math.sign(16 - x) * taper, y];
  });
  const bend = pine ? 0 : [-2, 2, 3, -3][variant];
  const stem = [[15, 29], [15 + bend, 24], [15 - bend, 18], [16, 14], high];
  stroke(stem, INK, 3);
  stroke(stem.slice(0, 3).map(([x, y]) => [x - 1, y]), INK, 5);
  stroke(stem.slice(0, 3), bark[1], 2);
  stroke(stem.slice(0, 2), bark[2]);
  stroke([[15, 28], [12, 30], [9, 30]], INK);
  stroke([[16, 27], [20, 30], [22, 30]], INK);
  stroke([[16, 28], [15, 29], [13, 30]], INK, 2);
  stroke([[15 + bend, 24], [15, 27], [14, 28], [11, 29]], bark[2]);
  stroke([[16, 27], [18, 29]], bark[1]);
  dot(0, 15 + bend, 23, bark[3]);

  for (const [i, tip] of [low, far, mid, near, high].entries()) {
    const [x, y] = tip;
    const side = x < 16 ? -1 : 1;
    const base = i < 2 ? [15 + bend, 23] : i < 4 ? stem[2] : stem[3];
    const elbow = [x - 3 * side, y + 2];
    stroke([base, elbow, tip], INK, 2);
    stroke([elbow, [x + 3 * side, y], [x + 5 * side, y - 3]], INK);
    if (i < 2) stroke([base, elbow], bark[1]);
    if (bare || shape === "thorn" || shape === "bog") {
      stroke([tip, [x + side, y - 4], [x - side, y - 6]], INK);
      stroke([[x, y - 3], [x + 3 * side, y - 5]], INK);
    }

    const band = 1 + Math.floor(i / 2);
    const small = bare || (pine && i >= 3) || (i === 1 && variant !== 2)
      || (i === 3 && variant % 2 === 1) || (shape === "bog" && i !== 4);
    const pad = shape === "fungus" ? cap : small ? tuft
      : pine || shape === "cedar" || shape === "thorn" ? needles : cloud;
    const width = pad[0].length;
    const left = Math.max(2, Math.min(CELL - width - 2, x - Math.floor(width / 2)));
    const top = y - pad.length + 1;
    const flip = (variant + i) % 2 === 1;
    for (const [row, line] of pad.entries()) {
      for (const [col, c] of [...line].entries()) {
        if (c === ".") continue;
        const px = left + (flip ? line.length - 1 - col : col);
        const py = top + row;
        if (bare && row > (shape === "rime" ? 2 : 1)) continue;
        const shade = Math.max(0, Number(c) - (i === 1 || i === 3 ? 1 : 0));
        if (!col || line[col - 1] === ".") dot(band, px + (flip ? 1 : -1), py, INK);
        if (line[col + 1] === "." || col === line.length - 1) dot(band, px + (flip ? -1 : 1), py, INK);
        if (!pad[row + 1] || pad[row + 1][col] === ".") dot(band, px, py + 1, INK);
        dot(band, px, py, ramp[shade]);
      }
    }
    if (shape === "willow" || shape === "bog") {
      for (let k = 0; k < 3; k++) {
        for (let h = 0; h < 3 + (i + k * 2 + variant) % 4; h++) {
          dot(band, x + side * (k * 2 - 1), y + h - 1, ramp[h % 3]);
        }
      }
    }
    if (shape === "ash") stroke([tip, [x - 3 * side, y - 4]], INK);
    if (shape === "bloom" || shape === "thorn") {
      dot(band, x + side, top + 1, rgb(shape === "bloom" ? "#f0a6b8" : "#d1abbf"));
    }
  }
  return layers;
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
const treesPerBiome = VARIANTS.length;
const treeCount = BIOME_SHAPES.length * treesPerBiome;
const cells = treeCount * BANDS;
const rows = Math.ceil(cells / COLUMNS);
const sheetW = COLUMNS * CELL;
const sheetH = rows * CELL;
const sheet = Buffer.alloc(sheetW * sheetH * 4);

BIOME_SHAPES.forEach((shape, biome) => {
  VARIANTS.forEach((_, v) => {
    const layers = drawTree(shape, terrain.treePalettes[biome], v);
    layers.forEach((layer, band) => {
      blitCell(sheet, sheetW, layer, v * BANDS + band, biome);
    });
  });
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
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, preview);
  console.log(path.relative(root, out));
}
