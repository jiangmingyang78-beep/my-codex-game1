export const W = 320,
  H = 180,
  world = 480;
export const wall = 80,
  trunk = 174;
export const blocked = (x, y) => (x === wall && y >= 60 && y <= 123) || (x === trunk && y >= 64 && y <= 110);
export const iceAt = (x, y) => x >= 245 && y >= 126;
export const onSnow = (x, y) => x >= 245 && y >= 62 && y < 118;
export const protectedAt = (y) => y >= 98;
export function latched(active, ratio) {
  return active ? ratio > 0.08 : ratio >= 0.25;
}

export function lights() {
  const lamps = [
    [74, 94],
    [168, 87],
  ];
  for (let i = 2; i < 64; i++) {
    const x = (19 + 73 * i) % 318;
    const px = x >= 48 && x < 116 ? 116 + ((i * 43) % 191) : x;
    lamps.push([px === trunk ? px - 1 : px, 70 + ((i * 31) % 47)]);
  }
  const length = world * H;
  const stamp = new Uint8Array(length);
  const queue = new Int32Array(length);
  const distance = new Uint8Array(length);
  const energy = new Float32Array(length);
  const dx = new Float32Array(length);
  const dy = new Float32Array(length);
  const pixels = new Uint8Array(length * 4);
  const solid = Uint8Array.from({ length }, (_, i) => Number(blocked(i % world, Math.floor(i / world))));
  const radius = 25;
  function spread(sx, sy, tag) {
    const origin = sy * world + sx;
    if (solid[origin]) return;
    let end = 1;
    queue[0] = origin;
    stamp[origin] = tag;
    distance[origin] = 0;
    function enqueue(i, d) {
      if (stamp[i] === tag || solid[i]) return;
      stamp[i] = tag;
      distance[i] = d;
      queue[end++] = i;
    }
    for (let j = 0; j < end; j++) {
      const i = queue[j];
      const x = i % world;
      const d = distance[i];
      add(i, sx - x, sy - Math.floor(i / world), d);
      if (d + 1 >= radius) continue;
      if (x > 0) enqueue(i - 1, d + 1);
      if (x < world - 1) enqueue(i + 1, d + 1);
      if (i >= world) enqueue(i - world, d + 1);
      if (i + world < length) enqueue(i + world, d + 1);
    }
  }
  function add(i, x, y, d) {
    const k = 2.25 * (1 - d / radius) ** 2;
    energy[i] += k;
    const f = k / Math.hypot(x, y, 6);
    dx[i] += x * f;
    dy[i] += y * f;
  }
  function point(sx, sy) {
    for (let y = Math.max(0, sy - radius); y <= Math.min(H - 1, sy + radius); y++) {
      for (let x = Math.max(0, sx - radius); x <= Math.min(world - 1, sx + radius); x++) {
        const d = Math.hypot(x - sx, y - sy);
        if (d < radius) add(y * world + x, sx - x, sy - y, d);
      }
    }
  }
  return {
    lamps,
    pixels,
    solve(flood, count) {
      energy.fill(0);
      dx.fill(0);
      dy.fill(0);
      stamp.fill(0);
      for (let j = 0; j < count; j++) {
        const [x, y] = lamps[j];
        if (flood) spread(x, y, j + 1);
        else point(x, y);
      }
      for (let i = 0; i < length; i++) {
        const m = energy[i];
        const s = 127 / (m || 1);
        pixels[i * 4] = Math.min(255, Math.round(m * 16));
        pixels[i * 4 + 1] = Math.round(128 + dx[i] * s);
        pixels[i * 4 + 2] = Math.round(128 + dy[i] * s);
        pixels[i * 4 + 3] = 0;
      }
      for (let j = 0; j < count; j++) {
        const [x, y] = lamps[j];
        pixels[4 * (y * world + x) + 3] = 255;
        pixels[4 * ((y - 1) * world + x) + 3] = 168;
      }
      return energy[94 * world + 85];
    },
  };
}

// Sparse world coordinates. Thawing hides a footprint without extending its life.
export class Tracks {
  marks = new Map();
  step(x, y, t, frozen) {
    if (!onSnow(x, y) && !(frozen && iceAt(x, y))) return;
    const key = y * world + x;
    const last = this.marks.get(key);
    if (last === undefined || t - last >= 18) this.marks.set(key, t);
  }
  paint(t, pan, frozen, data) {
    data.fill(0);
    for (const [key, born] of this.marks) {
      const age = t - born;
      const x = (key % world) - pan;
      const y = Math.floor(key / world);
      if (age >= 18) {
        this.marks.delete(key);
        continue;
      }
      if (x < 1 || x >= W - 1 || y >= H - 1 || (!frozen && iceAt(x + pan, y))) continue;
      data[y * W + x] = data[(y + 1) * W + x] = Math.round(255 * (1 - age / 18));
    }
  }
}
