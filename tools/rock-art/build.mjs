/**
 * Builds src/frontend/src/assets/survival/rock-sprites.png from DawnLike rocks.
 *
 * Survival draws every rock tile from survivalRockArt.json. This tool keeps the
 * material ramps from that file but replaces the hand-typed pixel patterns with
 * two imported shapes: a single boulder and a pile of stones. Each source
 * colour is assigned a role on the four-tone ramp (dark, shade, rock, light),
 * so quartz, copper, clay, iron, frost ore, salt, coal and stone stay
 * recognisable while sharing the same silhouettes.
 *
 * Usage: node tools/rock-art/build.mjs [--preview]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { INK, loadDawnlike, remapSprite, rgb } from "../art-remap.mjs";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const rockArt = JSON.parse(
  fs.readFileSync(path.join(root, "src/frontend/src/data/survivalRockArt.json"), "utf8"),
);

/** One entry per material, in the order of survivalRockArt.json. */
const MATERIALS = ["quartz", "copper", "clay", "iron", "frostOre", "salt", "coal", "stone"];

/** Two silhouettes per material: a boulder and a cluster of stones. */
const FORMS = ["boulder", "pile of stones"];

const TILE = 16;
const COLUMNS = 8;

/** DawnLike's fixed palette, mapped onto the role it plays in a rock. */
const ROLES = {
  "140c1c": "ink",
  "452434": 0,
  "30346d": 0,
  "346524": 1,
  "4d494d": 1,
  "864d30": 1,
  "6daa2c": 2,
  "757161": 2,
  "d37d2c": 2,
  "6dc3cb": 3,
  d3aa9a: 3,
  d34549: 3,
  dbd75d: 3,
};

const sources = {};
for (const name of FORMS) {
  const { data, width, height } = await loadDawnlike(
    name,
    path.join(root, ".cache/rock-art"),
  );
  if (width !== TILE || height !== TILE)
    throw new Error(`${name}: expected ${TILE}x${TILE}, got ${width}x${height}`);
  sources[name] = data;
}

const cells = MATERIALS.length * FORMS.length;
const rows = Math.ceil(cells / COLUMNS);
const sheetW = COLUMNS * TILE;
const sheetH = rows * TILE;
const sheet = Buffer.alloc(sheetW * sheetH * 4);
const forms = {};

MATERIALS.forEach((material, materialIndex) => {
  const art = rockArt[material];
  if (!art) throw new Error(`${material}: missing from survivalRockArt.json`);
  const ramp = [art.dark, art.shade, art.rock, art.light].map(rgb);
  forms[material] = FORMS.map((name, form) => {
    const index = materialIndex * FORMS.length + form;
    const cell = remapSprite(sources[name], {
      roles: ROLES,
      fallback: ramp,
      resolve: (role) => (role === "ink" ? INK : ramp[role]),
    });
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const s = (y * TILE + x) * 4;
        if (!cell[s + 3]) continue;
        const d = ((Math.floor(index / COLUMNS) * TILE + y) * sheetW +
          (index % COLUMNS) * TILE + x) * 4;
        sheet[d] = cell[s];
        sheet[d + 1] = cell[s + 1];
        sheet[d + 2] = cell[s + 2];
        sheet[d + 3] = 255;
      }
    }
    return index;
  });
});

const assetPath = path.join(root, "src/frontend/src/assets/survival/rock-sprites.png");
fs.writeFileSync(assetPath, encodeRgbaPng(sheetW, sheetH, sheet));
const formLines = Object.entries(forms)
  .map(([material, cells]) => `    "${material}": [${cells.join(", ")}]`)
  .join(",\n");
const metadata = [
  "{",
  `  "tile": ${TILE},`,
  `  "columns": ${COLUMNS},`,
  '  "forms": {',
  formLines,
  "  }",
  "}",
  "",
].join("\n");
fs.writeFileSync(
  path.join(root, "src/frontend/src/data/survivalRockSheet.json"),
  metadata,
);

console.log(
  `${path.relative(root, assetPath)} ${sheetW}x${sheetH}, ${MATERIALS.length} materials x ${FORMS.length} forms`,
);

if (process.argv.includes("--preview")) {
  const out = path.join(root, ".cache/rock-art/preview.png");
  const preview = await sharp(sheet, { raw: { width: sheetW, height: sheetH, channels: 4 } })
    .flatten({ background: "#26402c" })
    .resize(sheetW * 6, sheetH * 6, { kernel: "nearest" })
    .png()
    .toBuffer();
  fs.writeFileSync(out, preview);
  console.log(path.relative(root, out));
}
