import { survivalCellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE, clamp, hash } from "./config.js";
import { makeCanvas } from "./terrainSprites.js";

// Up to two rows per tile. Ground and feet share an immutable normal-map source.
// Keep roots fixed and move the tips, as in dev-lab/meadow.js.
const width = 24;
const height = 20;
const ramps = [
  ["#253e37", "#345647", "#537855", "#7fa05d"],
  ["#243e37", "#305e4e", "#569364", "#9ab96c"],
  ["#223b34", "#356048", "#77a359", "#c6cf74"],
];

export function meadowBand(tx, ty) {
  const patch =
    Math.sin(tx * 0.57 + ty * 0.43) +
    Math.sin(ty * 0.71 - tx * 0.36) +
    0.6 * hash(tx, ty, 85);
  return patch < -0.5 ? 0 : patch < 1 ? 1 : 2;
}

function paintStrip(g, sx, sy, band, variant, lean, press) {
  const ramp = ramps[band];
  for (let i = 0; i < 10 + band * 3; i++) {
    const seed = hash(i, variant, 76);
    const root = sx + 4 + Math.floor(hash(i, variant, 77) * SIZE);
    const lift = Math.floor(hash(i, variant, 79) * 7);
    const h = Math.round((2 + 3 * band + seed * 6) * (1 - press * 0.24));
    const sway = lean + Math.round(hash(i, variant, 78) * 4 - 2);
    for (let j = 0; j < h; j++) {
      const v = j / h;
      const x = root + Math.round(sway * v * v);
      const y = sy + height - 1 - lift - j;
      const tip = j === h - 1 && seed > 0.5;
      const tone = tip ? 3 : v > 0.6 ? 2 : v > 0.22 ? 1 : 0;
      g.fillStyle = ramp[Math.max(0, tone - (press >= 2 ? 1 : 0))];
      g.fillRect(x, y, j < 2 ? 2 : 1, 1);
    }
  }
}

function createAtlas() {
  const canvas = makeCanvas(24 * width, 28 * height);
  const g = canvas.getContext("2d");
  for (let line = 0; line < 28; line++) {
    for (let column = 0; column < 24; column++) {
      paintStrip(
        g,
        column * width,
        line * height,
        column % 3,
        Math.floor(column / 3),
        (line % 7) - 3,
        Math.floor(line / 7),
      );
    }
  }
  return canvas;
}

export function createGrassSea(ctx, windAt) {
  let atlas;
  const strips = [];
  const rowsByY = new Map();
  let count = 0;

  function begin() {
    count = 0;
    rowsByY.clear();
  }

  function add(tile, state, camp, getFoliage) {
    const { tx, ty, x, y } = tile;
    if (!state.player || tile.biomeId !== 0 || tile.type !== 1) return;
    // Keep strips whose edges or tallest tips can reach the viewport.
    const camera = state.camera;
    if (
      camera &&
      (x - 4 >= camera.x + 384 ||
        x - 4 + width <= camera.x ||
        y + SIZE <= camera.y ||
        y + 8 - height >= camera.y + 224)
    )
      return;
    const range = (tx - camp.x) ** 2 + (ty - camp.y) ** 2;
    if (range <= 4) return;
    const id = survivalCellKey(tx, ty);
    const { builds, plots, groundItems } = state.survival;
    if (builds[id] || plots[id] || groundItems[id]) return;
    if (state.elementGrid?.at(tx, ty)?.burning) return;

    const band = Math.min(
      meadowBand(tx, ty),
      range < 13 ? 0 : range < 25 ? 1 : 2,
    );
    if (range >= 25 && !band) return;
    const f = state.reducedMotion ? null : getFoliage(tx, ty);
    const wind = state.reducedMotion ? 0 : windAt(x, y) * 1.8;
    const lean = clamp(Math.round(wind + (f?.x ?? 0)), -3, 3);
    const press = Math.round((f?.press ?? 0) * 3);
    const rows = band === 2 || range < 13 ? 2 : 1;
    if (!rowsByY.has(ty)) rowsByY.set(ty, []);
    const lineStrips = rowsByY.get(ty);
    for (let row = 0; row < rows; row++) {
      const variant = Math.floor(hash(tx, ty, 87 + row) * 8);
      const column = variant * 3 + band;
      const line = press * 7 + lean + 3;
      const sx = column * width;
      const sy = line * height;
      atlas ??= createAtlas();
      strips[count] ??= {};
      const s = strips[count];
      s.x = x - 4;
      s.root =
        y + 7 + (rows === 2 ? row * 8 : Math.floor(hash(tx, ty, 82) * 9));
      s.sx = sx;
      s.sy = sy;
      lineStrips.push(s);
      count++;
    }
  }

  function draw() {
    for (let i = 0; i < count; i++) {
      const { sx, sy, x, root } = strips[i];
      ctx.drawImage(
        atlas,
        sx,
        sy,
        width,
        height,
        x,
        root - height + 1,
        width,
        height,
      );
    }
  }

  // Redraw only pixels in front of this actor, below the waist.
  function drawGrassFront(actor) {
    const ax = Math.round(actor.x);
    const ay = Math.round(actor.y);
    const last = Math.floor((ay + height + 4) / SIZE);
    for (let ty = Math.floor(ay / SIZE); ty <= last; ty++) {
      const row = rowsByY.get(ty);
      if (!row) continue;
      for (const s of row) {
        const { sx, sy, x, root } = s;
        if (
          root <= ay ||
          root >= ay + height + 5 ||
          x >= ax + 7 ||
          x + width <= ax - 7
        )
          continue;
        const left = Math.max(x, ax - 7);
        const top = Math.max(root - height + 1, ay - 3);
        const w = Math.min(x + width, ax + 7) - left;
        const h = Math.min(root, ay + 5) - top + 1;
        ctx.drawImage(
          atlas,
          sx + left - x,
          sy + height - 1 + top - root,
          w,
          h,
          left,
          top,
          w,
          h,
        );
      }
    }
  }

  return { begin, add, draw, drawGrassFront };
}
