/**
 * Original camp pixel art. Keep the slot order of the former DawnLike
 * (DragonDePlatino) remap, including its four single-neighbour end caps.
 * Usage: node tools/structure-art/build.mjs [--preview]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { blitCell, INK, rgb } from "../art-remap.mjs";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const TILE = 16;
const COLUMNS = 8;

// Split pine, brass bindings, red quilt and blue-black forged iron.
const palette = {
  "#": INK,
  d: rgb("#372931"),
  s: rgb("#644036"),
  w: rgb("#98583b"),
  t: rgb("#c1804a"),
  l: rgb("#e5aa65"),
  b: rgb("#b17336"),
  g: rgb("#f2b74d"),
  f: rgb("#ffe798"),
  r: rgb("#8b3340"),
  R: rgb("#c24938"),
  h: rgb("#f07c4b"),
  p: rgb("#cda680"),
  P: rgb("#fff0ca"),
  i: rgb("#283142"),
  m: rgb("#495466"),
  a: rgb("#87949b"),
};

// Transparent margins are implicit above and below a motif.
function sprite(top, rows) {
  const pixels = Buffer.alloc(TILE * TILE * 4);
  if (top + rows.length > TILE) throw new Error("Camp sprite exceeds tile");
  rows.forEach((row, dy) => {
    if (row.length !== TILE) throw new Error(`Bad camp row: ${row}`);
    [...row].forEach((key, x) => {
      if (key === ".") return;
      const index = ((top + dy) * TILE + x) * 4;
      pixels.set(palette[key], index);
      pixels[index + 3] = 255;
    });
  });
  return pixels;
}

// N=1 E=2 S=4 W=8. Rails meet the neighbouring tile at exactly the same
// pixels regardless of its other neighbours. Mask zero stays procedural.
function fence(mask) {
  const post = [
    ".####.",
    "#lllt#",
    "#twss#",
    "#twws#",
    "#ltts#",
    "#sssd#",
    "#twss#",
    "#wwsd#",
    "#swss#",
    "#sssd#",
    "#dsdd#",
    ".####.",
  ];
  const rails = [
    "#####",
    "ttwtw",
    "wssss",
    "#####",
    ".....",
    "#####",
    "wtwww",
    "#####",
  ];
  const rows = [];
  for (let y = 0; y < TILE; y++) {
    const side = rails[y - 4] ?? ".....";
    const center =
      post[y - 2] ?? (mask & (y < 8 ? 1 : 4) ? ".#tw#." : "......");
    rows.push(
      (mask & 8 ? side : ".....") +
        center +
        (mask & 2 ? [...side].reverse().join("") : "....."),
    );
  }
  return sprite(0, rows);
}

const gateClosed = sprite(2, [
  ".###........###.",
  ".#lt########tl#.",
  "#twstttwttttsst#",
  "#wswwsswwswwssw#",
  "#ltdsdstwsdsltt#",
  "###dstttsdss####",
  ".#wswwtsd#gfsw#.",
  "###swttsd#bg####",
  "#twtwtswwsswswt#",
  "#######dd#######",
  ".#sd#......#ds#.",
  ".###........###.",
]);
const gateOpen = sprite(1, [
  "..###...........",
  ".#lt#.......###.",
  ".#tw#......#tl#.",
  "##tw#......#sst#",
  "#sws#......#ssw#",
  "#ltt#......#ltt#",
  "#####......#####",
  ".#ws#......#sw#.",
  "##ss#......#####",
  "#twt#......#swt#",
  "#####......#####",
  ".#sd#......#ds#.",
  ".###........###.",
]);
const bed = sprite(2, [
  ".###............",
  "#llt###########.",
  "#twswwwwtwwtstt#",
  "#wsd####sssssdw#",
  "#tdpPPPphhRhRrs#",
  "#sdPPPPprRRRRr#.",
  "#wdPPPpphRRRhr##",
  "#tdpppprrRRRRlt#",
  "#wsdsssrhRrRRws#",
  "#stwttsrRrrrrss#",
  "#dsddddrrdsdddw#",
  ".##....###...##.",
]);
const chest = sprite(2, [
  "..############..",
  ".#ltgtttlttgtw#.",
  "#twwgwwwtwwgwws#",
  "#wswbsswwssbsss#",
  "#ssibddddddbdss#",
  "#iamiigffgiiami#",
  "#dddssg##gssddd#",
  "#twibwbgfbwbiwt#",
  "#wsibwsssswbisw#",
  "#ssmbssssssbmss#",
  "#dsmiddddddimdd#",
  ".##############.",
]);
const wall = sprite(1, [
  ".##############.",
  "#lltltwttttlttw#",
  "#wtwtttwwtwttws#",
  "#swsdsssswssdss#",
  "#dddsdddddddsdd#",
  "#twtwstttwwsttw#",
  "#wwssdswwssdsws#",
  "#ssdsdsswssdsds#",
  "#dddddddddddddd#",
  "#twtstttwwtwstt#",
  "#wwsdwwswwssdsw#",
  "#sssdsswssssdsd#",
  "#dddddddddddddd#",
  ".##############.",
]);
// The flame sits behind the near lip. Do not bake light into the body.
const brazier = sprite(3, [
  "..###......###..",
  ".#mg#......#gm#.",
  "#ig#........#gi#",
  "#mg#........#gm#",
  "#afggffffffggfa#",
  "#mbbbbbbbbbbbbm#",
  ".#iimiiggiimii#.",
  "..#miigbbgiim#..",
  "..#iiiiggiiii#..",
  "..#am######ma#..",
  "..#mi#....#im#..",
  "..####....####..",
]);

const masks = [3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
const cells = masks.map(fence);
const fences = Object.fromEntries(masks.map((mask, i) => [mask, i]));
const frames = {};
for (const [name, cell] of Object.entries({
  gateClosed,
  gateOpen,
  bed,
  chest,
  wall,
}))
  frames[name] = cells.push(cell) - 1;
for (const mask of [1, 2, 4, 8]) fences[mask] = cells.push(fence(mask)) - 1;
frames.brazier = cells.push(brazier) - 1;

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
  fs.mkdirSync(path.dirname(out), { recursive: true });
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
