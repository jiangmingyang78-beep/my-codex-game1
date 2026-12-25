import * as C from './cycle.js'
import { spawn, event, dist, clamp } from "./lineage.js";
const { min, max, abs, cos, sin } = Math;
function fly(a, b, job) {
  a.dir = Math.atan2(b.y - a.y, b.x - a.x);
  a.speed = min(0.39 * a.size, dist(a, b));
  a.mode = "move";
  a.action = job;
  a.x = max(0,a.x + cos(a.dir) * a.speed);
  a.y = max(0,a.y + sin(a.dir) * a.speed);
  a.travel += a.speed;
}
function flower(w, a, rand) {
  let best = -Infinity,
    target;
  for (let x = -5; x <= 5; x++)
    for (let y = -5; y <= 5; y++) {
      const i = w.id(a.x + x, a.y + y);
      if (w.bloom[i] < 0.047 || w.fire[i]) continue;
      const score =
        w.bloom[i] * (1 - 0.5 * w.dust[i]) -
        0.046 * Math.hypot(x, y) +
        rand() * 0.065;
      if (score > best) {
        best = score;
        target = { x: w.X(i), y: w.Y(i) };
      }
    }
  return target;
}
export function colony(w, bees, rand) {
  const g = w.community;
  let total = bees.length;
  for (const n of g.nests) {
    const i = w.id(n.x, n.y);
    n.heat += 0.032 * (w.temp[i] - n.heat) + w.fire[i] * 4;
    n.brood = bees.filter((b) => b.nest === n.id && b.progress < 0.8);
    n.workers = bees.filter(
      (b) => b.nest === n.id && b.progress >= 0.8 && b.caste === "worker",
    ).length;
  }
  for (const a of bees) {
    const i = w.id(a.x, a.y),
      p = a.progress,
      n = g.nests.find((b) => b.id === a.nest);
    a.energy -= C.cost(a) + 0.28 * w.fire[i];
    if (p < 0.8) {
      if(!n){a.energy-=1/C.DAY;continue}
      const warm = clamp(1 - abs(n.heat - 30) / 25);
      if (a.egg) {
        C.incubate(w,a,warm);
        a.action = "egg";
        if (!a.egg) event(w, "hatch", a);
      } else {
        a.action = p < 0.46 ? "larva" : "pupa";
        if (p < 0.46) a.energy -= .22/C.DAY;
        C.develop(w,a,warm * clamp(a.energy * 2));
        if (p < 0.46 && a.progress >= 0.46) event(w, "pupa", a);
        if (a.progress >= 0.8) {
          event(w, "emerge", a, null, a.caste);
          if (a.caste !== "worker") {
            a.origin = a.nest;
            a.nest = 0;
          }
        }
      }
      continue;
    }
    C.develop(w,a);
    if (a.sex || !n) {
      const male =
        !a.sex &&
        bees.find(
          (b) =>
            b.sex && C.age(w,b)>=C.mature(b) &&
            b.progress >= 0.89 &&
            b.energy > 0.4 &&
            (!b.mom || a.mom !== b.mom) &&
            dist(a, b) < 5 &&
            b.ready <= w.t,
        );
      if (male && C.age(w,a)>=C.mature(a) && !a.mate && a.progress >= 0.93 && rand() < 0.19) {
        a.mate = male.id;
        male.ready = w.t + 40;
        event(w, "mate", a, male);
      }
      if (
        a.mate && C.season(w.t)==="春" &&
        w.water[i] < 0.12 &&
        w.bloom[i] > 0.09 &&
        a.energy > 0.6 &&
        !g.nests.some((b) => dist(b, a) < 2.4)
      ) {
        a.nest = a.id;
        g.nests.push({
          id: a.id,
          x: a.x,
          y: a.y,
          heat: w.temp[i],
          food: 0.35,
          brood: [],
          workers: 0,
        });
        a.energy -= 0.13;
        event(w, "found", a);
        continue;
      }
      if (w.bloom[i] > 0.06 && a.energy < 0.9) {
        a.mode = a.action = "forage";
        w.stock.ask(i,'bloom',w.bloom[i]*.07,'nectar:'+a.id,r=>{
          a.energy+=.07*r;a.own++;w.mat.pollen(i,1)
        })
        if (!a.independent && a.travel > 0.7) {
          a.independent = true;
          event(w, "independent", a);
        }
      } else {
        const b = flower(w, a, rand);
        if (b && dist(a, b) > 0.4 && a.energy < 0.7) fly(a, b, "seek");
        else
          fly(
            a,
            {
              x: max(0, min(w.N - 1, a.x + rand() - 0.5)),
              y: max(0, min(w.map.height - 1, a.y + rand() - 0.5)),
            },
            "roam",
          );
      }
      continue;
    }
    const home = dist(a, n) < 0.38;
    if (a.load) {
      if (!home) {
        fly(a, n, "return");
        continue;
      }
      n.food += a.load;
      a.load = 0;
      a.trips = (a.trips || 0) + 1;
      event(w, "return", a, null, n.id);
      if (!a.independent) {
        a.independent = true;
        event(w, "independent", a);
      }
    }
    if (home && a.energy < 0.47 && n.food > 0.09) {
      a.energy += 0.16;
      n.food -= 0.09;
    }
    const hungry = n.brood
      .filter((b) => !b.egg && b.progress < 0.46)
      .sort((a, b) => a.energy - b.energy)[0];
    const need =
      hungry && n.food > 0.048 ? max(0, 0.74 - hungry.energy) * 6 : 0;
    const heat = (30 - n.heat) * 0.114;
    const gather =
      (0.85 + 0.08 * n.brood.length - n.food) * 1.45 +
      0.26 * a.size +
      0.04 * min(5, a.trips || 0) -
      0.25 * w.rain[i] +
      rand() * 0.18;
    const lay =
      a.caste === "queen" && "春夏".includes(C.season(w.t)) &&
      a.ready <= w.t &&
      a.energy > 0.45 &&
      n.food > 0.12 &&
      total < 65 &&
      n.brood.length < 5 &&
      rand() < 0.33;
    if (
      !a.goal &&
      (lay || (max(need, abs(heat), 0.14) > gather && n.food > 0.05))
    ) {
      if (!home) {
        fly(a, n, "return");
        continue;
      }
      if (lay) {
        const t = rand() * 6.28,
          b = spawn(
            w,
            2,
            n.x + 0.21 * cos(t),
            n.y + 0.21 * sin(t),
            rand,
            a,
            a.mate,
          );
        const reproductive=C.season(w.t)==="夏"&&n.workers>=2;
        b.sex = +(reproductive && rand() < 0.34);
        if (b.sex) {
          b.dad = 0;
          g.history.at(-1)[4] = 0;
        }
        b.caste = b.sex
          ? "drone"
          : reproductive && n.food > 0.93 && rand() < 0.25
            ? "queen"
            : "worker";
        b.lifespan=b.caste==="queen"?C.STANDARD:b.sex?18:21;
        b.nest = n.id;
        g.animals.push(b);
        total++;
        n.food -= 0.092;
        a.energy -= 0.045;
        a.action = "lay";
        a.ready = w.t + C.DAY;
      } else if (need > abs(heat)) {
        n.food -= 0.048;
        hungry.energy += 0.135;
        hungry.care++;
        hungry.carer = a.id;
        a.mode = "forage";
        a.action = "feed";
        a.dir = Math.atan2(hungry.y - a.y, hungry.x - a.x);
        event(w, "feed", hungry, a);
      } else if (abs(heat) > 0.06) {
        a.action = heat > 0 ? "incubate" : "fan";
        a.mode = heat > 0 ? "rest" : "move";
        a.energy -= .15/C.DAY;
        n.heat += heat > 0 ? 1.28 : -1.18;
      } else a.action = "guard";
      continue;
    }
    a.goal ??= flower(w, a, rand);
    if (!a.goal) {
      if (!home) fly(a, n, "return");
      continue;
    }
    if (dist(a, a.goal) > 0.15) {
      fly(a, a.goal, "seek");
      continue;
    }
    a.goal = null;
    if (w.bloom[i] > 0.035) {
      a.mode = a.action = "forage";
      const load=min(.35,w.bloom[i]*1.7)
      w.stock.ask(i,'bloom',load*.11,'gather:'+a.id,r=>{
        a.load=load*r;w.mat.pollen(i,1);a.energy=min(1,a.energy+.12*r)
        a.own++;event(w,'pollen',a)
      })
    }
  }
  for (const n of g.nests) delete n.brood;
  g.nests = g.nests.filter((n) => bees.some((b) => b.nest === n.id));
}
