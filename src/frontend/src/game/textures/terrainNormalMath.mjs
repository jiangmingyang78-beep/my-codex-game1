export const TERRAIN_NORMAL_PRESETS = {
  snow: {
    x: 0.72,
    y: 0.72,
    smooth: 0.62,
    diagonal: 0,
    maxSlope: 0.54,
    bevel: 0,
  },
  scorched: {
    x: 2.1,
    y: 2.1,
    smooth: 0,
    diagonal: 0,
    maxSlope: 1.6,
    bevel: 0.36,
  },
  water: {
    x: 0,
    y: 0.16,
    smooth: 0.55,
    diagonal: 0,
    maxSlope: 0.1,
    bevel: -0.2,
  },
  ice: {
    x: 1.45,
    y: 1.45,
    smooth: 0,
    diagonal: 0.6,
    maxSlope: 1.1,
    bevel: 0.78,
  },
};

/** @typedef {keyof typeof TERRAIN_NORMAL_PRESETS} Surface */

/**
 * @param {Uint8Array | Uint8ClampedArray} pixels
 * @param {number} offset
 * @param {number} x
 * @param {number} y
 * @param {number} [z]
 */
export function writeNormal(pixels, offset, x, y, z = 1) {
  const length = Math.hypot(x, y, z);
  const scale = 127.5 / length;
  pixels[offset] = Math.round(127.5 + x * scale);
  pixels[offset + 1] = Math.round(127.5 + y * scale);
  pixels[offset + 2] = Math.round(127.5 + z * scale);
}

/** @param {number} channel @param {number} blue */
export function normalSlope(channel, blue) {
  return (channel - 128) / Math.max(16, blue - 127.5);
}

/**
 * Tileable normals from one RGBA base. Laigter output, when available offline,
 * supplies the starting slopes before the same material shaping.
 * @param {Uint8Array | Uint8ClampedArray} rgba
 * @param {number} width
 * @param {number} height
 * @param {Surface} surface
 * @param {Uint8Array} [authored]
 */
export function bakeTerrainBaseNormals(rgba, width, height, surface, authored) {
  const preset = TERRAIN_NORMAL_PRESETS[surface];
  const size = width * height;
  const values = new Float32Array(size);
  const xs = new Float32Array(size);
  const ys = new Float32Array(size);
  const pixels = new Uint8ClampedArray(rgba.length);
  const wrapX = (x) => (x + width) % width;
  const row = (y) => ((y + height) % height) * width;
  let min = 255;
  let max = 0;
  if (!authored) {
    for (let i = 0; i < size; i++) {
      const p = i * 4;
      // Charcoal tones have nearly identical luma. Red retains their contrast.
      const value =
        surface === "scorched"
          ? rgba[p]
          : 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
      values[i] = value;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  const sobelScale = 1 / (8 * Math.max(16, max - min));
  for (let y = 0; y < height; y++) {
    const top = authored ? 0 : row(y - 1);
    const middle = authored ? 0 : row(y);
    const bottom = authored ? 0 : row(y + 1);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (authored) {
        const p = i * 4;
        const divisor = Math.max(16, authored[p + 2] - 127.5);
        xs[i] = (authored[p] - 128) / divisor;
        ys[i] = (authored[p + 1] - 128) / divisor;
        continue;
      }
      const left = wrapX(x - 1);
      const right = wrapX(x + 1);
      const column = wrapX(x);
      const tl = values[top + left];
      const tr = values[top + right];
      const bl = values[bottom + left];
      const br = values[bottom + right];
      xs[i] =
        (tl +
          2 * values[middle + left] +
          bl -
          tr -
          2 * values[middle + right] -
          br) *
        sobelScale;
      // Light2D Y points up, while image Y points down.
      ys[i] =
        (bl +
          2 * values[bottom + column] +
          br -
          tl -
          2 * values[top + column] -
          tr) *
        sobelScale;
    }
  }
  const smooth = preset.smooth / 4;
  const center = 1 - preset.smooth;
  for (let y = 0; y < height; y++) {
    const above = row(y - 1);
    const middle = row(y);
    const below = row(y + 1);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const p = i * 4;
      const column = wrapX(x);
      const left = middle + wrapX(x - 1);
      const right = middle + wrapX(x + 1);
      const top = above + column;
      const bottom = below + column;
      const dx =
        xs[i] * center + smooth * (xs[left] + xs[right] + xs[top] + xs[bottom]);
      const dy =
        ys[i] * center + smooth * (ys[left] + ys[right] + ys[top] + ys[bottom]);
      const diagonal = (dx + dy) / 2;
      const nx = (dx + (diagonal - dx) * preset.diagonal) * preset.x;
      const ny = (dy + (diagonal - dy) * preset.diagonal) * preset.y;
      const strength = Math.min(1, preset.maxSlope / (Math.hypot(nx, ny) || 1));
      writeNormal(pixels, p, nx * strength, ny * strength);
      pixels[p + 3] = rgba[p + 3];
    }
  }
  return pixels;
}
