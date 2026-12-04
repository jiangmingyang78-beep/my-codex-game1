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
import {
  blitCell,
  INK,
  loadDawnlike,
  remapSprite,
  rgb,
} from "../art-remap.mjs";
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
  452434: 0,
  "30346d": 0,
  "597dcf": 1,
  "4d494d": 1,
  "864d30": 1,
  346524: 2,
  757161: 2,
  d37d2c: 2,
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
  gateClosed: "closed wooden door front",
  gateOpen: "open wooden door front",
  bed: "bed a",
  chest: "closed chest",
  wall: "dark brick wall center",
};

// Keep the existing frame indices when adding the four end caps.
const sourceNames = [...Object.values(FENCES), ...Object.values(FIXED)];

const sources = {};
for (const name of sourceNames) {
  const { data, width, height } = await loadDawnlike(
    name,
    path.join(root, ".cache/structure-art"),
  );
  if (width !== TILE || height !== TILE)
    throw new Error(
      `${name}: expected ${TILE}x${TILE}, got ${width}x${height}`,
    );
  sources[name] = remap(data);
}

// Retain the straight tile's pixels at the connected edge and ink the cut.
function fenceCap(source, axis, from, to, cut) {
  const cap = Buffer.alloc(source.length);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const along = axis === "x" ? x : y;
      const pixel = (y * TILE + x) * 4;
      if (along < from || along > to || !source[pixel + 3]) continue;
      cap.set(along === cut ? INK : source.subarray(pixel, pixel + 3), pixel);
      cap[pixel + 3] = 255;
    }
  }
  return cap;
}

const cells = sourceNames.map((name) => sources[name]);
const fenceMasks = Object.keys(FENCES);
const fences = Object.fromEntries(fenceMasks.map((mask, i) => [mask, i]));
const frames = Object.fromEntries(
  Object.keys(FIXED).map((key, i) => [key, fenceMasks.length + i]),
);
const verticalFence = sources[FENCES[5]];
const horizontalFence = sources[FENCES[10]];
fences[1] = cells.length;
cells.push(fenceCap(verticalFence, "y", 0, 9, 9));
fences[2] = cells.length;
cells.push(fenceCap(horizontalFence, "x", 6, 15, 6));
fences[4] = cells.length;
cells.push(fenceCap(verticalFence, "y", 6, 15, 6));
fences[8] = cells.length;
cells.push(fenceCap(horizontalFence, "x", 0, 9, 9));

const rows = Math.ceil(cells.length / COLUMNS);
const sheetW = COLUMNS * TILE;
const sheetH = rows * TILE;
const sheet = Buffer.alloc(sheetW * sheetH * 4);

cells.forEach((cell, index) => {
  blitCell(
    sheet,
    sheetW,
    cell,
    TILE,
    TILE,
    (index % COLUMNS) * TILE,
    Math.floor(index / COLUMNS) * TILE,
  );
});

const assetPath = path.join(
  root,
  "src/frontend/src/assets/survival/structure-sprites.png",
);
fs.writeFileSync(assetPath, encodeRgbaPng(sheetW, sheetH, sheet));

const metadata = { tile: TILE, columns: COLUMNS, fences, ...frames };
fs.writeFileSync(
  path.join(root, "src/frontend/src/data/survivalStructureSheet.json"),
  `${JSON.stringify(metadata, null, 2)}\n`,
);

console.log(
  `${path.relative(root, assetPath)} ${sheetW}x${sheetH}, ${cells.length} frames`,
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
