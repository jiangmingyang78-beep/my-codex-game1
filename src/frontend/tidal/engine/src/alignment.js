import { Group } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { grow } from "./ontogeny.js";
import { boxes } from "./geometry.js";
const { PI, abs, min, max } = Math;
let models;
const rigs = new Map();
export function prepare(lib) {
  models = lib;
  rigs.clear();
}
// Joint angles in the original Blender armature. Return to the animation
// mixer on release. The contact solver and display use the same transforms.
export function posture(root, a, bones) {
  const q = a.pose,
    w = q?.weight ?? 1;
  root.rotation.x = q?.side ? (w * PI) / 2 : 0;
  root.position.set(
    0,
    q?.side
      ? q.pivot * (1 - Math.cos((w * PI) / 2)) + (q.lift - q.pivot) * w
      : 0,
    q?.side ? -q.pivot * Math.sin((w * PI) / 2) : 0,
  );
  if (!q) return;
  root.scale.y *= 1 + ((q.squat || 1) - 1) * w;
  for (const b of bones) {
    if (b.name === "body") b.rotation.set(-PI / 2, 0, 0);
    else {
      const n = b.name;
      let pitch = n === "neck" ? q.dip : n === "head" ? q.pitch - q.dip : 0;
      if (q.side)
        pitch = n.startsWith("paw")
          ? -0.59
          : n.startsWith("leg")
            ? 0.59
            : pitch;
      b.rotation.set(0, pitch * w, 0);
    }
  }
}
function shape(a, q, dir) {
  const key = a.k + "-" + a.sex + "-" + !!a.egg + "-" + !!a.mom;
  let r = rigs.get(key);
  if (!r) {
    const base = clone(models[3 + 2 * (a.k - 3) + a.sex].scene),
      m = new Group(),
      bones = [];
    m.add(base);
    base.traverse((o) => {
      if (o.isBone) bones.push(o);
    });
    const state = { ...a };
    r = { m, base, bones, state, update: grow(state, base, m) };
    rigs.set(key, r);
  }
  Object.assign(r.state, a, { pose: q });
  r.update(0);
  posture(r.base, r.state, r.bones);
  r.m.rotation.y = dir;
  r.m.updateMatrixWorld(true);
  return boxes(r.m);
}
// First separating plane encountered while closing along the local X axis.
// Intersect the translation intervals of every face normal and edge cross.
function limit(a, b) {
  if (
    a.bounds.max.y < b.bounds.min.y ||
    b.bounds.max.y < a.bounds.min.y ||
    a.bounds.max.z < b.bounds.min.z ||
    b.bounds.max.z < a.bounds.min.z
  )
    return -Infinity;
  const offset = a.center.clone().sub(b.center),
    edges = a.edge.concat(b.edge);
  let lo = -Infinity,
    hi = Infinity;
  const test = (v) => {
    const c = v.dot(offset),
      r = edges.reduce((s, e) => s + abs(e.dot(v)), 0);
    if (abs(v.x) < 1e-10) return abs(c) <= r + 1e-9;
    const u = c / v.x,
      w = abs(r / v.x);
    lo = max(lo, u - w);
    hi = min(hi, u + w);
    return lo < hi;
  };
  for (const v of a.axes.concat(b.axes)) if (!test(v)) return -Infinity;
  for (const e of a.edge)
    for (const f of b.edge) if (!test(e.clone().cross(f))) return -Infinity;
  return hi;
}
function close(A, B, job) {
  let stop = 0,
    anchor = 0;
  for (const a of A)
    for (const b of B) {
      const target =
        job === "nurse"
          ? a.tag === "belly" && b.tag === "snout"
          : job === "provision"
            ? a.tag === "snout" && b.tag === "snout"
            : true;
      if (a.bounds.max.x - b.bounds.min.x < (target ? anchor : stop)) continue;
      const d = limit(a, b);
      if (target) anchor = max(d, anchor);
      else stop = max(d, stop);
    }
  // Sub-pixel tolerance for float32 skinning, with a positive clearance
  // on every unrelated block. No transfer when any other part blocks access.
  return anchor > stop + 0.0001 ? anchor - 0.000025 : null;
}
const neutral = () => ({ pitch: 0, dip: 0 });
export function solve(m, b, job) {
  if (!models) return null;
  const k = b.k,
    feed = job === "provision",
    bird = k >= 9,
    md = feed ? 0 : -PI / 2,
    bd = bird ? md : PI;
  let p = neutral(),
    q = neutral();
  if (bird) {
    p.squat = job === "brood" ? 0.62 : 0.84;
    const gap = close(shape(m, p, md), shape(b, q, bd), job);
    return gap ? { p, q, gap, md, bd } : null;
  }
  const z = [0.423, 0.311, 0.66, 0.256, 0.65, 0.94][k - 3],
    width = [0.35, 0.59, 0.41, 0.39, 0.69, 0.54][k - 3];
  if (!feed && k !== 8)
    Object.assign(p, { side: true, pivot: z, lift: width * 0.57 });
  let A = shape(m, p, md),
    B = shape(b, q, bd);
  const nose = (L, s) =>
    L.filter((v) => v.tag === "snout").sort(
      (a, b) => s * (b.center.x - a.center.x),
    )[0];
  const belly = A.find((v) => v.tag === "belly");
  if (feed) {
    const ny = nose(B, -1).center.y;
    for (const bend of [0.25, 0.55, 0.8, 1.05, 1.22]) {
      p.dip = bend;
      p.pitch = bend * 0.7;
      A = shape(m, p, md);
      const py = nose(A, 1).center.y;
      if (py > ny && py < ny * 1.35) {
        p.squat = ny / py;
        A = shape(m, p, md);
      }
      const gap = close(A, B, job);
      if (gap) return { p, q, gap, md, bd };
      p.squat = 1;
    }
    return null;
  }
  const target = k === 8 ? belly.bounds.min.y + 0.003 : belly.center.y;
  for (const dip of k === 8
    ? [0, 0.4, 0.7, 0.95, 1.12, 1.3, 1.5]
    : [0, 0.35, 0.72, 1, 1.26, -0.28]) {
    q.dip = dip;
    q.pitch = k === 8 ? -0.36 : dip * 0.65;
    B = shape(b, q, bd);
    const ny = nose(B, -1).center.y;
    if (k === 8) {
      const ratio = (nose(B, -1).bounds.max.y - 0.003) / belly.bounds.min.y;
      if (ratio < 0.57 || ratio > 1.13) continue;
      p.squat = ratio;
      A = shape(m, p, md);
    } else if (ny > 0 && target / ny > 0.65 && target / ny < 1.08) {
      q.squat = target / ny;
      B = shape(b, q, bd);
    }
    const gap = close(A, B, job);
    if (gap) return { p, q, gap, md, bd };
    q.squat = 1;
  }
  return null;
}
