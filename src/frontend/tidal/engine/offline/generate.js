import { tileSine } from "./sine.js";
import { macro } from "./macro.js";
import { even, clip, gaussian, distance } from "./numeric.js";
const { abs, min, max, floor, sin, cos, hypot, sqrt, fround } = Math;
// Original drainage(): rank routes, rasterize cardinal reaches, then deposit talus.
function drainage({ h, flow, parent, peak, depth }, W) {
  const elevation = (i) => even(2.15 * h[i] + max(0, h[i] - 8) * 1.26);
  const X = (i) => 2 * (i % W),
    Y = (i) => 2 * floor(i / W);
  const candidates = [],
    starts = [],
    channels = new Map(),
    aprons = new Map();
  const key = (x, y) => y * 4096 + x;
  for (let i = 0; i < h.length; i++) {
    if (h[i] <= max(8, h[peak] * 0.54)) continue;
    let p = i;
    const route = [p];
    while (parent[p] >= 0 && h[p] > 0) {
      p = parent[p];
      route.push(p);
      if (route.length > 4 && depth[p] > 0 && h[p] < 7) break;
    }
    if (route.length < 5) continue;
    const end = route[min(7, route.length - 1)];
    candidates.push({
      value:
        elevation(i) -
        elevation(end) +
        min(8, flow[i]) +
        min(12, flow[end]) * 0.4,
      route,
    });
  }
  candidates.sort((a, b) => b.value - a.value || b.route[0] - a.route[0]);
  for (const { route } of candidates) {
    const origin = route[0];
    if (
      elevation(origin) > elevation(peak) * 0.84 ||
      starts.some((s) => hypot(X(s) - X(origin), Y(s) - Y(origin)) < 13)
    )
      continue;
    const steps = [];
    let load = 0,
      target,
      u;
    for (let j = 1; j < route.length; j++) {
      const p = route[j - 1];
      u = route[j];
      let x = X(p),
        y = Y(p);
      const dx = (X(u) - x) / 2,
        dy = (Y(u) - y) / 2,
        z = elevation(p),
        v = elevation(u);
      const points = [[x, y]];
      for (let k = 0; k < 2; k++) {
        if (dx) points.push([(x += dx), y]);
        if (dy) points.push([x, (y += dy)]);
      }
      target = [x, y];
      for (let k = 0; k < points.length - 1; k++) {
        const [a, b] = points[k];
        if (channels.has(key(a, b))) {
          target = [a, b];
          break;
        }
        let f = k / (points.length - 1);
        if (z - v > 5) f = k <= 1 ? 0.5 * f : 0.82;
        steps.push([a, b, even(z + (v - z) * f), flow[p]]);
      }
      if (channels.has(key(...target))) break;
    }
    if (steps.length < 7) continue;
    const dest = key(...target),
      base = channels.get(dest)?.z ?? elevation(u);
    if (steps.at(-1)[2] < base) continue;
    if (!channels.has(dest))
      channels.set(dest, { z: base, dx: 0, dy: 0, drop: 0, flow: flow[u] });
    steps.push([...target, base, flow[u]]);
    for (let j = 0; j < steps.length - 1; j++) {
      const [x, y, z, q] = steps[j],
        [a, b, v] = steps[j + 1],
        dx = a - x,
        dy = b - y,
        drop = z - v;
      if (drop < 0) throw Error("溪流高程顺序异常");
      channels.set(key(x, y), { z, dx, dy, drop, flow: q });
      const capacity = drop * sqrt(q + 1);
      if (load > capacity && drop <= 1 && load > 2) {
        const r = min(5, floor(sqrt(load)) + 1);
        for (let s = -r; s <= r; s++)
          for (let t = -r; t <= r; t++)
            if (s * s + t * t <= r * r && s * dx + t * dy >= -1)
              aprons.set(key(x + s, y + t), z);
        load *= 0.48;
      } else load = min(22, load * 0.91 + capacity * 0.52);
    }
    starts.push(origin);
    if (starts.length === 8) break;
  }
  return { channels, aprons, key };
}
// world.tile() samples absolute coordinates, so the interiors can be evaluated
// directly in row order. No chunk borders or random draws are discarded.
export function generateMap(seed, width = 336) {
  if (
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 4294967295 ||
    ![336, 384].includes(width)
  )
    throw Error("无效种子或地图尺寸");
  const height = width === 336 ? 244 : 288,
    w = width / 2,
    h = height / 2,
    L = height * width;
  const m = macro(seed, w, h),
    { channels, aprons, key } = drainage(m, w);
  const H = [],
    B = [],
    D = [],
    C = [],
    T = [],
    U = [],
    sea = [],
    falls = [];
  const cache = new Float64Array(width * height).fill(NaN);
  function noise(x, y, detail = false) {
    const pos = y * width + x;
    if (!detail && !Number.isNaN(cache[pos])) return cache[pos];
    const a = tileSine(x * 127.1 + y * 311.7 + seed) * 43758.5453;
    if (!detail) cache[pos] = a - floor(a) - 0.5;
    return a - floor(a) - 0.5;
  }
  function smooth(i, j, k) {
    const x = i / k,
      y = j / k,
      a = floor(x),
      b = floor(y);
    let u = x - a,
      v = y - b;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      2 *
      ((1 - v) * ((1 - u) * noise(a, b) + u * noise(a + 1, b)) +
        v * ((1 - u) * noise(a, b + 1) + u * noise(a + 1, b + 1)))
    );
  }
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const n = smooth(i, j, 4) + 0.4 * smooth(i, j, 2),
        q = noise(i, j, true);
      const y = clip(j * 0.5 + 0.34 * n, 0, h - 1),
        x = clip(i * 0.5 + 0.41 * smooth(i, j, 5), 0, w - 1);
      const iy = floor(y),
        ix = floor(x),
        u = x - ix,
        v = y - iy;
      const a = iy * w + ix,
        b = iy * w + min(ix + 1, w - 1),
        c = min(iy + 1, h - 1) * w + ix,
        d = c + b - a;
      const interp = (f) =>
        f[a] * (1 - v) * (1 - u) +
        f[b] * (1 - v) * u +
        f[c] * v * (1 - u) +
        f[d] * v * u;
      const level = interp(m.h),
        temp = interp(m.temp) + 0.04 * n,
        humid = interp(m.humid) + 0.075 * n;
      const high = interp(m.high),
        dry = interp(m.dry),
        plateau = interp(m.plateau),
        depth = interp(m.depth),
        ocean = interp(m.sea);
      const water = depth + 0.29 * n > 0,
        wet = -depth * 2;
      let z = water
        ? max(1, even(level * 2.15))
        : max(1, even(level * 2.15 + 0.6 * n)) + 1;
      if (ocean > 0) z = 0;
      let bi = 0;
      if (temp > 0.68 && humid > 0.42) bi = 1;
      if (temp > 0.57 && humid < 0.65) bi = 2;
      if (dry > 0.24 && humid < 0.55) bi = 3;
      if (dry > 0.4 && plateau > 0.33) bi = 4;
      if (temp < 0.38) bi = 5;
      if (temp < 0.155 || level > 7.7) bi = 6;
      if (level > 5.22 && high > 1.13 && temp >= 0.155) bi = 7;
      if (temp > 0.42 && wet < 4 && humid > 0.76 && level < 1.91) bi = 8;
      if (ocean > -0.98 && level < 1.25 && temp > 0.22) bi = 9;
      if (temp > 0.66 && ocean > -3.6 && humid > 0.5 && wet > 1.4) bi = 10;
      if (dry > 0.54 && wet <= 3.2 && plateau < 0.32) bi = 11;
      const s3 = smooth(i, j, 3),
        detail = 1.2 - abs(smooth(i, j, 6) + 0.25 * s3) - 0.35 * abs(n);
      z += even((detail - 0.56) * clip(high - 3, 0, 8) * clip(wet / 5));
      if (z > 17 && !water)
        bi = detail < 0.48 || (high > 6 && q < -0.29 && z < 26) ? 7 : 6;
      if (water) bi = 12;
      else {
        z += even(max(0, level - 8) * 1.26 * (1 + 0.17 * n - 0.13 * abs(s3)));
        if (z > 16) bi = z > 40 + 7 * n || detail > 0.71 ? 6 : 7;
      }
      const point = key(i, j),
        bank = aprons.get(point),
        channel = channels.get(point);
      if (bank < 17 && bi !== 12 && abs(z - bank) < 4 && q > -0.42) {
        bi = 9;
        z = clip(z, bank + 1, bank + 2);
      }
      const direction = (t) => Math.sign(t) * floor(abs(t) + 0.5);
      let dx = direction(interp(m.dx)),
        dy = direction(interp(m.dy));
      if (channel) {
        bi = 12;
        ({ z, dx, dy } = channel);
        if (channel.drop > 0) falls.push([i, j, channel.drop, dx, dy]);
      }
      H.push(z);
      B.push(bi);
      D.push(fround(max(1, depth * 2)) * 100);
      C.push([fround(dx), fround(dy)]);
      T.push(fround(temp));
      U.push(fround(humid));
      sea.push(+(ocean > 0));
    }
  // Same wind field and spawn scoring as the existing export.py adapter.
  const gyx = gaussian(H, width, 1.4, true),
    W = [];
  const quality = gaussian(
    B.map((b) => +[0, 1, 2, 5, 8, 10, 11].includes(b)),
    width,
    6,
  );
  const fresh = B.map((b, i) => +(b === 12 && !sea[i])),
    bank = distance(fresh, width),
    sm = gaussian(H, width, 1, true);
  let best = -Infinity,
    first = 0,
    second = 0;
  const px = 2 * (m.peak % w),
    py = 2 * floor(m.peak / w);
  for (let i = 0; i < L; i++) {
    const x = i % width,
      y = floor(i / width);
    const gx = fround(
      (gyx[x === width - 1 ? i : i + 1] - gyx[x === 0 ? i : i - 1]) /
        (x === 0 || x === width - 1 ? 1 : 2),
    );
    const gy = fround(
      (gyx[y === height - 1 ? i : i + width] - gyx[y === 0 ? i : i - width]) /
        (y === 0 || y === height - 1 ? 1 : 2),
    );
    const vx =
        0.86 + 0.18 * sin(seed * 0.024 + y * 0.16) - fround(gx * fround(0.11)),
      vy = 0.38 * cos(seed * 0.024 + x * 0.11) - fround(gy * fround(0.11));
    W.push([vx, vy, gx, gy].map((a) => even(a * 1000) / 1000));
    const score =
      [0, 1, 2, 5, 8, 10, 11].includes(B[i]) && bank[i] < 8
        ? quality[i] -
          0.025 * abs(bank[i] - 4) -
          fround(fround(0.02) * abs(H[i] - sm[i])) -
          0.001 * hypot(x - px, y - py)
        : -100;
    if (score > best) {
      first = i;
      best = score;
    }
  }
  best = Infinity;
  for (let i = 0; i < L; i++)
    if (fresh[i]) {
      const score =
        hypot(
          (i % width) - (first % width),
          floor(i / width) - floor(first / width),
        ) - min(2, D[i] / 100);
      if (score < best) {
        second = i;
        best = score;
      }
    }
  return {
    seed,
    width,
    height,
    spawn: [first, second, first + width * 3 - 4],
    H,
    B,
    D,
    C,
    W,
    T,
    U,
    sea,
    falls,
  };
}
