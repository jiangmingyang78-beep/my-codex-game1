import { world, H, wall, trunk, blocked } from "./field.js";

// A texel holds a material, ramp index and two components of its surface normal.
export function landscape() {
  const land = new Uint8Array(world * H * 4);
  const crown = new Uint8Array(land.length);
  let seed = 4271;
  function random(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed >>> 8) % n;
  }
  let layer = land;
  function dot(x, y, id, tone, nx = 0, ny = 0) {
    if (x < 0 || x >= world || y < 0 || y >= H) return;
    const i = (x + y * world) * 4;
    layer[i] = id;
    layer[i + 1] = Math.min(4, Math.max(0, tone));
    layer[i + 2] = 128 + nx;
    layer[i + 3] = 128 + ny;
  }
  function rect(x, y, w, h, id, tone) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, id, tone);
  }
  function oval(x, y, w, h, id, tone) {
    for (let dy = -h; dy <= h; dy++)
      for (let dx = -w; dx <= w; dx++) {
        const a = dx / w;
        const b = dy / h;
        if (a * a + b * b <= 1)
          dot(x + dx, y + dy, id, tone - (b > 0.3 ? 1 : 0) + (b < -0.64 ? 1 : 0), 95 * a, 95 * b);
      }
  }
  function pine(x, y, h, shade, snow) {
    rect(x - 1, y - h, 2, h, 4, 0);
    for (let k = 0; k < 4; k++) {
      const top = y - h + Math.floor(k * h * 0.15);
      for (let j = 0; j < h * 0.34; j++) {
        const w = Math.floor(j * (0.47 + 0.08 * k));
        for (let i = -w; i <= w; i++) {
          const tip = j < h * 0.07 && snow;
          dot(
            x + i,
            top + j + random(2),
            tip ? 8 : 2,
            tip ? 3 : shade + (i < -w / 2 ? 1 : 0) - (j > h * 0.27 ? 1 : 0),
            i * 5,
            -26,
          );
        }
      }
    }
  }
  for (let x = 0; x < world; x++) {
    const far = 35 + Math.round(8 * Math.sin(x * 0.053) + 3 * Math.cos(x * 0.13) + 2 * Math.sin(x * 0.21));
    const ridge = 48 + Math.round(7 * Math.sin(x * 0.047 + 2) + 2 * Math.cos(x * 0.18));
    for (let y = 0; y < H; y++) {
      const sky = y < far;
      let id = sky ? 0 : y < ridge ? 1 : y < 63 ? 2 : y < 118 ? (x < 245 ? 3 : 8) : y < 126 ? 6 : 7;
      let tone = sky ? Math.floor(y / 11) : y < ridge ? 3 : y < 63 ? 2 : 2 + random(2);
      if (y >= 63 && y < 118) tone = 2 + Number(random(13) === 0) - Number(random(9) === 0);
      if (y >= 118 && y < 126) tone = y >= 122 ? 1 : 3;
      if (y >= 126) tone = 2;
      if (sky && ((x % 320) - 107) ** 2 + (y - 23) ** 2 < 96) id = 11;
      dot(x, y, id, tone);
    }
  }
  for (let j = 0; j < 34; j++) rect(random(world), 6 + random(22), 4 + random(26), 1, 0, 4);
  for (let x = 0; x < world; x += 3 + random(5)) pine(x, 62, 7 + random(12), 1, false);
  for (const x of [3, 14, 26, 64, 89, 126, 141, 214, 227, 257, 276, 299, 310, 344, 367, 398, 415, 450, 470])
    pine(x, 68 + random(8), 24 + random(32), 1, x > 245);
  // Lodge and warm lattice windows.
  function lodge(x, y) {
    rect(x - 22, y - 22, 45, 22, 4, 1);
    for (let j = 1; j < 21; j += 4) rect(x - 21, y - j, 43, 1, 4, 2);
    rect(x + 11, y - 36, 5, 13, 10, 1);
    rect(x + 10, y - 37, 7, 2, 10, 3);
    for (let j = 0; j < 17; j++) {
      const r = 5 + Math.floor(j * 1.35);
      rect(x - r, y - 36 + j, r * 2 + 1, 1, 9, j % 4 ? 2 : 1);
      dot(x - r, y - 36 + j, 9, 4);
      dot(x + r, y - 36 + j, 4, 0);
    }
    rect(x - 26, y - 19, 53, 2, 4, 0);
    for (const dx of [-18, 10]) {
      rect(x + dx, y - 14, 9, 9, 4, 0);
      for (const u of [1, 5]) for (const v of [1, 5]) rect(x + dx + u, y - 14 + v, 3, 3, 11, 3);
    }
    rect(x - 5, y - 14, 10, 14, 4, 0);
    rect(x - 4, y - 13, 8, 13, 4, 2);
    dot(x + 2, y - 6, 11, 3);
  }
  lodge(42, 76);
  lodge(389, 80);
  for (let j = 0; j < 460; j++) {
    const x = random(world);
    const y = 76 + random(40);
    if (x >= 245) rect(x, y, random(5) + 1, 1, 8, random(2) ? 3 : 1);
    else {
      rect(x, y, random(4) + 1, 1, 3, 1);
      rect(x + 1, y - 2, 1, 2, 3, 3);
      dot(x + 2, y - 1, 3, 4);
      if (random(9) === 0) dot(x + 1, y - 3, 6, 4);
    }
  }
  for (let i = 0; i < 80; i++) oval(random(world), 116 + random(5), 1 + random(5), 1 + random(2), 10, 2);
  for (let j = 0; j < 45; j++) oval(26 + random(31), 78 + random(35), 2 + random(3), 2, 10, 3);
  for (let y = 60; y < 124; y++) {
    if (blocked(wall, y)) dot(wall, y, 10, y % 6 === 0 ? 1 : 4);
    if (blocked(trunk, y)) dot(trunk, y, 4, 0);
  }
  // A single foreground surface shared by all occlusion modes.
  layer = crown;
  rect(159, 98, 31, 7, 4, 1);
  for (let x = 155; x <= 193; x += 6) oval(x, 103, 5, 4, 4, 2);
  for (const [x, y, w, h] of [
    [172, 67, 47, 32],
    [139, 76, 23, 18],
    [204, 74, 25, 22],
    [173, 43, 29, 18],
  ]) {
    oval(x, y, w, h, 5, 0);
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 32);
      const cx = x + Math.round((w - 3) * r * Math.cos(a));
      const cy = y + Math.round((h - 3) * r * Math.sin(a));
      const n = cy > 82 ? 1 : cy > 58 ? 2 : 3;
      oval(cx, cy, 7 + random(7), 5 + random(5), 5, n);
      for (let j = 0; j < 5; j++) rect(cx + random(13) - 7, cy - random(6), 2, 1, 5, n + 1);
    }
  }
  return { land, crown };
}
