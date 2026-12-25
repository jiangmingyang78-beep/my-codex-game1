import { random } from "./random.js";
import { clip, gaussian, sampler, distance } from "./numeric.js";
const { min, max, sin, cos, abs, sqrt, exp, floor } = Math;
// Fixed world type 2, exactly as in OriginalMap/generate.py.
const bays = [
  [-0.96, 0.03, 0.12, 0.15],
  [-0.65, -0.54, 0.18, 0.09],
  [0.79, 0.3, 0.125, 0.2],
  [0.3, -0.7, 0.12, 0.19],
];
const islands = [
  [-0.99, -0.32, 0.048, 0.08],
  [-0.91, -0.44, 0.03, 0.05],
  [-0.88, -0.64, 0.085, 0.07],
  [-0.78, -0.72, 0.05, 0.05],
  [-0.72, -0.79, 0.033, 0.034],
  [-0.63, -0.94, 0.024, 0.04],
  [-0.36, -0.96, 0.085, 0.052],
  [-0.25, -1, 0.035, 0.04],
  [0.19, -0.95, 0.067, 0.05],
  [0.31, -1.02, 0.03, 0.024],
  [0.47, -0.9, 0.046, 0.04],
  [0.63, -0.87, 0.079, 0.12],
  [0.74, -0.79, 0.046, 0.055],
  [0.84, -0.68, 0.036, 0.03],
  [0.92, -0.55, 0.027, 0.064],
  [1, 0.22, 0.041, 0.061],
];
const cuts = [
  [0.18, -0.94, 0.035],
  [0.58, -0.95, 0.055],
  [0.78, -0.94, 0.033],
  [-0.4, -1.02, 0.05],
];
const hollows = [
  [-0.38, 0.33, 0.088, 3.8],
  [0.095, 0.414, 0.078, 3.66],
  [0.39, -0.409, 0.075, 3.7],
  [-0.43, -0.16, 0.126, 3.1],
];
function ridge(cx, cy, angle, length, width, amp) {
  const c = cos(angle),
    s = sin(angle);
  return (u, v, g, p, q) => {
    const x = u - cx,
      y = v - cy,
      l = x * c + y * s,
      m = y * c - x * s + 0.024 * g;
    return (
      amp *
      max(0, 1 - abs(m) / width) ** 1.25 *
      exp(-((l / length) ** 4)) *
      (1 + 0.15 * p + 0.13 * q + 0.15 * sin(29 * l + 2))
    );
  };
}
export function macro(seed, W, H) {
  const n = W * H,
    field = () => new Float64Array(n),
    rng = random(seed),
    layer = sampler(seed, W, H);
  function noise(sigma) {
    const r = field();
    for (let i = 0; i < n; i++) r[i] = rng.normal();
    const a = gaussian(r, W, sigma);
    let mean = 0,
      variance = 0;
    for (const x of a) mean += x;
    mean /= n;
    for (const x of a) variance += (x - mean) ** 2;
    const std = sqrt(variance / n);
    for (let i = 0; i < n; i++) a[i] /= std;
    return a;
  }
  const [F, G, P, Q] = [9.5, 4, 1.5, 0.66].map(noise);
  const { uniform: R, integer } = random(seed * 101 + 3);
  const angle = R(-1.15, 1.15),
    xc = R(-0.32, 0.28),
    yc = R(0.35, 0.51),
    amp = R(11, 20),
    spurs = 3 + integer(5);
  const ridges = [ridge(xc, yc, angle, R(0.34, 0.58), R(0.13, 0.25), amp)];
  for (let i = 0; i < spurs; i++) {
    const d = R(-0.34, 0.34),
      theta = angle + (integer(2) ? 1 : -1) * R(0.42, 1.36);
    ridges.push(
      ridge(
        xc + d * cos(angle),
        yc + d * sin(angle),
        theta,
        R(0.135, 0.32),
        R(0.07, 0.17),
        amp * R(0.46, 0.89),
      ),
    );
  }
  const west = ridge(-0.56, 0.06, R(-1.55, 1.55), 0.29, 0.19, 6),
    south = ridge(-0.43, -0.41, R(-1.55, 1.55), 0.34, 0.18, 4.1);
  const z = field(),
    high = field(),
    dry = field(),
    plateau = field(),
    temp = field(),
    humid = field(),
    flow = field();
  let shadow;
  for (let i = 0; i < n; i++) {
    const X = i % W,
      Y = floor(i / W),
      x = (X - W / 2) / 72,
      y = (Y - H / 2) / 51.5;
    const f = F[i],
      g = G[i],
      p = P[i],
      q = Q[i],
      u = x + 0.058 * f + 0.022 * p,
      v = y + 0.063 * g + 0.021 * p;
    const r = ((abs(u) / 0.88) ** 2.1 + (abs(v) / 0.97) ** 2.1) ** 0.476;
    let coast =
      (1 - r) * 10 + 0.85 * g + 0.42 * p + 0.18 * q + layer(0, X, Y) * 0.44;
    coast += 1.9 * exp(-(((u + 0.61) / 0.37) ** 2) - ((v - 0.5) / 0.21) ** 2);
    coast +=
      clip(abs(r - 0.38) / 0.53) *
      (0.41 * p + 0.21 * q + 0.46 * sin(9 * u + 5 * v));
    for (const [xx, yy, w, l] of bays)
      coast -= 3.6 * exp(-(((u - xx) / w) ** 2) - ((v - yy) / l) ** 2);
    for (const [xx, yy, w, l] of islands)
      coast = max(
        coast,
        1.67 -
          ((x - xx + 0.022 * p) / w) ** 2 -
          ((y - yy + 0.018 * g) / l) ** 2 +
          0.47 * p +
          0.31 * q,
      );
    coast -= 3 * exp(-(((u + 0.21) / 0.24) ** 2) - ((v + 0.7) / 0.34) ** 2);
    const axis = 0.16 * sin(4.7 * v + 3.6) + 0.12 + 0.03 * g;
    let h =
      1.8 +
      1.53 * v +
      1.94 * abs(u - axis) +
      0.44 * f +
      0.36 * g +
      0.17 * p +
      0.08 * q +
      0.22 * layer(3, X, Y);
    h += 1.35 * exp(-(((u - axis) / 0.12) ** 2)) * max(0, v);
    h -= 0.96 * exp(-(((u - axis) / 0.134) ** 2));
    let a = 0;
    for (const spur of ridges) a = max(a, spur(u, v, g, p, q));
    high[i] =
      (a + west(u, v, g, p, q)) * (1.04 - 0.11 * abs(g) + 0.05 * abs(p));
    h += high[i] * (0.92 + (0.61 * (amp - 11)) / 9);
    h += south(u, v, g, p, q);
    plateau[i] = clip(
      (0.43 -
        sqrt((u - 0.54) ** 2 + (v + 0.27) ** 2) +
        0.046 * g +
        0.018 * p -
        0.11) /
        0.18,
    );
    h += plateau[i] * 3.2;
    if (y < -0.78 || abs(x) > 0.85) h = max(h, coast * 1.08);
    h = min(h, coast * 2.6);
    if (coast < 0.55) h = coast + 0.27 * layer(2, X, Y);
    h = min(h, (1.075 - max(abs(x), abs(y))) * 24 + g * 0.46);
    h -=
      3.5 * exp(-(((y + 0.798 - 0.118 * sin(6 * x) - 0.045 * g) / 0.047) ** 2));
    for (const [xx, yy, ww] of cuts)
      h -=
        4.5 *
        exp(
          -(((x - xx + 0.42 * (y - yy) + 0.016 * p) / ww) ** 2) -
            ((y - yy) / 0.126) ** 2,
        );
    for (const [cx, cy, radius, d] of hollows)
      h -= d * exp(-((u - cx) ** 2 + (v - cy) ** 2) / radius ** 2);
    z[i] =
      h +
      clip((h - 5) / 10) *
        (1.9 * (0.72 - abs(p + 0.42 * g)) +
          0.94 * (0.75 - abs(q)) +
          0.67 * p +
          1.45 * g);
    shadow = X ? max(shadow, high[i] + X * 0.116) : high[i];
    dry[i] = exp(-(((u - 0.53) / 0.42) ** 2) - ((v + 0.345) / 0.39) ** 2);
    temp[i] = 0.61 - 0.49 * v;
    humid[i] =
      0.74 -
      0.064 * (shadow - X * 0.116) -
      0.59 * dry[i] +
      0.086 * f +
      0.051 * g +
      0.037 * layer(1, X, Y);
    flow[i] = clip(humid[i] + 0.34, 0.21, 1.5);
  }
  const { h, parent, sea, order } = flood(z, W);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    if (parent[i] >= 0) flow[parent[i]] += flow[i];
  }
  const water = sea.slice(),
    dx = field(),
    dy = field();
  const big = distance(
    flow.map((x) => +(x > 540)),
    W,
  );
  let peak = 0;
  for (let i = 0; i < n; i++) {
    if (h[i] > h[peak]) peak = i;
    temp[i] = temp[i] - 0.049 * h[i] + 0.038 * G[i] + 0.018 * P[i];
    if (sea[i]) continue;
    if (h[i] - z[i] > 0.54) water[i] = 1;
    if (
      flow[i] > 27 ||
      cross(i, W, n).some((j) => flow[j] > 186) ||
      big[i] <= 1.55
    ) {
      water[i] = 1;
      dx[i] = (parent[i] % W) - (i % W);
      dy[i] = floor(parent[i] / W) - floor(i / W);
    }
  }
  const wet = distance(water, W),
    depth = distance(water, W, 0),
    ocean = distance(sea, W, 0),
    land = distance(sea, W);
  for (let i = 0; i < n; i++) {
    humid[i] += 0.275 * exp(-wet[i] / 2);
    depth[i] -= wet[i];
    ocean[i] -= land[i];
  }
  return {
    h,
    temp,
    humid,
    high,
    dry,
    plateau,
    flow,
    depth,
    sea: ocean,
    dx,
    dy,
    peak,
    parent,
  };
}
function cross(i, w, n) {
  const a = [];
  if (i >= w) a.push(i - w);
  if (i + w < n) a.push(i + w);
  if (i % w) a.push(i - 1);
  if (i % w !== w - 1) a.push(i + 1);
  return a;
}
function flood(z, W) {
  const n = z.length,
    sea = new Uint8Array(n),
    stack = [0];
  sea[0] = 1;
  while (stack.length) {
    const i = stack.pop();
    for (const j of cross(i, W, n))
      if (!sea[j] && z[j] <= 0) {
        sea[j] = 1;
        stack.push(j);
      }
  }
  const h = z.slice(),
    parent = new Int32Array(n).fill(-1),
    seen = sea.slice(),
    heap = [],
    order = [];
  // Match Python's tuple ordering (height, row-major index), including ties.
  const lt = (a, b) => h[a] < h[b] || (h[a] === h[b] && a < b);
  function push(i) {
    let j = heap.length;
    while (j && lt(i, heap[(j - 1) >> 1])) {
      heap[j] = heap[(j - 1) >> 1];
      j = (j - 1) >> 1;
    }
    heap[j] = i;
  }
  function pop() {
    const first = heap[0],
      v = heap.pop();
    if (heap.length) {
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let k = 2 * i + 1;
        if (k + 1 < heap.length && lt(heap[k + 1], heap[k])) k++;
        if (!lt(heap[k], v)) break;
        heap[i] = heap[k];
        i = k;
      }
      heap[i] = v;
    }
    return first;
  }
  for (let i = 0; i < n; i++) {
    if (sea[i]) {
      h[i] = 0;
      if (cross(i, W, n).some((j) => !sea[j])) push(i);
    } else h[i] = z[i] = max(0.1, z[i]);
  }
  const offsets = [-W, W, -1, 1, -W - 1, W + 1, -W + 1, W - 1];
  while (heap.length) {
    const i = pop();
    order.push(i);
    for (const offset of offsets) {
      const j = i + offset;
      if (j < 0 || j >= n || seen[j]) continue;
      seen[j] = 1;
      parent[j] = i;
      h[j] = max(h[i] + 0.001, z[j]);
      push(j);
    }
  }
  return { sea, h, parent, order };
}
