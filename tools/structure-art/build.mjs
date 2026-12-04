/**
 * Builds src/frontend/src/assets/survival/structure-sprites.png from DawnLike.
 *
 * The camp used to draw beds, chests, desks, walls, fences and gates as stacks
 * of rectangles. This tool imports the matching 16x16 DawnLike objects, remaps
 * their fixed palette onto the camp's own wood ramp, re-inks the outline with
 * #141824, and packs them into one sheet keyed by fence neighbour mask.
 *
 * Usage: node tools/structure-art/build.mjs [--preview]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { INK, loadDawnlike, remapSprite, rgb } from "../art-remap.mjs";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

const TILE = 16;
const COLUMNS = 8;

/** Camp wood, in five tones, plus a brass and a cloth accent. */
const RAMP = [
  "#4a372f",
  "#6f5140",
  "#8f6a4b",
  "#b08a5e",
  "#d5b183",
  "#e8c877",
  "#b56960",
].map(rgb);

/** DawnLike's fixed palette, mapped onto the role it plays in a camp prop. */
const ROLES = {
  "140c1c": "ink",
  "452434": 0,
  "30346d": 0,
  "597dcf": 1,
  "4d494d": 1,
  "864d30": 1,
  "346524": 2,
  "757161": 2,
  "d37d2c": 2,
  "6daa2c": 3,
  "8696a2": 3,
  d3aa9a: 3,
  "6dc3cb": 4,
  dbd75d: 5,
  d34549: 6,
};

const remap = (source) =>
  remapSprite(source, {
    roles: ROLES,
    fallback: RAMP,
    resolve: (role) => (role === "ink" ? INK : RAMP[role]),
  });

/** Fence mask (N=1, E=2, S=4, W=8) to the DawnLike tile that connects them. */
const FENCES = {
  15: "metal fence up down left right",
  7: "metal fence up down right",
  11: "metal fence up left right",
  13: "metal fence up down left",
  14: "metal fence down left right",
  5: "metal fence up down",
  10: "metal fence left right",
  3: "metal fence up right",
  9: "metal fence up left",
  6: "metal fence down right",
  12: "metal fence down left",
};

const FIXED = {
  bed: "bed a",
  chest: "closed chest",
  wall: "dark brick wall center",
  gateClosed: "closed wooden door front",
  gateOpen: "open wooden door front",
};

/** Frame order in the sheet; fences come first so the mask table stays readable. */
const CELLS = [
  ...Object.values(FENCES),
  FIXED.gateClosed,
  FIXED.gateOpen,
  FIXED.bed,
  FIXED.chest,
  FIXED.wall,
];

const sources = {};
for (const name of new Set(CELLS)) {
  const { data, width, height } = await loadDawnlike(
    name,
    path.join(root, ".cache/structure-art"),
  );
  if (width !== TILE || height !== TILE)
    throw new Error(`${name}: expected ${TILE}x${TILE}, got ${width}x${height}`);
  sources[name] = remap(data);
}

const rows = Math.ceil(CELLS.length / COLUMNS);
const sheetW = COLUMNS * TILE;
const sheetH = rows * TILE;
const sheet = Buffer.alloc(sheetW * sheetH * 4);

CELLS.forEach((name, index) => {
  const cell = sources[name];
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const s = (y * TILE + x) * 4;
      if (!cell[s + 3]) continue;
      const d =
        ((Math.floor(index / COLUMNS) * TILE + y) * sheetW +
          (index % COLUMNS) * TILE +
          x) *
        4;
      sheet[d] = cell[s];
      sheet[d + 1] = cell[s + 1];
      sheet[d + 2] = cell[s + 2];
      sheet[d + 3] = 255;
    }
  }
});

const assetPath = path.join(
  root,
  "src/frontend/src/assets/survival/structure-sprites.png",
);
fs.writeFileSync(assetPath, encodeRgbaPng(sheetW, sheetH, sheet));

const fenceMaskStart = 0;
const fenceLines = Object.keys(FENCES)
  .map(
    (mask, i) =>
      `    "${mask}": ${fenceMaskStart + i}`,
  )
  .join(",\n");
const metadata = [
  "{",
  `  "tile": ${TILE},`,
  `  "columns": ${COLUMNS},`,
  '  "fences": {',
  fenceLines,
  "  },",
  `  "gateClosed": ${Object.keys(FENCES).length},`,
  `  "gateOpen": ${Object.keys(FENCES).length + 1},`,
  `  "bed": ${Object.keys(FENCES).length + 2},`,
  `  "chest": ${Object.keys(FENCES).length + 3},`,
  `  "wall": ${Object.keys(FENCES).length + 4}`,
  "}",
  "",
].join("\n");
fs.writeFileSync(
  path.join(root, "src/frontend/src/data/survivalStructureSheet.json"),
  metadata,
);

console.log(
  `${path.relative(root, assetPath)} ${sheetW}x${sheetH}, ${CELLS.length} frames`,
);

if (process.argv.includes("--preview")) {
  const out = path.join(root, ".cache/structure-art/preview.png");
  const preview = await sharp(sheet, {
    raw: { width: sheetW, height: sheetH, channels: 4 },
  })
    .flatten({ background: "#3a2f26" })
    .resize(sheetW * 6, sheetH * 6, { kernel: "nearest" })
    .png()
    .toBuffer();
  fs.writeFileSync(out, preview);
  console.log(path.relative(root, out));
}
