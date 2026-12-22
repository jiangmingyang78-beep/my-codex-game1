import terrainData from "../data/survivalTerrain.json";
import {
  createSheetTreePainter,
  createSurvivalTreePainter,
} from "../game/textures/survivalTreeArt.ts";
import { SURVIVAL_BIOMES as biomes } from "../systems/survival/survivalBiomes.ts";
import { SIZE, clamp, hash } from "./config.js";

const {
  bayer,
  treeOrigin: [TREE_OX, TREE_OY],
  treeCanvas: [TREE_W, TREE_H],
  treePalettes,
  canopyLayers,
  barkPalette,
  barkRects,
} = terrainData;

// Hand-drawn and procedural trees are authored for this box. They are blitted
// into the layer canvas so imported 32x32 frames can share the same origin.
const LEGACY_BOX = { w: 26, h: 30, x: 5, y: 9 };
const LEGACY_INSET_X = TREE_OX - LEGACY_BOX.x;
const LEGACY_INSET_Y = TREE_OY - LEGACY_BOX.y;

/** @typedef {import("../game/textures/survivalTreeArt").TreeSheet} TreeSheet */

export function createTreeSprites({
  ctx,
  texCache,
  cached,
  makeCanvas,
  px,
  plainPixelArt,
  windAt,
  getFoliage,
  treeSheet = /** @type {TreeSheet | null} */ (null),
}) {
  const paintNativeTree = createSurvivalTreePainter(plainPixelArt);
  const paintSheetTree = treeSheet ? createSheetTreePainter(treeSheet) : null;

  function paintCanopy(g, shape, baseX, baseY, rx, ry, ramp, seed, biomeIdx) {
    const cx = baseX + LEGACY_BOX.x;
    const cy = baseY + LEGACY_BOX.y;
    const triangle = shape === "tri";
    const minX = Math.floor(cx - rx - 1);
    const maxX = Math.ceil(cx + rx + 1);
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      const dy = (y + 0.5 - cy) / ry;
      let half = rx;
      let taper = 1;
      if (triangle) {
        const v = (y + 0.5 - (cy - ry)) / (2 * ry);
        if (v < 0 || v > 1) continue;
        half = Math.max(0.8, rx * (0.12 + v * 0.88));
        taper = 1 + 0.08 * Math.sin(y * 2.3 + seed);
      } else if (Math.abs(dy) > 1.22) {
        continue;
      }
      // The Y component is constant across this row, but keep the existing
      // order of the subtraction to retain the dither threshold exactly.
      const shadeY = dy * 0.78;
      const triY = triangle ? Math.abs(dy) * 0.96 : 0;
      // The triangle cannot paint beyond half * taper. Leave a whole
      // pixel on each side and keep the original tests at both boundaries.
      const start = triangle
        ? Math.max(minX, Math.floor(cx - half * taper - 1.5))
        : minX;
      const end = triangle
        ? Math.min(maxX, Math.ceil(cx + half * taper + 0.5))
        : maxX;
      for (let x = start; x <= end; x++) {
        const dx = (x + 0.5 - cx) / half;
        let d;
        if (triangle) {
          d = Math.max(Math.abs(dx), triY) / taper;
        } else {
          if (Math.abs(dx) > 1.22) continue;
          const ang = Math.atan2(dy, dx);
          const lump =
            1 +
            0.13 * Math.sin(ang * 3 + seed) +
            0.08 * Math.sin(ang * 5 + seed * 2.3);
          d = Math.hypot(dx, dy) / lump;
        }
        if (d > 1) continue;
        const lit = -dx * 0.5 - shadeY;
        const t =
          0.5 +
          lit * 0.52 -
          d * d * 0.28 +
          (hash(x, y, seed | 0) - 0.5) * 0.2 +
          (bayer[y & 3][x & 3] / 16 - 0.5) * 0.15;
        let idx = Math.max(0, Math.min(4, Math.floor(t * 5)));
        if (d > 0.86 && lit < 0.12) idx = Math.min(idx, 0);
        else if (d > 0.9) idx = Math.min(idx, 1);
        let color = ramp[idx];
        if (biomeIdx === 7 && idx >= 2 && hash(x, y, seed + 11) > 0.95) {
          color = hash(x, y, seed + 2) > 0.5 ? "#f0a6b8" : "#f4d27a";
        }
        px(g, color, x, y);
      }
    }
    const n = shape === "tri" ? 4 : 6;
    for (let k = 0; k < n; k++) {
      const a = hash(seed, k, 3) * 6.283;
      const r = hash(seed, k, 4) * 0.55;
      const hx = Math.round(cx + Math.cos(a) * rx * r - rx * 0.15);
      const hy = Math.round(cy + Math.sin(a) * ry * r - ry * 0.25);
      px(g, ramp[4], hx, hy, 2, 1);
      px(g, ramp[3], hx - 1, hy + 1, 2, 1);
    }
  }

  /** Hand-drawn and procedural trees, drawn in their original 26x30 box. */
  function paintLegacyTree(biomeIdx, variant, surfaces) {
    const [g0, ...gs] = surfaces;
    const ramp = treePalettes[biomeIdx] ?? treePalettes[1];
    const seed = variant * 13 + biomeIdx * 101;
    g0.fillStyle = "rgba(8,24,24,.55)";
    for (let i = 0; i < 3; i++) {
      g0.fillRect(LEGACY_BOX.x + 3 + i, LEGACY_BOX.y + 11 + i, 10 - i * 2, 1);
    }
    g0.fillRect(LEGACY_BOX.x + 2, LEGACY_BOX.y + 12, 12, 2);
    for (const [ci, dx, dy, w, h] of barkRects) {
      px(g0, barkPalette[ci], LEGACY_BOX.x + dx, LEGACY_BOX.y + dy, w, h);
    }
    if (paintNativeTree(biomeIdx, variant, surfaces)) return;
    const jitter = variant % 2 ? 0.4 : -0.4;
    const spec = canopyLayers[biomeIdx === 5 ? "tri" : "ell"];
    for (let i = 0; i < spec.length; i++) {
      const [shape, bx, by, jitMode, rx, ry] = spec[i];
      paintCanopy(
        gs[i],
        shape,
        bx + (jitMode === 2 ? jitter : 0),
        by + (jitMode === 1 ? jitter : 0),
        rx,
        ry,
        ramp,
        seed + i + 1,
        biomeIdx,
      );
    }
  }

  const layerCanvas = () => makeCanvas(TREE_W, TREE_H);

  const treeSprite = (biomeIdx, variant) =>
    cached(texCache, `tr|${biomeIdx}|${variant}`, () => {
      const layers = [
        layerCanvas(),
        layerCanvas(),
        layerCanvas(),
        layerCanvas(),
      ];
      const gs = layers.map((layer) => layer.getContext("2d"));
      if (paintSheetTree?.(biomeIdx, variant, gs))
        return { trunk: layers[0], layers: layers.slice(1) };
      const box = [0, 1, 2, 3].map(() =>
        makeCanvas(LEGACY_BOX.w, LEGACY_BOX.h),
      );
      const boxCtx = box.map((c) => c.getContext("2d"));
      paintLegacyTree(biomeIdx, variant, boxCtx);
      box.forEach((canvas, i) => {
        gs[i].drawImage(canvas, LEGACY_INSET_X, LEGACY_INSET_Y);
      });
      return { trunk: layers[0], layers: layers.slice(1) };
    });

  function drawTree(x, y, _r, biomeIdx, tx, ty, actor) {
    const s = treeSprite(
      biomeIdx < 0 ? 1 : biomeIdx,
      Math.floor(hash(tx, ty, 31) * 4) & 3,
    );
    const f = getFoliage(tx, ty);
    const sway = windAt(x, y) * 0.9 + (f ? f.x * 0.55 : 0);
    const ox = x - TREE_OX;
    const oy = y - TREE_OY;
    if (actor) {
      const left = Math.round(actor.x) - 7;
      const top = Math.round(actor.y) - 13;
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * 0.55;
      for (let i = 0; i < 3; i++) {
        const shift = sway * (i === 0 ? 0.4 : i === 1 ? 0.8 : 1.35);
        const x0 = ox + Math.round(clamp(shift, -2 - i, 2 + i));
        const y0 = oy + (i === 2 && Math.abs(sway) > 2.2 ? 1 : 0);
        const dx = Math.max(left, x0);
        const dy = Math.max(top, y0);
        const w = Math.min(left + 14, x0 + TREE_W) - dx;
        const h = Math.min(top + 10, y0 + TREE_H) - dy;
        if (w > 0 && h > 0)
          ctx.drawImage(s.layers[i], dx - x0, dy - y0, w, h, dx, dy, w, h);
      }
      ctx.globalAlpha = alpha;
      return;
    }
    ctx.drawImage(s.trunk, ox, oy);
    ctx.drawImage(s.layers[0], ox + Math.round(clamp(sway * 0.4, -2, 2)), oy);
    ctx.drawImage(s.layers[1], ox + Math.round(clamp(sway * 0.8, -3, 3)), oy);
    ctx.drawImage(
      s.layers[2],
      ox + Math.round(clamp(sway * 1.35, -4, 4)),
      oy + (Math.abs(sway) > 2.2 ? 1 : 0),
    );
  }

  return {
    treeSprite,
    drawTree,
    tree: (x, y, h, biome) =>
      drawTree(
        x,
        y,
        h,
        biomes.indexOf(biome),
        Math.floor(x / SIZE),
        Math.floor(y / SIZE),
      ),
  };
}
