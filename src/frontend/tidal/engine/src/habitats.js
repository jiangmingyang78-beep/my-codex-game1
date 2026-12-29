// Microhabitats derived from the existing surface. No writes to w.map or world RNG.
import { rng } from "./world.js";
const zones = [
  "林缘灌丛",
  "河漫芦苇滩",
  "潮间砾岸",
  "高山碎石坡",
  "干旱岩台",
  "乳草花甸",
  "苔藓湿林",
  "浅滩睡莲塘",
];
import {initialize,groupTick,species} from "./lineage.js";export {species};
export function habitats(w) {
  const rand = rng(w.seed ^ 0x54ac1a),
    sites = [[], [], []];
  w.zone = new Uint8Array(w.L);
  w.host = new Uint8Array(w.L);
  for (let i = 0; i < w.L; i++) {
    const { B, sea, H, U } = w.map,
      b = B[i],
      s = w.salt[i],
      dry = b !== 12;
    const shore = w.around(i).some((j) => B[j] === 12 && !sea[j]),
      coast = w.around(i).some((j) => sea[j]);
    const high = b === 6 || b === 7,
      delta = Math.max(...w.adj(i).map((j) => Math.abs(H[j] - H[i])));
    const patch =
      Math.sin(w.X(i) * 0.18 + (w.seed % 61)) +
      Math.cos(w.Y(i) * 0.22 + (w.seed % 37));
    const z = !dry
      ? !sea[i] && w.bed[i] < 0.67 && delta < 3
        ? 7
        : 255
      : high
        ? 3
        : coast
          ? 2
          : shore
            ? 1
            : w.rock[i] || U[i] < 0.22
              ? 4
              : w.tree[i]
                ? U[i] > 0.56
                  ? 6
                  : 0
                : patch > 0.16 || w.bloom[i]
                  ? 5
                  : 0;
    w.zone[i] = z;
    if (
      !w.tree[i] &&
      dry &&
      w.fuel[i] > 0.16 &&
      !w.lava[i] &&
      [0, 1, 5].includes(z) &&
      (s < 0.26 || w.bloom[i] > 0.14)
    ) {
      w.host[i] = 1;
      if (z === 5) w.bloom[i] = Math.max(0.26, w.bloom[i]);
    }
    if (w.lava[i] || delta > 3) continue;
    if (z === 0 || z === 5) {
      if (!w.tree[i] && w.fuel[i] > 0.36) sites[0].push(i);
    }
    if (z === 1 || z === 7) sites[1].push(i);
    if (w.bloom[i] > 0.21 && dry) sites[2].push(i);
  }
  w.community = { next: 0, rand: w.seed ^ 8915, animals: [] };
  initialize(w,sites,rand);
}
export function neighbours(w,party) {
  const g = w.community;
  if (!g) return;
  const rand = () =>
    (g.rand = (Math.imul(1664525, g.rand) + 1013904223) >>> 0) / 4294967296;
  groupTick(w,rand,party);
}
// Sub-cell relief and vegetation share the game's instanced voxel renderer.
export function detail(w, i, x, y, z, mesh, put) {
  const s = w.salt[i],
    b = w.zone[i];
  if (b === 255 || w.fire[i] || w.lava[i]) return;
  const block = (dx, dy, h, l, d, a, c, r = 0) =>
    put(mesh, x + dx, z + h, y + dy, l, d, a, c, 1, r);
  if (b === 3 || b === 4 || b === 2) {
    if (s > 0.39) return;
    const c =
      b === 4
        ? [0xc17e4e, 0x9e563a, 0xf1ae6d]
        : b === 2
          ? [0xb2aa95, 0x726e6a, 0xe4d1af]
          : [0x637480, 0x93a6ad, 0xe5f0fc];
    const t = 0.07 + s * (b === 4 ? 1.04 : 0.49);
    block(-0.11, 0.04, t / 2, 0.5, t, 0.46, c[0]);
    block(0.25, -0.19, t * 0.23, 0.24, t * 0.5, 0.31, c[1]);
    block(-0.12, 0.05, t, 0.44, 0.048, 0.42, c[2]);
    return;
  }
  if (b === 7 && s < 0.16 && w.water[i] > 0.08) {
    block(0, 0, 0.048, 0.65, 0.038, 0.46, 0x489556);
    block(0.04, 0, 0.071, 0.42, 0.035, 0.59, 0x73b94b);
    if (s < 0.06) {
      block(0.03, 0, 0.13, 0.21, 0.106, 0.18, 0xffccdd);
      block(0, 0, 0.192, 0.085, 0.06, 0.09, 0xffb52a);
    }
    return;
  }
  if (w.fuel[i] < 0.12 || w.snow[i] > 0.22) return;
  if (w.host[i]) {
    block(0, 0, 0.21, 0.045, 0.42, 0.05, 0x567933);
    for (const d of [-1, 1])
      block(0.113 * d, 0, 0.18 + 0.06 * d, 0.26, 0.04, 0.13, 0x86b643);
    if (w.bloom[i] > 0.13) {
      block(0, 0, 0.43, 0.186, 0.132, 0.173, 0xe17ca0);
      block(0.05, 0.016, 0.51, 0.12, 0.06, 0.092, 0xffcccf);
    }
  } else if (b === 1 && s < 0.58) {
    for (let j = 0; j < 3; j++) {
      let h = 0.42 + s * 0.72 - j * 0.09;
      block(
        -0.25 + j * 0.19,
        0.14 * j - 0.1,
        h * 0.5,
        0.051,
        h,
        0.064,
        0x709c35,
      );
      block(
        -0.25 + j * 0.19,
        0.14 * j - 0.1,
        h,
        0.08,
        0.23,
        0.088,
        j ? 0x995126 : 0xe4b446,
      );
    }
  } else if (b === 0 && s < 0.12) {
    block(0.1, 0, 0.18, 0.42, 0.36, 0.4, 0x478342);
    block(-0.16, 0.03, 0.23, 0.31, 0.36, 0.3, 0x66a134);
    if (w.fruit[i] > 0.05 || w.bloom[i] > 0.06)
      block(0.14, -0.12, 0.4, 0.1, 0.109, 0.11, 0xc73e31);
  } else if (b === 6 && s < 0.35) {
    block(0.22, 0.2, 0.04, 0.5, 0.08, 0.42, 0x499042);
    block(0.24, 0.2, 0.13, 0.067, 0.2, 0.07, 0xffeab7);
    block(0.24, 0.2, 0.23, 0.216, 0.098, 0.224, 0xc96732);
  }
}
