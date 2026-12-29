import {reuse} from './range.js'
import {demand} from '../biomass.js'
import {partner} from './breeding.js'
import {slots} from '../balance.js'
import {remember,steerFlood} from '../escape.js'
import * as C from './cycle.js'
import { field, steer, example, acted, resolve } from "./pursuit.js";
import { attend, need, experience, hazardScore } from "./kin.js";
// The secondary community keeps its own IDs, random stream and existing save slot.
import { colony } from "./nest.js";
export const species = [
  "hare",
  "frog",
  "bee",
  "squirrel",
  "hedgehog",
  "fox",
  "mouse",
  "boar",
  "ibex",
  "mallard",
  "goose",
  "quail",
  "pheasant",
];
export const labels = [
  "野兔",
  "蛙",
  "熊蜂",
  "红松鼠",
  "刺猬",
  "赤狐",
  "田鼠",
  "野猪",
  "北山羊",
  "绿头鸭",
  "灰雁",
  "鹌鹑",
  "雉鸡",
];
export const scale = [
  0.85, 0.88, 0.65, 0.64, 0.62, 0.91, 0.41, 1.03, 1.05, 0.86, 1.14, 0.55, 0.84,
];
const maxPop = [38, 49, 65, 18, 18, 15, 24, 19, 18, 20, 20, 20, 20];
export const habitats = [
  [0, 5],
  [7, 1],
  [5, 0],
  [6, 0],
  [0, 6],
  [0, 5],
  [0, 5],
  [6, 0, 1],
  [3, 0],
  [1, 7],
  [1, 7],
  [5, 0],
  [0, 5],
];
const dx=Array.from({length:8},(_,n)=>Math.cos(n*Math.PI/4))
const dy=Array.from({length:8},(_,n)=>Math.sin(n*Math.PI/4))
const { min, max, round, hypot } = Math;
export const clamp = (x) => min(1, max(0, x));
export const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
export const aquatic = (k) => k === 1 || k === 9 || k === 10;
export function event(w, type, a, b, detail) {
  const g = w.community;
  g.history.push([w.t, type, a.id, b?.id || 0, detail, a.k, a.x, a.y]);
  if (g.history.length > 750) g.history.splice(0, 100);
}
export function spawn(w, k, x, y, rand, mother = null, father = 0) {
  const g = w.community;
  const sex = +(rand() < 0.5);
  const a = {
    id: ++g.next,
    k,
    x,
    y,
    sex,
    dir: rand() * 6.28,
    speed: 0,
    mode: "rest",
    action: "rest",
    energy: mother ? 0.5 + 0.14 * rand() : 0.72 + 0.27 * rand(),
    size: 0.9 + 0.2 * rand(),
    mom: mother?.id || 0,
    dad: father,
    born: w.t,
    age: 0,
    progress: mother ? 0 : 1,
    own: 0,
    care: 0,
    travel: 0,
    escape: 0,
    independent: !mother,
    ready: 0,
    egg: mother && (k === 1 || k === 2 || k >= 9) ? 1 : 0,
  };
  if (k === 2) a.caste = sex ? "drone" : "queen";
  C.init(w,a,!mother);
  if (mother) event(w, a.egg ? "lay" : "birth", a, mother, father);
  return a;
}
export function initialize(w, sites, rand) {
  const g = w.community;
  g.nests = [];
  g.history = [];
  g.v = 3;
  // Keep founders on habitat patches; neither sex nor pairing is guaranteed.
  for (let k = 0; k < species.length; k++) {
    const candidates = k < 3 ? sites[k] : [];
    if (k >= 3)
      for (let i = 0; i < w.L; i++)
        if (
          habitats[k].includes(w.zone[i]) &&
          !w.lava[i] &&
          (!w.rock[i] || k === 8) &&
          (k !== 8 || w.around(i).some((j) => w.grass[j] > 0.22)) &&
          (aquatic(k) || w.water[i] < 0.13)
        )
          candidates.push(i);
    const groups = min(
      [6, 6, 5, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3][k],
      Math.ceil(candidates.length / 110),
    );
    const pool = new Set(candidates);
    for (let n = 0; n < groups; n++) {
      const site = candidates[Math.floor(rand() * candidates.length)];
      let around = [];
      for (let x = -3; x <= 3; x++)
        for (let y = -3; y <= 3; y++) {
          const j = w.id(w.X(site) + x, w.Y(site) + y);
          if (pool.has(j) && Math.abs(w.h[site] - w.h[j]) < 1.5) around.push(j);
        }
      for (let b = 0; b < (k === 2 ? 5 : 4); b++) {
        const i = around.length
          ? around.splice(Math.floor(rand() * around.length), 1)[0]
          : site;
        const a = spawn(
          w,
          k,
          w.X(i) + 0.25 * (rand() - 0.5),
          w.Y(i) + 0.25 * (rand() - 0.5),
          rand,
        );
        a.x = max(0, min(w.N - 1, a.x));
        a.y = max(0, min(w.map.height - 1, a.y));
        g.animals.push(a);
      }
    }
  }
}
export function stage(a) {
  if (a.egg > 0) return a.k === 1 ? "蛙卵" : a.k === 2 ? "蜂卵" : "孵化中";
  const p = a.progress || 0;
  if (a.k === 1)
    return p < 0.37
      ? "蝌蚪"
      : p < 0.56
        ? "后肢蝌蚪"
        : p < 0.72
          ? "四肢蝌蚪"
          : p < 0.84
            ? "退尾幼蛙"
            : p < 1
              ? "幼蛙"
              : "成蛙";
  if (a.k === 2)
    return p < 0.46
      ? "幼虫"
      : p < 0.8
        ? "蛹"
        : a.caste === "queen"
          ? "蜂后"
          : a.caste === "worker"
            ? "工蜂"
            : "雄蜂";
  return p >= 1 ? "成体" : a.k >= 9 ? "雏鸟" : p < 0.33 ? "幼崽" : "亚成体";
}
function breed(w, a, i, adults, count, rand) {
  const k = a.k,
    g = w.community;
  if (
    a.sex ||
    a.progress < 1 ||
    !a.independent ||
    w.t < a.ready ||
    count[k] >= maxPop[k] || (w.balance && count[k]>=w.balance.ceilings[k+7]) ||
    w.fire[i] ||
    a.energy < 0.48 ||
    a.action === "flee"
  )
    return;
  if (a.pregnant) {
    if(w.t<a.gestationEnd)return;
    const water = k === 1;
    const sites = [i, ...w.around(i)].filter(
      (j) =>
        !w.fire[j] &&
        Math.abs(w.h[j] - w.h[i]) < 1.4 &&
        (water
          ? w.water[j] > 0.16 && !w.map.sea[j]
          : w.water[j] < 0.13 && !w.lava[j]),
    );
    if (!sites.length) {
      // Retry until the habitat grace period expires.
      return;
    }
    sites.sort((u, v) =>
      water
        ? w.algae[v] - w.algae[u]
        : w.grass[v] + w.fuel[v] - w.grass[u] - w.fuel[u],
    );
    const j =
        (k >= 3
          ? sites.find((o) => o !== i && w.map.H[o] === w.map.H[i])
          : undefined) ?? sites[0],
      number=C.litter(a,w.balance?Math.min(maxPop[k]-count[k],slots(w,k+7,count[k])):maxPop[k]-count[k],rand);
    for(let n=0;n<number;n++){
      const cell=n?sites[n%sites.length]:j;
      const b=spawn(w,k,w.X(cell),w.Y(cell),rand,a,a.mate);
      if(k>=3)b.energy=.38+.24*rand();
      g.animals.push(b);
      count[k]++;
    }
    a.energy -= 0.16;
    C.finish(w,a,true);
    return;
  }
  if (!C.canMate(w,a)||a.energy < 0.67 || rand() > 0.09 || w.temp[i] < -2 || w.temp[i] > 35)
    return;
  if (
    k === 1 &&
    ![i, ...w.around(i)].some((j) => w.water[j] > 0.16 && !w.map.sea[j])
  )
    return;
  const mate = w.balance ? partner(w,adults,a,(w,b)=>b.sex&&C.canMate(w,b)) : adults.find(
    (b) =>
      b.sex &&
      b.independent && C.canMate(w,b) && !C.related(a,b) &&
      b.energy > 0.56 &&
      w.t >= b.ready &&
      dist(a, b) < 5 &&
      b.mom !== a.id &&
      a.dad !== b.id &&
      (!a.mom || a.mom !== b.mom) &&
      (!a.dad || a.dad !== b.dad),
  );
  if (!mate) return;
  a.pregnant = C.conceive(w,a,mate);
  a.energy -= 0.05;
  mate.energy -= 0.038;
  event(w, "mate", a, mate);
}
export function groupTick(w, rand, party) {
  const g = w.community;
  if (!g.v) {
    // Legacy save migration adds only missing fields, never rewrites positions or IDs.
    g.history = [];
    g.nests = [];
    g.v = 3;
    for (const a of g.animals) {
      const b = spawn(w, a.k, a.x, a.y, rand);
      Object.assign(a, { ...b, ...a });
    }
  }
  let live = g.animals.slice(),
    byId = new Map(live.map((a) => [a.id, a])),
    count = species.map(() => 0),
    adults = species.map(() => []);
  for (const a of live) {
    a.age=C.age(w,a);
    if(a.gestationEnd&&w.t>a.gestationEnd+C.DAY)C.finish(w,a,false);
    if(C.ageState(w,a)){a.energy=0;a.expired=true;event(w,"old",a)}

    if(a.expired)continue;
    if (a.k >= 3) {
      if (a.matched !== w.t - 1) a.blend = 0;
      delete a.pose;
      delete a.partner;
      a.unsafe = false;
    }
    a.action = "rest";
    a.speed = 0;
    a.mode = "rest";
    count[a.k]++;
    if (a.progress >= 1) adults[a.k].push(a);
  }
  live=live.filter(a=>{
    if(a.sleeping){a.energy-=C.cost(a)+w.fire[w.id(a.x,a.y)]*.23;return false}
    return !a.expired
  });
  colony(
    w,
    live.filter((a) => a.k === 2),
    rand,
  );
  const requests = new Map();
  for (const a of live) {
    if (!a.mom || a.independent || a.k === 1 || a.k === 2) continue;
    const family = [byId.get(a.mom)];
    if ([5, 10].includes(a.k)) family.push(byId.get(a.dad));
    for (const p of family) {
      if (!p || p.energy < 0.31 || dist(p, a) > 16) continue;
      const weight =
        ((1 - a.progress * 0.64) * (1.5 - a.energy + (a.egg ? 0.36 : 0))) /
        (1 + 0.09 * dist(p, a));
      if (!requests.has(p) || requests.get(p).weight < weight)
        requests.set(p, { child: a, weight });
    }
  }
  const pairs = [],
    waiting = new Set();
  for (const [a, { child: b }] of requests)
    if (a.k >= 3 && need(w, a, b) && dist(a, b) < 2.65) {
      pairs.push([a, b]);
      waiting.add(b);
    }
  const F = field(w, live, byId, requests, rand);
  // Keep references in the original order. Positions may change during
  // this pass, so read distances at the original decision point.
  const hazards=[[],[],[]]
  for(const o of w.life){
    if(o.k===3)hazards[0].push(o)
    if(o.k===1)hazards[1].push(o)
    if(o.k===2)hazards[2].push(o)
  }
  const targets = new Map();
  for (const a of live) {
    const k = a.k;
    if (k === 2) continue;
    const i = w.id(a.x, a.y),
      mom = byId.get(a.mom),
      child = requests.get(a)?.child;
    const temp = w.temp[i],
      wet = w.water[i],
      p = a.progress;
    const parent = mom && !a.independent && k !== 1 ? mom : null;
    const q = F.plans.get(a),
      busy = !!(q?.hunt || q?.help || q?.teacher),
      risk =
        k >= 3
          ? q?.enemy
            ? [q.enemy]
            : []
          : hazards[k===1?1:0].filter(o=>Math.abs(o.x-a.x)<4&&Math.abs(o.y-a.y)<4&&dist(o,a)<4);
    if (k >= 3 && a.mom && !a.independent && k !== 8 && k !== 7) {
      for (const bird of hazards[2])
        if (bird.z < 4 && dist(a, bird) < 4.5) risk.push(bird);
    }
    if (k < 3) for (const f of adults[5]) if (dist(a, f) < 3.3) risk.push(f);
    const danger = risk.length > 0 || w.fire[i];
    a.energy -= C.cost(a)*1000 * (
      (k === 0 && p < 0.42 ? 0.0026 : 0) +
      0.0007 +
      0.001 * (1 - p)) +
      0.23 * w.fire[i];
    if (k >= 3) {
      a.unsafe = !!danger || busy;
      if (a.mom) experience(w, a, i, risk, mom, rand);
      if (a.energy <= 0) continue;
    }
    if (a.egg) {
      const warm = k >= 9 ? +(a.heated === w.t - 1) : familyNear(a, byId),
        water = k === 1;
      if ((water && wet < 0.08) || (!water && wet > 0.2)) a.energy -= 0.053;
      const speed = water
        ? clamp((temp - 2) / 19) * clamp(wet * 7)
        : (0.13 + warm * 0.83) * clamp((temp + 15) / 24);
      if (warm && !water && k < 3) {
        a.care++;
        if (!a.incubated) {
          a.incubated = true;
          event(w, "incubate", a, mom);
        }
      }
      C.incubate(w,a,speed);
      a.action = "egg";
      if (!a.egg) {
        a.hatched = w.t;
        event(w, "hatch", a, mom);
      }
      continue;
    }
    if (p < 1) {
      const drying = k === 1 && p < 0.8 && wet + 0.002 < (a.lastWater ?? wet);
      if (drying) a.stress = min(1, (a.stress || 0) + 0.055);
      if (k === 1) {
        a.lastWater = wet;
        if (wet < 0.1 && p < 0.7) a.energy -= 0.048;
      }
      const climate =
        k === 1
          ? (0.14 + 0.86 * clamp((temp - 1) / 16)) * (drying ? 1.27 : 1)
          : 1;
      C.develop(w,a,climate*(.78+.26*a.size));
    }
    if (
      k < 3 &&
      !a.independent &&
      a.canLeave && a.own >= 2 &&
      a.travel > 1.4 &&
      a.energy > 0.36 &&
      p >= (k === 1 ? 0.84 : 0.48) &&
      (!(k === 1) || a.landMeals)
    ) {
      a.independent = true;
      event(w, "independent", a);
    }
    if (!danger && !busy) breed(w, a, i, adults[k], count, rand);
    if (
      k >= 3 &&
      !danger &&
      !busy &&
      (waiting.has(a) || (child && need(w, a, child) && dist(a, child) < 2.65))
    ) {
      a.action = "align";
      continue;
    }
    const milk = k < 9 && k !== 1 && !a.weaned;
    if (
      k < 3 &&
      child &&
      !danger &&
      dist(child, a) < 1.35 &&
      Math.abs(w.h[w.id(child.x, child.y)] - w.h[i]) < 1.42
    ) {
      if (child.egg) {
        a.action = "brood";
        a.energy -= .12/C.DAY;
        continue;
      }
      if (
        k < 9 &&
        !child.weaned && child.progress < 0.65 &&
        child.energy < 0.69 &&
        a.energy > 0.4 &&
        !(child.fedUntil > w.t)
      ) {
        const amount = min(0.13 * (1 - child.progress), a.energy - 0.34);
        a.energy -= amount;
        child.energy += amount * 0.86;
        child.fedUntil = w.t + 5;
        child.care++;
        a.action =
          k === 5 && (a.sex || child.progress > 0.29) ? "provision" : "nurse";
        a.mode = "forage";
        child.carer = a.id;
        event(w, a.action, child, a);
        continue;
      }
      if (
        k >= 9 &&
        child.progress < 0.48 &&
        temp < 14 &&
        child.energy < 0.7 &&
        a.energy > 0.42
      ) {
        child.energy += .3/C.DAY;
        a.energy -= .4/C.DAY;
        child.care++;
        a.action = "warm";
        continue;
      }
    }
    if (a.fedUntil > w.t && !danger && !busy) {
      a.action = "receive";
      continue;
    }
    if (
      !danger &&
      !busy &&
      p < 0.19 &&
      k !== 1 &&
      k < 9 &&
      k !== 7 &&
      k !== 8
    ) {
      a.action = k === 0 ? "hide" : "den";
      continue;
    }
    const target = busy
      ? null
      : k === 0 && !danger
        ? child && child.energy < 0.69 && a.energy > 0.44
          ? child
          : null
        : child && a.energy > 0.44
          ? child
          : parent;
    if (target) targets.set(a, target);
    if (
      k === 0 &&
      p < 0.42 &&
      !danger &&
      a.energy > 0.58 &&
      w.grass[i] > 0.35 &&
      rand() < 0.7
    ) {
      a.action = "hide";
      continue;
    }
    if (
      k === 8 &&
      p >= 1 &&
      !danger &&
      !busy &&
      rand() < 0.09 / (1 + adults[k].filter((b) => dist(a, b) < 4).length)
    ) {
      a.action = "watch";
      continue;
    }
    if (danger && !w.fire[i] && k === 4 && p > 0.36) {
      a.action = "curl";
      continue;
    }
    a.action = danger ? "flee" : "roam";
    const diet = (j) => {
      if (k === 1)
        return p < 0.65
          ? w.algae[j]
          : w.dust[j] + w.bloom[j] * 0.5 + 0.24 * w.soil[j];
      if (k === 3) return w.fruit[j] + 0.31 * w.fuel[j];
      if (k === 4 || k === 5)
        return (
          w.remains[j] * 2 +
          w.soil[j] * (k === 5 ? 0.32 : 0.49) +
          w.dust[j] * 0.3
        );
      if (k === 7) return w.fruit[j] + w.fuel[j] * 0.55;
      if (k === 9 || k === 10) return w.algae[j] + w.grass[j] * 0.36;
      if (k >= 11 || k === 6) return w.bloom[j] + w.fuel[j] * 0.43;
      return w.fuel[j] * (w.tree[j] ? 0.18 : 1);
    };
    const tags = k===1 ? (p<.65?['algae']:['pollen']) :
      k===4||k===5?['remains']:k===3||k===7?['fruit','seed']:
      k===9||k===10?(wet>.14?['algae','graze']:['graze','algae']):
      k===6||k>=11?['seed','nectar']:['graze','browse']
    const choices=w.mat.options(tags)
    const rate= k===1?(p<.65?.05:.16):k===4||k===5?.11:k===3||k===7?.1:.03
    const supply=w.mat.available(i,choices)
    const eatable =
      a.weaned || k === 1 || k >= 9 || p > (k === 0 || k === 8 || k === 7 ? 0.19 : 0.32);
    if (
      !danger &&
      !busy &&
      eatable &&
      a.energy < 0.835 &&
      (k < 3 ||
        !a.mom ||
        a.independent ||
        rand() <
          clamp(
            (0.095 +
              p * 0.64 +
              (a.own || 0) * 0.035 +
              (0.7 - a.energy) * 0.76) *
              (1 + diet(i) * 0.48) *
              (w.rain[i] > 0.1 ? 0.73 : 1),
          )) &&
      supply >= .001 && Math.max(supply,diet(i)) > 0.11 &&
      (!milk || a.energy < 0.67 || rand() < 0.25)
    ) {
      const bite = k < 3 ? 0.034 : 0.021 + 0.024 * clamp(diet(i));
      demand(w,i,choices,Math.max(.001,Math.min(1,supply)*rate),'community:'+a.id,r=>{
        a.energy=min(1,a.energy+bite*r)
        if(k>=3&&a.mom&&!a.independent){
          a.intake=(a.intake||0)+bite*r;a.patches??=[]
          if(!a.patches.includes(i))a.patches.push(i)
        }
        a.mode='forage';a.action=k===1&&p<.65?'algae':'forage'
        if (!a.lastMeal || w.t - a.lastMeal > 6) {
          a.own++;
          a.lastMeal = w.t;
          if (k === 1 && p >= 0.72 && wet < 0.16)
            a.landMeals = (a.landMeals || 0) + 1;
          event(w, "self", a, null, a.action);
        }
      })
      continue;
    }
    const speed =
      [
        0.26, 0.155, 0, 0.22, 0.116, 0.33, 0.17, 0.23, 0.29, 0.19, 0.21, 0.16,
        0.19,
      ][k] *
      (0.41 + 0.59 * p) *
      (1 - 0.22 * (a.stress || 0)) *
      (q?.hunt ? 1.46 : q?.rove && !target ? 1.37 : 1) *
      (danger ? 1.65 : 1);
    if(k>=3)remember(w,a,i)
    const forward = w.id(a.x + Math.cos(a.dir), a.y + Math.sin(a.dir));
    const targetDistance=target&&!danger?dist(a,target):0
    let plainBest = -Infinity,
      plain,
      best = -Infinity,
      angle;
    // Reuse one heading between decisions. Still take a single physical
    // step, check contact, pay metabolism and resolve feeding every tick.
    const nx=a.x+Math.cos(a.dir)*speed, ny=a.y+Math.sin(a.dir)*speed
    const next=w.id(nx,ny)
    const carry=!danger&&!busy&&!target&&!q?.edge&&!q?.rove&&!q?.guard&&
      nx>=0&&ny>=0&&nx<=w.N-1&&ny<=w.H-1&&
      Math.abs(w.h[i]-w.h[next])<=(k===8?2.2:1.31)&&
      (aquatic(k)||w.water[next]<=.22)&&
      reuse(w,a,party,i,next)
    if(carry)plain=angle=a.dir
    for (let n = 0; !carry && n < 8; n++) {
      const t = (n * Math.PI) / 4,
        x = a.x + dx[n] * speed,
        y = a.y + dy[n] * speed,
        j = w.id(x, y);
      if (
        x < 0 ||
        x > w.N - 1 ||
        y < 0 ||
        y > w.map.height - 1 ||
        w.lava[j] ||
        Math.abs(w.h[i] - w.h[j]) > (k === 8 ? 2.2 : 1.31) ||
        (!aquatic(k) && w.water[j] > 0.22) ||
        (k === 1 && p < 0.72 && w.water[j] < 0.12)
      )
        continue;
      const look = w.id(x + dx[n], y + dy[n]);
      let score =
        rand() * 0.41 +
        0.25 * Math.cos(t - a.dir) +
        (1 - a.energy) * (.65*diet(look)+.35*w.mat.available(look,choices)) * 1.65 -
        w.heat[j] * 4 -
        w.fire[j] * 7;
      if(a.shelter)score+=steerFlood(w,a,i,look)
      if (habitats[k].includes(w.zone[look])) score += 0.34;
      if (k === 1)
        score +=
          (p > 0.72 && w.water[look] < 0.13 ? 0.42 : 0) +
          0.53 * w.soil[look] +
          (p < 0.72 ? 0.48 * w.algae[look] : -0.36 * w.water[look]);
      if (k === 4 || k === 5) score += 0.31 * w.soil[look];
      if (k === 3) score += 0.34 * w.tree[look];
      if (k >= 3 && a.mom && !a.independent) {
        score -= hazardScore(w, look, k) * (0.55 + a.energy);
        if (w.tree[look] || w.grass[look] > 0.61) score += 0.1 * a.energy;
        if (a.own && a.patches?.includes(look)) score -= 0.16;
      }
      if (k >= 3 && target) {
        const personal = scale[k] * 0.9 * (0.65 + 0.35 * (child || a).progress);
        score -= max(0, personal - hypot(x - target.x, y - target.y)) * 4.5;
      }
      if (target && !danger) {
        const d = targetDistance,
          goal = child ? (child.egg ? 0.36 : k === 0 ? 0.56 : 0.86) : 0.98;
        score +=
          (child
            ? k >= 3
              ? 4.3 * (1 - (child.skill || 0))
              : 4.3
            : 3 * (1 - p) * (1 - (a.skill || 0))) *
          (Math.abs(d - goal) -
            Math.abs(hypot(x - target.x, y - target.y) - goal));
      }
      if (!q?.guard)
        for (const b of risk) score -= 5 / max(0.28, hypot(x - b.x, y - b.y));
      if (q) {
        score += steer(w, a, q, x, y, j, look, t);
        if (score > plainBest) {
          plainBest = score;
          plain = t;
        }
        score += example(w, a, q, t);
      }
      if (score > best) {
        best = score;
        angle = t;
      }
    }
    if (angle === undefined || (!danger && !busy && !target && rand() < 0.14)) {
      a.action = "rest";
      continue;
    }
    if (
      k >= 3 &&
      a.mom &&
      !a.independent &&
      !danger &&
      hazardScore(w, forward, k) > 0.8 &&
      hazardScore(w, w.id(a.x + Math.cos(angle), a.y + Math.sin(angle)), k) <
        0.5
    ) {
      a.pending = { x: a.x, y: a.y, i: forward, t: w.t };
    }
    a.dir = angle;
    a.x = Math.max(0, Math.min(w.N-1,a.x + Math.cos(angle) * speed));
    a.y = Math.max(0, Math.min(w.H-1,a.y + Math.sin(angle) * speed));
    a.travel += speed;
    a.speed = speed;
    a.mode = "move";
    acted(w, a, q, plain, angle);
    if (danger) a.escape++;
    if (a.pending && w.t - a.pending.t > 9) a.pending = null;
    if (
      a.pending &&
      dist(a, a.pending) > 0.53 &&
      hazardScore(w, w.id(a.x, a.y), k) < 0.5
    ) {
      a.detours = (a.detours || 0) + 1;
      event(w, "avoid", a, null, a.pending.i);
      a.pending = null;
    }
    const hunter =
      k < 3 &&
      risk.find(
        (o) =>
          dist(a, o) < 0.49 &&
          o.energy < 0.92 &&
          ((o.hunger > 0.55 && (!o.mother || o.harvest)) ||
            (o.k === 5 && o.id && o.energy < 0.72)),
      );
    if (hunter && a.energy > 0) {
      hunter.energy += 0.12;
      if (hunter.hunger) hunter.hunger *= 0.8;
      a.energy = 0;
      a.consumed=true;event(w, "prey", a, hunter);
    }
  }
  resolve(w, F, rand);
  attend(w, pairs);
  g.animals = g.animals.filter((a) => {
    if (a.energy > 0) return true;
    if(!a.deposited){
      const cell=w.id(a.x,a.y)
      w.mat.deposit(cell,'remains',a.consumed?.018:.06,'death')
      w.wake?.(cell,'remains')
    }
    event(w, "loss", a);
    return false;
  });
}
function familyNear(a, byId) {
  const mom = byId.get(a.mom),
    dad = byId.get(a.dad);
  return Number(
    !!(
      (mom && dist(mom, a) < 1.35) ||
      (a.k === 10 && dad && dist(dad, a) < 1.35)
    ),
  );
}
