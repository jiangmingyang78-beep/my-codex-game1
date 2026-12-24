/**
 * Pack the original, hand-authored pixel patterns used by the Canvas fallback.
 * Keep the same baseline and mineral accents as createSurvivalRockArt.
 *
 * Usage: node tools/rock-art/build.mjs [--preview]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { rgb } from "../art-remap.mjs";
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

const { vein } = JSON.parse(
  fs.readFileSync(path.join(root, "src/frontend/src/data/survivalEcologyArt.json"), "utf8"),
);
const quarry = JSON.parse(
  fs.readFileSync(path.join(root, "src/frontend/src/data/survivalQuarryArt.json"), "utf8"),
);

const cells = MATERIALS.length * FORMS.length;
const rows = Math.ceil(cells / COLUMNS);
const sheetW = COLUMNS * TILE;
const sheetH = rows * TILE;
const sheet = Buffer.alloc(sheetW * sheetH * 4);
const forms = {};

MATERIALS.forEach((material, materialIndex) => {
  const art = rockArt[material];
  if (!art) throw new Error(`${material}: missing from survivalRockArt.json`);
  if (art.forms.length !== FORMS.length)
    throw new Error(`${material}: expected one boulder and one pile`);
  const palette = quarry.oreColors[material]
    ? { ...quarry.oreRockPalette, ...quarry.oreColors[material] }
    : {
        d: art.dark,
        s: art.shade,
        r: art.rock,
        h: art.light,
        b: { coal: "#272934", stone: "#ab8c64" }[material] ?? vein[material].color,
      };
  forms[material] = art.forms.map((pattern, form) => {
    const index = materialIndex * FORMS.length + form;
    const lines = pattern.trim().split(/\s+/);
    const left = (index % COLUMNS) * TILE;
    const top = Math.floor(index / COLUMNS) * TILE + TILE - 1 - lines.length;
    if (lines.length >= TILE || lines.some((line) => line.length !== TILE))
      throw new Error(`${material} ${FORMS[form]}: invalid dimensions`);
    lines.forEach((line, y) => {
      for (let x = 0; x < TILE; x++) {
        const key = line[x];
        if (key === ".") continue;
        if (!palette[key]) throw new Error(`${material}: unknown pixel ${key}`);
        const offset = ((top + y) * sheetW + left + x) * 4;
        sheet.set([...rgb(palette[key]), 255], offset);
      }
    });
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
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, preview);
  console.log(path.relative(root, out));
}
