// Local decisions only. A negative key identifies a wolf in the original population.
import { DAY } from "./cycle.js";
import { clamp, dist, event, aquatic } from "./lineage.js";
const { min, max, hypot, cos, sin, abs, atan2 } = Math;
const key = (a) => (a.uid ? -a.uid : a.id);
const cell = (w, a) => w.id(a.x, a.y);
const bearing = (a, b) => atan2(b.y - a.y, b.x - a.x);
const wolf = (a) => !!a.uid && a.k === 3;
function cover(w, a, i) {
  const k = a.k;
  if ((k === 9 || k === 10) && w.water[i] > 0.18) return 0.94;
  if (k === 8 && w.rock[i]) return 0.84;
  if (k === 3 && w.tree[i]) return 0.95;
  return min(
    0.87,
    (w.tree[i] ? 0.48 : 0) +
      min(0.68, w.grass[i] * (k === 6 || k >= 11 ? 0.78 : 0.4)),
  );
}
function edible(a, b) {
  if (b.k < 3 || a === b || b.energy <= 0) return 0;
  if (wolf(a))
    return [0, 0, 0, 0.13, 0.09, 0.48, 0.09, 1.18, 1.14, 0.29, 0.52, 0.21, 0.3][
      b.k
    ];
  if (a.k === 7)
    return b.egg
      ? 0.87
      : b.progress < 0.48 && [6, 9, 10, 11, 12].includes(b.k)
        ? 0.34
        : 0;
  return [0, 0, 0, 0.78, 0.38, 0, 1.16, 0, 0, 0.96, 0.56, 0.8, 0.96][b.k];
}
function visible(w, a, b, d) {
  const steps = Math.ceil(d);
  const start = w.h[cell(w, a)],
    rise = w.h[cell(w, b)] - start;
  for (let n = 1; n < steps; n++) {
    const f = n / steps,
      i = w.id(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
    if (w.h[i] > start + rise * f + 1.2 || w.smoke[i] > 0.67) return false;
  }
  return true;
}
function quarry(w, a, animals, drive) {
  let best = 0.11,
    choice;
  const radius = wolf(a) ? 21 : a.k === 7 ? 5 : 15;
  for (const b of animals) {
    if (!edible(a, b) || abs(a.x - b.x) > radius || abs(a.y - b.y) > radius)
      continue;
    const d = dist(a, b),
      i = cell(w, b);
    if (d > radius || w.fire[i] || w.lava[i]) continue;
    const hiding = cover(w, b, i),
      known = a.pursuing === b.id;
    const reach = radius * (1 - 0.51 * hiding) * (known ? 1.24 : 1);
    if (d > reach || !visible(w, a, b, d)) continue;
    const risk = b.k === 7 || b.k === 8 || b.k === 10 ? b.progress * 0.43 : 0;
    const value =
      edible(a, b) *
      (0.94 +
        0.58 * (1 - b.progress) +
        0.34 * (1 - b.energy) +
        0.32 * w.snow[i]) *
      (1 - 0.48 * hiding);
    const score =
      (value * (drive + 0.5)) / (1 + 0.105 * d) + 0.32 * known - risk * 0.39;
    if (score > best) {
      choice = b;
      best = score;
    }
  }
  return choice;
}
// Enter the existing wolf movement score only if its original prey list is empty.
export function alternative(w, a) {
  if (
    !w.community ||
    a.hunger < 0.36 ||
    a.breath > 0.92 ||
    a.age < 138 ||
    a.energy < 0.21
  )
    return;
  return quarry(w, a, w.community.animals, min(1, a.hunger));
}
export function pursuitScore(h, b, x, y) {
  const lead = min(2.4, dist(h, b) * 0.29) * (b.speed || 0);
  return (
    4.2 *
    (dist(h, b) -
      hypot(x - b.x - lead * cos(b.dir), y - b.y - lead * sin(b.dir)))
  );
}
function edge(w, a) {
  const i = cell(w, a);
  let risk = 0,
    spot;
  for (const j of w.around(i)) {
    const dh = w.h[i] - w.h[j];
    const severity =
      w.fire[j] || w.lava[j]
        ? 1
        : !aquatic(a.k) && w.water[j] > 0.23
          ? 0.82
          : dh > (a.k === 8 ? 2.2 : 1.31)
            ? 0.74
            : 0;
    if (!severity) continue;
    const b = { x: w.X(j), y: w.Y(j), place: j };
    const score =
      (severity * (0.68 + 0.32 * cos(a.dir - bearing(a, b)))) /
      max(0.5, dist(a, b));
    if (score > risk) {
      risk = score;
      spot = b;
    }
  }
  return risk > 0.45 ? spot : null;
}
function threat(w, a, h) {
  if (h === a) return false;
  if (wolf(h)) return true;
  if (h.k === 5) return a.k !== 5 && a.k !== 7 && a.k !== 8;
  return h.k === 7 && ((a.k === 5 && h.guardian) || a.k === 6 || a.k >= 9);
}
function riskAt(w, a, h) {
  if (!threat(w, a, h)) return Infinity;
  const d = dist(a, h);
  const sense =
    (a.independent ? 8.5 : 3.4 + 3 * a.progress) +
    min(3, (a.familiarity || 0) * 3);
  return d < sense && visible(w, a, h, d) ? d : Infinity;
}
export function field(w, live, byId, requests, rand) {
  const local = live.filter((a) => a.k >= 3),
    hunters = w.life.filter(wolf),
    plans = new Map();
  const attacks = new Map(),
    messages = new Map();
  for (const a of local) {
    a.guardian = !!requests.get(a);
    if (a.k === 5 || a.k === 7) {
      if (a.independent && a.progress > 0.68) hunters.push(a);
    }
    delete a.dangerID;
    delete a.warnedBy;
    delete a.protecting;
    delete a.copiedFrom;
    if (a.familiarity) a.familiarity *= 0.999;
  }
  for (const h of hunters) {
    const last = h.pursuing;
    let b;
    if (wolf(h))
      b = h.lockTick === w.t && h.hunger > 0.25 && byId.get(h.lockTarget);
    else {
      h.breath = max(0, (h.breath || 0) - 0.048);
      const appetite = clamp((0.99 - h.energy) * 3.4);
      const tending = requests.get(h)?.child;
      if (
        h.energy > 0.18 &&
        h.breath < 0.87 &&
        appetite > 0.21 &&
        (!tending || tending.energy > 0.54 || h.energy < 0.5) &&
        !(h.digest > w.t)
      )
        b = quarry(w, h, local, appetite);
      if (h.k === 5 && b && hunters.some((o) => wolf(o) && dist(o, h) < 7.5))
        b = null;
    }
    h.pursuing = b?.id || 0;
    if (!b) continue;
    attacks.set(h, b);
    if (last !== b.id) event(w, "seekPrey", b, null, key(h));
  }
  for (const a of local) {
    if (a.egg) continue;
    let enemy,
      near = Infinity;
    for (const h of hunters) {
      if (abs(a.x - h.x) > 12 || abs(a.y - h.y) > 12) continue;
      const d = riskAt(w, a, h);
      if (d < near) {
        near = d;
        enemy = h;
      }
    }
    plans.set(a, { enemy, hunt: attacks.get(a), edge: edge(w, a) });
  }
  for (const b of local) {
    if (!b.mom || b.independent || b.egg || b.energy <= 0) continue;
    const qb = plans.get(b);
    for (const id of b.k === 5 || b.k === 10 ? [b.mom, b.dad] : [b.mom]) {
      const a = byId.get(id);
      if (!a || a.energy < 0.25 || dist(a, b) > 6.8) continue;
      const q = plans.get(a);
      if (!q) continue;
      // Parents may see a predator earlier than a juvenile, including nest raiders.
      let h = q.enemy;
      if (!h)
        h = hunters.find(
          (f) =>
            attacks.get(f) === b &&
            dist(a, f) < 9 &&
            visible(w, a, f, dist(a, f)),
        );
      const spot = h || qb.edge;
      if (
        !spot ||
        (!h && (dist(a, spot) > 3.1 || !visible(w, a, spot, dist(a, spot)))) ||
        (h && dist(b, h) > 10)
      )
        continue;
      const urgency = h ? 1 / (1 + dist(b, h) * 0.13) : 0.37;
      if (
        (messages.get(b)?.urgency || 0) >= urgency ||
        a.energy * (1.42 - 0.53 * (b.skill || 0)) * urgency <
          0.09 + rand() * 0.13
      )
        continue;
      messages.set(b, { a, h, spot, urgency });
    }
  }
  for (const [b, { a, h, spot }] of messages) {
    const q = plans.get(a),
      c = plans.get(b);
    if (q.help || (q.hunt && a.energy < 0.36)) continue;
    const guard =
      h &&
      [5, 7, 8, 10].includes(a.k) &&
      a.energy > 0.45 &&
      dist(a, h) < dist(b, h) + 2;
    q.help = b;
    q.guard = guard;
    q.source = spot;
    if (h) {
      q.enemy = h;
      c.enemy = h;
    } else if (!q.enemy) q.edge = spot;
    attacks.delete(a);
    q.hunt = null;
    a.pursuing = 0;
    a.protecting = b.id;
    b.warnedBy = a.id;
    c.teacher = a;
    const source = h ? key(h) : 0;
    if (!b.alarm || b.alarm.source !== source || w.t - b.alarm.t > 6) {
      event(w, h ? "alarm" : "edgeAlert", b, a, h ? source : spot.place);
      a.energy -= .2/DAY;
    }
    b.alarm = { t: w.t, source, teacher: a.id };
  }
  for (const [a, q] of plans) {
    if (q.enemy) {
      a.dangerID = key(q.enemy);
      if (q.hunt) {
        attacks.delete(a);
        a.pursuing = 0;
        q.hunt = null;
      }
    }
    if (
      !q.enemy &&
      !q.edge &&
      !q.hunt &&
      !q.help &&
      a.k === 5 &&
      a.independent
    ) {
      // Occasional changes in search heading and avoidance of recently searched cells.
      if (a.rove == null || rand() < 0.058)
        a.rove = a.dir + (rand() - 0.5) * 2.7;
      q.rove = true;
    }
  }
  return { plans, attacks, byId, hunters };
}
export function steer(w, a, q, x, y, j, look, t) {
  if (!q) return 0;
  if (q.hunt) return pursuitScore(a, q.hunt, x, y);
  if (q.guard) {
    const d = max(0.1, dist(q.help, q.enemy));
    const u = min(0.65, 1.6 / d);
    return (
      -5 *
      hypot(
        x - q.help.x - u * (q.enemy.x - q.help.x),
        y - q.help.y - u * (q.enemy.y - q.help.y),
      )
    );
  }
  let s = 0;
  const fear = q.enemy || q.edge;
  if (fear) {
    const learned = clamp(a.familiarity || 0);
    s +=
      (q.enemy ? 2.55 : 1.15) * (hypot(x - fear.x, y - fear.y) - dist(a, fear));
    s += (q.enemy ? 0.75 : 0.16) * (1 + learned) * cover(w, a, look);
    if (q.help) s -= 0.43 * hypot(x - q.help.x, y - q.help.y);
    if (a.safeZone === w.zone[look]) s += learned * 0.41;
  }
  if (q.rove)
    s += 0.64 * cos(t - a.rove) - (a.searched?.includes(look) ? 0.63 : 0);
  return s;
}
export function example(w, a, q, t) {
  if (!q?.teacher || !q.teacher.speed || dist(a, q.teacher) > 5 || q.guard)
    return 0;
  const p = q.teacher;
  if (!visible(w, a, p, dist(a, p)) || p.action === "shield") return 0;
  const cause = q.enemy || q.edge;
  if (!cause || cos(p.dir - bearing(a, cause)) > 0.28) return 0;
  return (1.46 - 0.73 * (a.skill || 0)) * cos(t - p.dir);
}
export function acted(w, a, q, plain, angle) {
  if (!q) return;
  const i = cell(w, a);
  if (q.enemy && a.independent && !a.warnedBy && !a.protecting && a.mom) {
    const h = key(q.enemy);
    if (a.runAway?.h !== h)
      a.runAway = { h, t: w.t, d: dist(a, q.enemy), moved: 0 };
    a.runAway.moved += a.speed;
  }
  if (q.hunt) {
    a.action = "pursue";
    a.breath += 0.092;
    a.energy -= .5/DAY;
  } else if (q.help) a.action = q.guard ? "shield" : "lead";
  else if (q.enemy) {
    a.action = "flee";
    a.energy -= .25/DAY;
  } else if (q.edge && a.mom) {
    const d = dist(a, q.edge);
    if (
      d >
        hypot(
          a.x - a.speed * cos(angle) - q.edge.x,
          a.y - a.speed * sin(angle) - q.edge.y,
        ) +
          0.012 &&
      !a.retreat
    )
      a.retreat = {
        i: q.edge.place,
        x: a.x,
        y: a.y,
        t: w.t,
        start: d,
        solo: a.independent && !a.warnedBy,
      };
  }
  if (q.rove) {
    a.searched ??= [];
    if (a.searched.at(-1) !== i) {
      a.searched.push(i);
      if (a.searched.length > 16) a.searched.shift();
    }
  }
  if (
    q.teacher &&
    angle !== plain &&
    example(w, a, q, angle) > example(w, a, q, plain) + 0.001
  ) {
    a.copiedFrom = q.teacher.id;
    const h = q.enemy ? key(q.enemy) : 0;
    if (!a.memoryCue || w.t - a.memoryCue.t > 4 || a.memoryCue.h !== h)
      event(w, h ? "copy" : "copyEdge", a, q.teacher, { h, plain, angle });
    a.memoryCue = { h, t: w.t, parent: q.teacher.id };
  }
}
function learn(w, a, h) {
  const m = a.memoryCue;
  if (!m || m.h !== h || w.t - m.t > 24) return;
  a.familiarity = clamp((a.familiarity || 0) + 0.26);
  a.safeZone = w.zone[cell(w, a)];
  event(w, "retained", a, null, { parent: m.parent, h });
  delete a.memoryCue;
}
export function resolve(w, F, rand) {
  const active = new Set();
  for (const [h, b] of F.attacks) {
    if (
      b.energy <= 0 ||
      h.energy <= 0 ||
      w.fire[cell(w, h)] ||
      (h.action !== "pursue" && !wolf(h))
    )
      continue;
    const d = dist(h, b),
      id = key(h),
      j = cell(w, b),
      i = cell(w, h);
    const prior = h.run;
    if (!prior || prior.id !== b.id || prior.t !== w.t - 1)
      h.run = { id: b.id, n: 0 };
    const run = h.run;
    run.t = w.t;
    run.n++;
    const closing = (h.x - b.x) * cos(h.dir) + (h.y - b.y) * sin(h.dir) < 0;
    if (!closing && d > 1.25) continue;
    if (run.n === 1 || run.n === 2)
      event(w, "pursuit", b, null, { hunter: id, d });
    if (d < 9) {
      if (!b.encounter || b.encounter.h !== id) {
        b.encounter = {
          h: id,
          begin: w.t,
          solo: b.independent,
          closest: d,
          moved: 0,
          t: w.t,
          steps: 0,
        };
        event(w, "chased", b, null, { h: id, d, solo: b.independent });
      }
      const e = b.encounter;
      if (e.h === id) {
        active.add(b);
        e.closest = min(e.closest, d);
        e.t = w.t;
        e.steps++;
        if (b.action === "flee") e.moved += b.speed;
        if (b.warnedBy || b.protecting) e.solo = false;
      }
    }
    const guard = F.byId.get(b.warnedBy);
    const block =
      guard?.action === "shield" &&
      dist(guard, h) < 1.65 &&
      dist(guard, b) < 2.6;
    if (block && guard.energy > 0.34) {
      guard.energy -= .9/DAY;
      h.breath = 0.99;
      event(w, "repel", b, guard, id);
      continue;
    }
    if (
      d > (wolf(h) ? 0.98 : h.k === 7 ? 0.65 : 0.59) ||
      abs(w.h[i] - w.h[j]) > 1 ||
      w.water[j] > 0.35 ||
      w.lava[j]
    )
      continue;
    const size = b.progress * (b.k === 7 || b.k === 8 ? 0.43 : 0.08);
    const chance = clamp(
      0.59 -
        size -
        0.36 * cover(w, b, j) -
        0.21 * (b.familiarity || 0) -
        (b.action === "curl" ? 0.47 : 0) -
        0.23 * (h.breath || 0) +
        0.17 * (1 - b.energy),
    );
    if (rand() < chance) {
      b.energy = 0;
      h.energy = min(1.09, h.energy + 0.29);
      if (wolf(h)) {
        h.hunger = 0;
        h.rest = 12;
        h.action = "eat";
      } else h.digest = w.t + DAY/2;
      if(!b.deposited){w.mat.deposit(j,'remains',.045,'death');b.deposited=true} w.wake?.(j,'remains');
      event(w, "caught", b, null, {
        h: id,
        d,
        run: run.n,
        escape: b.escape,
        solo: b.independent,
        x: b.x,
        y: b.y,
      });
    } else {
      h.breath = 1.07;
      event(w, "miss", b, null, { h: id, d });
    }
  }
  for (const [b, q] of F.plans) {
    if (b.energy <= 0) continue;
    const e = b.encounter;
    if (e && (b.warnedBy || b.protecting)) e.solo = false;
    if (e && !active.has(b) && w.t - e.t >= 4) {
      const h =
        e.h < 0 ? F.hunters.find((o) => key(o) === e.h) : F.byId.get(e.h);
      if (
        e.steps >= 2 &&
        e.moved > 0.45 &&
        h &&
        dist(b, h) > e.closest + 1.1 &&
        dist(b, h) > 3.2 &&
        !q.enemy
      ) {
        event(w, e.solo ? "soloEscape" : "escapeRun", b, null, {
          ...e,
          d: dist(b, h),
        });
        learn(w, b, e.h);
        delete b.encounter;
      } else if (w.t - e.t > 22) delete b.encounter;
    }
    const v = b.runAway;
    if (v && !q.enemy) {
      const hunter = F.hunters.find((o) => key(o) === v.h);
      if (hunter && v.moved > 0.7 && dist(b, hunter) > v.d + 0.55)
        event(w, "avoidAnimal", b, null, { ...v, end: dist(b, hunter) });
      delete b.runAway;
    }
    const r = b.retreat;
    if (r && w.t - r.t >= 3) {
      const now = hypot(b.x - w.X(r.i), b.y - w.Y(r.i));
      if (
        now > r.start + 0.4 &&
        dist(b, r) > 0.45 &&
        w.fire[cell(w, b)] === 0
      ) {
        event(w, r.solo ? "soloEdge" : "retreat", b, null, r);
        learn(w, b, 0);
        delete b.retreat;
      } else if (w.t - r.t > 12) delete b.retreat;
    }
  }
}
