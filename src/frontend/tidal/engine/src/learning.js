import { adult, ramp, stageOf } from "./stage.js";
const { min, max, hypot, abs } = Math;
export function needs(a) {
  if (a.independent || !a.mother || a.k > 4) return 0;
  const body = ramp(a.age / adult[a.k], 0, 1.05);
  const practice = min(
    1,
    (a.travel || 0) / [30, 36, 1, 46, 18][a.k] + (a.escapes || 0) * 0.1,
  );
  const proof = min(1, (a.harvest || 0) * 0.8 + (a.waterSkill || 0) * 0.2);
  const ready =
    0.45 * body + 0.28 * practice + 0.1 * (a.study || 0) + 0.34 * proof;
  return max(a.canLeave?0:.25,1 - ramp(ready, 0.07, 0.94));
}
function note(w, type, a, b, kind) {
  w.log.push([w.t, type, a.k, a.uid, b?.uid, a.x, a.y, kind]);
  if (w.log.length > 128) w.log.shift();
}
// Success belongs to the animal that obtained the resource. Pack shares and
// provisioning never count as a successful hunt.
export function success(w, a, kind) {
  if (!a.mother) return;
  if (kind === "drink") a.waterSkill = 1;
  else a.harvest = (a.harvest || 0) + 1;
  note(w, "self", a, null, kind);
}
export function practice(w, a, frightened) {
  if (!a.mother) return;
  if (frightened) {
    if (!a.alarmed) a.alarmed = a.energy;
  } else if (a.alarmed) {
    if (a.energy >= a.alarmed - 0.07) {
      a.escapes = min(6, (a.escapes || 0) + 1);
      note(w, "safe", a);
    }
    a.alarmed = 0;
  }
}
// Local demonstrations. A juvenile can see the direction of an actual
// pursuit or escape, or learn the location of a resource used by its carer.
export function observe(w) {
  const adults = w.life.filter(
    (p) => p.age >= adult[p.k] && p.k < 5 && !p.dead,
  );
  for (const c of w.life) {
    const need = needs(c);
    if (
      !need ||
      !c.age ||
      c.dead ||
      stageOf(c) === "nest" ||
      c.action === "receive"
    )
      continue;
    let best,
      weight = 0;
    for (const p of adults) {
      if (c === p || p.k !== c.k) continue;
      const family = p.uid === c.mother || p.uid === c.father;
      if (!family && (c.k !== 3 || (c.pack && p.pack !== c.pack))) continue;
      const kind = p.action;
      if (
        !["graze", "drink", "track", "dive", "eat", "flee", "perch"].includes(
          kind,
        )
      )
        continue;
      if (kind === "perch" && p.hunger !== 0) continue;
      const d = hypot(p.x - c.x, p.y - c.y);
      if (
        d > 5 ||
        (!family && d > 3) ||
        abs(w.h[w.id(p.x, p.y)] + p.z - w.h[w.id(c.x, c.y)] - c.z) > 3
      )
        continue;
      const score =
        (p.show?.t === w.t && p.show.to === c.uid ? 2.5 : family ? 1 : 0.75) /
        (1 + d);
      if (score > weight) {
        best = p;
        weight = score;
      }
    }
    if (!best) continue;
    const p = best,
      kind = p.action;
    const direct =
      p.show?.to === c.uid && p.show.t === w.t && p.show.kind === kind;
    if (
      !direct &&
      c.lesson &&
      w.t - c.lesson.t < 12 &&
      (c.lesson.kind === kind || c.lesson.direct)
    )
      continue;
    if (direct) note(w, "demo", p, c, kind);
    c.lesson = {
      direct,
      t: w.t,
      kind,
      x: p.x,
      y: p.y,
      dir: p.dir,
      teacher: p.uid,
    };
    c.study = min(1, (c.study || 0) + weight * 0.55);
    note(w, "observe", c, p, kind);
  }
}
export function cue(w, a, x, y, t) {
  const l = a.lesson;
  if (!l) return 0;
  const strength =
    (l.direct ? 1.48 : 1) *
    (1 - ramp(w.t - l.t, 0, 16)) *
    (0.45 + (a.study || 0));
  if (!strength) return 0;
  if (["track", "dive", "flee"].includes(l.kind))
    return strength * Math.cos(t - l.dir);
  return strength * (hypot(a.x - l.x, a.y - l.y) - hypot(x - l.x, y - l.y));
}
// Costly local demonstration only if a feasible action and a nearby learner coincide.
// It can be missed, interrupted or ignored. No future action is queued.
export function demonstrate(w, p, c, prey) {
  if (
    c.action === "receive" ||
    c.action === "flee" ||
    !c.age ||
    p.energy < 0.5 ||
    p.hunger > 0.85 ||
    (p.show && w.t - p.show.t < 9)
  )
    return;
  const kind = p.k === 3 && prey.length ? "track" : p.action;
  if (
    !["track", "graze", "drink", "dive", "perch"].includes(kind) ||
    (kind === "perch" && p.hunger !== 0)
  )
    return;
  if ((c.study || 0) > 0.9 && c.harvest) return;
  p.show = { t: w.t, kind, to: c.uid };
  p.energy -= 0.004;
  if (["graze", "drink", "perch"].includes(kind)) p.rest += 2;
}
export function echo(w, a, kind) {
  const l = a.lesson;
  return (
    l &&
    l.kind === kind &&
    l.t < w.t &&
    w.t - l.t <= 16 &&
    l.direct &&
    !l.copied
  );
}
export function copyAction(w, a) {
  if (!echo(w, a, a.action) || !needs(a)) return;
  const l = a.lesson;
  const directional = ["track", "dive"].includes(l.kind);
  if (
    directional
      ? Math.cos(l.dir - a.dir) < 0.38
      : hypot(a.x - l.x, a.y - l.y) > 2.5
  )
    return;
  if (a.action === "perch" && a.hunger !== 0) return;
  l.copied = w.t;
  a.copied = (a.copied || 0) + 1;
  a.skill = min(1, (a.skill || 0) + 0.06);
  note(w, "imitate", a, { uid: l.teacher }, a.action);
}
