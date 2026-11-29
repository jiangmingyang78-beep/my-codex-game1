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
  const at = (x, y) => ((y + height) % height) * width + ((x + width) % width);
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
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (authored) {
        const p = i * 4;
        xs[i] = normalSlope(authored[p], authored[p + 2]);
        ys[i] = normalSlope(authored[p + 1], authored[p + 2]);
        continue;
      }
      const tl = values[at(x - 1, y - 1)];
      const tr = values[at(x + 1, y - 1)];
      const bl = values[at(x - 1, y + 1)];
      const br = values[at(x + 1, y + 1)];
      xs[i] =
        (tl +
          2 * values[at(x - 1, y)] +
          bl -
          tr -
          2 * values[at(x + 1, y)] -
          br) *
        sobelScale;
      // Light2D Y points up, while image Y points down.
      ys[i] =
        (bl +
          2 * values[at(x, y + 1)] +
          br -
          tl -
          2 * values[at(x, y - 1)] -
          tr) *
        sobelScale;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const p = i * 4;
      const smooth = preset.smooth / 4;
      const average = (slopes) =>
        slopes[i] * (1 - preset.smooth) +
        smooth *
          (slopes[at(x - 1, y)] +
            slopes[at(x + 1, y)] +
            slopes[at(x, y - 1)] +
            slopes[at(x, y + 1)]);
      const dx = average(xs);
      const dy = average(ys);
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
