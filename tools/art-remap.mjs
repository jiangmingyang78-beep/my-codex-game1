/**
 * Shared helpers for importing DawnLike sprites into Emberwood's palettes.
 *
 * DawnLike paints every sprite on one fixed palette, so a sprite can be
 * recoloured by assigning each source colour a role and resolving that role
 * against the target ramp. The outline is always re-inked with the art-style
 * outline so imported art matches the rest of the game.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ENVIRONMENT_PALETTE } from "./hero-sheets/palette.mjs";

export const DAWNLIKE_COMMIT = "b5898187c2253d9213e4ae02d7228e81cdace302";
const DAWNLIKE_BASE = `https://raw.githubusercontent.com/tommyettinger/DawnLikeAtlas/${DAWNLIKE_COMMIT}/renamed/`;

export const INK = ENVIRONMENT_PALETTE.outline;

/** "#rrggbb" -> [r, g, b] */
export function rgb(code) {
  const v = code.replace("#", "");
  return [
    Number.parseInt(v.slice(0, 2), 16),
    Number.parseInt(v.slice(2, 4), 16),
    Number.parseInt(v.slice(4, 6), 16),
  ];
}

/** Nearest colour in a ramp, weighted towards perceived green luminance. */
export function nearest(colors, r, g, b) {
  let best = colors[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const color of colors) {
    const distance =
      (color[0] - r) ** 2 * 0.3 +
      (color[1] - g) ** 2 * 0.59 +
      (color[2] - b) ** 2 * 0.11;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = color;
    }
  }
  return best;
}

/** Downloads a DawnLike sprite once, then reads it back from the cache. */
export async function loadDawnlike(name, cacheDir) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const file = path.join(cacheDir, `${name}.png`);
  if (!fs.existsSync(file)) {
    const response = await fetch(`${DAWNLIKE_BASE}${encodeURIComponent(name)}.png`);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * Recolours one RGBA sprite. `roles` maps a "#rrggbb" source colour to a role,
 * and `resolve(role)` returns the target [r, g, b]. Colours without a role fall
 * back to the nearest entry of `fallback`, so new source art still imports.
 */
export function remapSprite(source, { roles, resolve, fallback }) {
  const out = Buffer.alloc(source.length);
  let opaque = 0;
  for (let i = 0; i < source.length; i += 4) {
    if (source[i + 3] < 128) continue;
    const key = [source[i], source[i + 1], source[i + 2]]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const role = roles[key];
    const color =
      role === undefined
        ? nearest(fallback, source[i], source[i + 1], source[i + 2])
        : resolve(role);
    out[i] = color[0];
    out[i + 1] = color[1];
    out[i + 2] = color[2];
    out[i + 3] = 255;
    opaque++;
  }
  if (!opaque) throw new Error("sprite is empty");
  return out;
}

/** Copies a source sprite into a sheet buffer at a cell origin. */
export function blitCell(sheet, sheetW, source, sourceW, sourceH, dx, dy) {
  for (let y = 0; y < sourceH; y++) {
    for (let x = 0; x < sourceW; x++) {
      const s = (y * sourceW + x) * 4;
      if (!source[s + 3]) continue;
      const tx = dx + x;
      const ty = dy + y;
      if (tx < 0 || ty < 0) continue;
      const d = (ty * sheetW + tx) * 4;
      if (d + 3 >= sheet.length) continue;
      sheet[d] = source[s];
      sheet[d + 1] = source[s + 1];
      sheet[d + 2] = source[s + 2];
      sheet[d + 3] = 255;
    }
  }
}
