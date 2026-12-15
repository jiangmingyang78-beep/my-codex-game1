// The disc and the Solar System marker share one logarithmic spiral.
import { seededRandom } from "./orbits.js";

export const HOME_RADIUS = 0.82;
export const armAngle = (r) => 1.1 + 3.05 * Math.log((r + 0.1) / (HOME_RADIUS + 0.1));

const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
const bell = (x) => Math.exp(-x * x);

function makeNoise(random) {
  const field = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
  const at = (x, y) => field[(x & 255) + ((y & 255) << 8)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
}

// Bake the emissive gas, dust lanes and unresolved stars once, in disc coordinates.
export function createDisk() {
  const canvas = document.createElement("canvas");
  const size = 1800;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const rgb = image.data;
  const random = seededRandom("Emberwood / Milky Way");
  const noise = makeNoise(random);
  const bar = armAngle(0.21);
  const c = Math.cos(bar), s = Math.sin(bar);
  for (let j = 0; j < size; j++) {
    const y = j * 2 / size - 1;
    for (let i = 0; i < size; i++) {
      const x = i * 2 / size - 1;
      const r = Math.sqrt(x * x + y * y);
      if (r >= 1) continue;
      const cloud = noise(x * 8, y * 8) + 0.55 * noise(x * 20, y * 20);
      const grain = noise(x * 53, y * 53) + 0.72 * noise(x * 125, y * 125)
        + 0.5 * noise(x * 300, y * 300) + 0.36 * (random() - 0.5);
      const theta = Math.atan2(y, x);
      const phase = theta - armAngle(r) + 0.21 * cloud + 0.066 * grain + 0.13 * Math.sin(theta * 3 + r * 11);
      const ridge = Math.sin(phase * 2);
      const strength = 0.72 + 0.23 * Math.cos(phase * 2) + 0.12 * cloud;
      const edge = clamp((1 - r) * 5) ** 2;
      const spiral = strength * edge * clamp((r - 0.13) * 5) * (1.17 - r * 0.64);
      const knots = Math.max(0.08, 0.96 + cloud * 0.7 + grain * 0.94);
      const blue = spiral * knots * (0.55 * bell(ridge * 1.65) + 0.54 * bell(ridge * 4.1));
      const lane = bell((Math.sin(2 * phase + 0.44) - 0.14 * grain) * 4.3);
      const dust = 1 - 0.78 * lane * clamp((r - 0.08) * 8) * clamp(0.88 - grain * 0.75);
      const u = (x * c + y * s) / 0.265, v = (y * c - x * s) / 0.103;
      const core = (0.72 * Math.exp(-u * u - v * v) + 0.5 * bell(r * 4.3)) * (1 + grain * 0.23);
      const haze = edge * bell(r * 1.45) * (0.32 + 0.15 * cloud + 0.12 * grain);
      const pink = blue * clamp(noise(x * 26, y * 26) * 2 - 0.82);
      const spark = random() ** 12 * (0.13 * edge + 0.48 * core + 1.27 * blue + 0.48 * haze);
      const k = (j * size + i) * 4;
      rgb[k] = (core * 189 + haze * 94 + blue * 47 + pink * 134 + spark * 200) * dust;
      rgb[k + 1] = (core * 133 + haze * 98 + blue * 106 + spark * 213) * dust;
      rgb[k + 2] = (core * 87 + haze * 158 + blue * 174 + pink * 38 + spark * 246) * dust;
      rgb[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  // Compact star clusters and their blue and rose emission clouds.
  for (let i = 0; i < 1330; i++) {
    const r = 0.2 + random() * 0.7;
    const a = armAngle(r) + (i % 4) * Math.PI / 2 + (random() + random() - 1) * 0.64;
    const x = (1 + Math.cos(a) * r) * size / 2, y = (1 + Math.sin(a) * r) * size / 2;
    const w = 3 + random() ** 2 * 23;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, w);
    glow.addColorStop(0, random() < 0.24 ? "#fa4e9575" : "#639eff64");
    glow.addColorStop(1, "#00000000");
    ctx.fillStyle = glow;
    ctx.fillRect(x - w, y - w, w * 2, w * 2);
    ctx.fillStyle = "#e4f5ffa3";
    for (let n = 0; n < 18; n++) {
      const t = random() * 6.28, d = random() ** 2 * w;
      ctx.fillRect(x + Math.cos(t) * d, y + Math.sin(t) * d, 1.3, 1.3);
    }
  }
  return canvas;
}
