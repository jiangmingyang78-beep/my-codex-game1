import * as C from './cycle.js'
import { solve } from "./alignment.js";
import { dist, scale, clamp, event, aquatic } from "./lineage.js";
const { max, min, cos, sin, abs, atan2, PI, hypot } = Math;
const turn = (a, to, s) => a + max(-s, min(s, atan2(sin(to - a), cos(to - a))));
const cache = new WeakMap();
function fit(a, b, job) {
  const old = cache.get(b);
  const key = [a.id, b.progress, b.egg ? min(1, b.egg * 5) : 0, job].join("/");
  if (old?.key === key) return old.f;
  const f = solve(a, b, job);
  cache.set(b, { key, f });
  return f;
}
export function need(w, a, b) {
  if (
    !b ||
    a.retry > w.t ||
    b.retry > w.t ||
    b.independent ||
    a.energy < 0.375 ||
    b.energy <= 0
  )
    return null;
  if (b.egg) return "brood";
  if (b.k >= 9)
    return b.progress < 0.53 &&
      b.energy < 0.79 &&
      w.temp[w.id(b.x, b.y)] < 18 &&
      !(b.restUntil > w.t)
      ? "warm"
      : null;
  if (
    b.fedUntil > w.t ||
    b.energy > 0.676 ||
    (b.weaned && b.k!==5) || b.progress > 0.69 ||
    a.energy < 0.435
  )
    return null;
  return b.k === 5 && (a.sex || b.weaned) ? "provision" : "nurse";
}
function clear(w, x, y, b) {
  if (x < 0 || x > w.N - 1 || y < 0 || y > w.map.height - 1) return false;
  const i = w.id(x, y);
  return (
    !w.fire[i] &&
    !w.lava[i] &&
    (aquatic(b.k) || w.water[i] < 0.22) &&
    w.map.H[i] === w.map.H[w.id(b.x, b.y)]
  );
}
export function attend(w, pairs) {
  const taken = new Set();
  for (const [a, b] of pairs.sort(
    ([p, c], [q, d]) => dist(p, c) - dist(q, d),
  )) {
    if (
      taken.has(b) ||
      taken.has(a) ||
      a.unsafe ||
      b.unsafe ||
      a.energy <= 0 ||
      b.hatched === w.t
    )
      continue;
    const job = need(w, a, b);
    if (!job) continue;
    const f = fit(a, b, job);
    if (!f) {
      a.retry = w.t + 5;
      continue;
    }
    const dir = atan2(b.y - a.y, b.x - a.x),
      speed = 0.125 + 0.23 * scale[b.k];
    let best = Infinity,
      aim;
    for (const off of [
      0,
      0.18,
      -0.18,
      0.4,
      -0.4,
      0.76,
      -0.76,
      1.15,
      -1.15,
      1.57,
      -1.57,
      2.2,
      -2.2,
      PI,
    ]) {
      const angle = dir + off,
        x = b.x - f.gap * cos(angle),
        y = b.y - f.gap * sin(angle);
      if (!clear(w, x, y, b)) continue;
      let feasible = true;
      for (let t = 0.12; t < 1; t += 0.12)
        if (!clear(w, x + t * (b.x - x), y + t * (b.y - y), b))
          feasible = false;
      if (!feasible) continue;
      const d = hypot(x - a.x, y - a.y);
      if (d < best) {
        best = d;
        aim = { x, y, angle };
      }
    }
    if (!aim) {
      a.retry = w.t + 4;
      continue;
    }
    const u = min(1, speed / max(0.00001, best));
    const x = a.x + (aim.x - a.x) * u,
      y = a.y + (aim.y - a.y) * u;
    const i = w.id(x, y),
      j = w.id(a.x, a.y);
    if (
      w.fire[i] ||
      w.lava[i] ||
      abs(w.h[i] - w.h[j]) > 1.31 ||
      (!aquatic(a.k) && w.water[i] > 0.22)
    )
      continue;
    taken.add(a);
    taken.add(b);
    const pa = aim.angle + f.md,
      pb = aim.angle + f.bd;
    a.dir = turn(a.dir, pa, 0.78);
    b.dir = turn(b.dir, pb, 0.93);
    a.x = x;
    a.y = y;
    a.speed = best * u;
    a.action = "align";
    a.mode = a.speed > 0.02 ? "move" : "rest";
    b.action = b.egg ? "egg" : "wait";
    const turnError = max(
      abs(sin((pa - a.dir) / 2)),
      abs(sin((pb - b.dir) / 2)),
    );
    const ready = clamp(1 - best / (speed * 3) - turnError * 0.57);
    const weight = min(1, (a.blend || 0) + 0.43, ready + 0.22);
    a.blend = weight;
    a.matched = w.t;
    if (
      u < 1 ||
      turnError > 1e-6 ||
      weight < 1 ||
      abs(dist(a, b) - f.gap) > 1e-6
    ) {
      if (weight > 0.05) {
        a.pose = { ...f.p, weight };
        b.pose = { ...f.q, weight };
      }
      continue;
    }
    a.pose = f.p;
    b.pose = f.q;
    a.partner = b.id;
    b.partner = a.id;
    a.speed = 0;
    a.mode = "rest";
    a.action = job;
    b.carer = a.id;
    b.care++;
    b.support = w.t;
    if (job === "brood") {
      b.incubated = true;
      b.heated = w.t;
      a.energy -= .1/C.DAY;
    } else if (job === "warm") {
      b.action = "shelter";
      a.energy -= .4/C.DAY;
      b.energy += .3/C.DAY;
      b.restUntil = w.t + 8;
    } else {
      const food = min(0.157 * (1 - b.progress * 0.85), a.energy - 0.33);
      a.energy -= food;
      b.energy += food * 0.86;
      b.fedUntil = w.t + 6;
      b.action = "receive";
    }
    event(w, job, b, a, f.gap);
  }
}
// Distinguish a completed retreat from a mere flight animation.
export function experience(w, a, i, risk, mom, rand) {
  const p = a.progress,
    heat = w.temp[i],
    hazard = risk.length || w.fire[i];
  const shelter =
    w.tree[i] ||
    w.grass[i] > 0.61 ||
    (aquatic(a.k) && w.water[i] > 0.15) ||
    (a.k === 8 && w.rock[i]);
  const exposed =
    heat < 6 ||
    heat > 30 ||
    w.rain[i] > 0.08 ||
    (w.water[i] > 0.15 && !aquatic(a.k));
  if (!a.independent) {
    const loss = max(0, 7 - heat) * 0.00032 + w.rain[i] * 0.002;
    a.energy -= (a.egg?.5:10)/C.DAY * (
      0.0022 +
      0.0018 * (1 - p) +
      loss * (shelter ? 0.42 : 1) * (a.support >= w.t - 5 ? 0.29 : 1));
    if (a.egg) return;
    if (hazard) {
      a.threat = w.t;
      a.dangerAt ??= { x: a.x, y: a.y };
    } else if (
      a.dangerAt &&
      a.energy > 0.14 &&
      w.t - a.threat >= 3 &&
      (dist(a, a.dangerAt) > 0.7 || shelter)
    ) {
      a.evaded = (a.evaded || 0) + 1;
      a.dangerAt = null;
      event(w, "evaded", a);
    }
    if (
      !hazard &&
      shelter &&
      a.outside &&
      a.outside !== i &&
      (!a.refuge || w.t - a.refuge > 9)
    ) {
      a.refuge = w.t;
      a.shelters = (a.shelters || 0) + 1;
      event(w, "cover", a);
      a.outside = 0;
    }
    if (!shelter) a.outside = i;
    if (!hazard && a.lastCell !== undefined && a.lastCell !== i) {
      a.crossings = (a.crossings || 0) + 1;
      if (
        shelter &&
        exposed &&
        loss > 0.0003 &&
        a.lastCell !== a.lastSafe &&
        (!a.safeAt || w.t - a.safeAt > 5)
      ) {
        a.protected = (a.protected || 0) + 1;
        a.lastSafe = i;
        a.safeAt = w.t;
        event(w, "refuge", a, null, loss * 0.58);
      }
    }
    a.lastCell = i;
    if (!hazard && a.energy > 0.46 && a.own && w.t - (a.support || a.born) > 5)
      a.sustain = (a.sustain || 0) + 1;
    const food = clamp(
      (a.own * 0.65 + (a.patches?.length || 0) * 0.64 + (a.intake || 0) * 3) /
        5.4,
    );
    const safety = clamp(
      (a.evaded || 0) * 0.81 +
        (a.shelters || 0) * 0.36 +
        (a.protected || 0) * 0.17 +
        (a.detours || 0) * 0.35,
    );
    const endurance =
      clamp((a.sustain || 0) / 32) * clamp((a.crossings || 0) / 5);
    a.skill = food * 0.32 + safety * 0.24 + endurance * 0.22 + p * 0.22;
    a.safety = safety;
    if (
      a.canLeave && a.skill > 0.755 &&
      food > 0.56 &&
      safety >= 0.34 &&
      !hazard &&
      !a.dangerAt &&
      a.energy > 0.46 &&
      a.own >= 2 &&
      a.travel > 1.4 &&
      w.t - (a.support || a.born) > 9
    ) {
      a.independent = true;
      event(w, "independent", a, null, a.skill);
    }
  }
}
export function hazardScore(w, j, k) {
  if (w.lava[j] || w.fire[j]) return 1;
  if (!aquatic(k) && w.water[j] > 0.18) return 0.86;
  if (w.temp[j] < 6 || w.rain[j] > 0.08)
    return w.tree[j] ||
      w.grass[j] > 0.61 ||
      (aquatic(k) && w.water[j] > 0.15) ||
      (k === 8 && w.rock[j])
      ? 0.08
      : 0.49;
  return 0.03;
}
