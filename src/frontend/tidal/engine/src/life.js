import {reuse} from './range.js'
import {demand} from '../biomass.js'
import {remember,steerFlood} from '../escape.js'
import * as C from './cycle.js'
import { alternative, pursuitScore } from "./pursuit.js";
import { neighbours } from "./habitats.js";
import { demonstrate, copyAction, echo } from "./learning.js";
import { observe, cue, practice, success } from "./learning.js";
import { dependence, bonds, pull, exchange } from "./care.js";
import { stageOf, mobility, ramp } from "./stage.js";

import { population, found, eats, size } from "./population.js";
import {
  sin,
  cos,
  max,
  min,
  abs,
  round,
  hypot,
  clamp,



  year,
  wind,
  TAU,
} from "./world.js";
export const names = [
  "deer",
  "otter",
  "eagle",
  "wolf",
  "swallow",
  "trout",
  "monarch",
];
const headings=Array.from({length:12},(_,m)=>{
  const t=m*TAU/12
  return {t,dx:cos(t),dy:sin(t)}
})
// Only exact heading matches qualify. Continuous angles keep Math.cos.
const alignment=new Map(headings.map(({t})=>[t,headings.map(h=>cos(h.t-t))]))
export function seedLife(w) {
  const { id, X, Y, sy, axis, water, tree } = w;
  function add(k, x, y, num, ok, area = 9) {
    const choices = [];
    for (let i = 0; i < w.L; i++)
      if (
        Math.abs(X(i) - x) < 20 &&
        Math.abs(Y(i) - y) < 20 &&
        ok(i) &&
        !w.lava[i]
      )
        choices.push(i);
    choices.sort(
      (a, b) => hypot(X(a) - x, Y(a) - y) - hypot(X(b) - x, Y(b) - y),
    );
    for (let n = 0; n < num; n++) {
      const i = choices.splice(
        Math.floor(w.random() * min(choices.length, area)),
        1,
      )[0];
      if (i === undefined) break;
      w.life.push({
        k,
        x: X(i),
        y: Y(i),
        z: k === 4 ? 2 : k === 6 ? 0.42 : 0,
        dir: w.random() * TAU,
        hunger: w.random(),
        thirst: w.random(),
        rest: 0,
        action: "roam",
        memory: [],
        age: 0,
      });
    }
  }
  for (let j = 0; j < 3; j++) {
    let y = sy + [2, -13, 15][j],
      x = axis(y);
    add(0, x - 9, y, 6, (i) => w.grass[i] > 0.4 && !tree[i], 16);
    add(4, x - 5, y + 3, 5, (i) => w.tree[i] && w.fuel[i] > 0.2, 7);
    add(5, x, y, 7, (i) => water[i] > 0.24 && !w.map.sea[i], 22);
    add(6, x - 6, y, 5, (i) => w.bloom[i] > 0.22, 9);
    add(1, x, y + 2, 2, (i) => water[i] > 0.24 && !w.map.sea[i], 6);
    if (j) {
      // Local prey density constrains initial pack size. No assigned breeders or carers.
      const prey = w.life.filter(
        (a) => a.k === 0 && hypot(a.x - x + 17, a.y - y) < 18,
      ).length;
      const first = w.life.length;
      add(
        3,
        x - 17,
        y,
        Math.min(5, 2 + Math.floor(prey / 3)),
        (i) => w.grass[i] > 0.2,
        15,
      );
      for (const wolf of w.life.slice(first)) wolf.pack = j;
    }
  }
  found(w);
}
function pass(w, k, i, j) {
  if (k === 2 || k === 4) return true;
  if (k === 5) return w.water[j] > 0.105;
  if (k === 6) return w.lava[j] < 0.1;
  return (
    abs(w.h[i] - w.h[j]) < 1.26 &&
    w.lava[j] < 0.25 &&
    (k === 1 || w.water[j] < 0.51)
  );
}
function pace(w, k, i, dx, dy, z) {
  let [x, y, l] = wind(w, i, z),
    push = (x * dx + y * dy) / max(0.1, hypot(dx, dy)),
    flow = dx * w.fx[i] + dy * w.fy[i];
  if (k === 2 || k === 4) return clamp(1 + push * 0.28 + l * 0.13, 0.43, 1.85);
  if (k === 5 || (k === 1 && w.water[i] > 0.15))
    return clamp(1 + flow * 3 + 0.035 * push, 0.46, 1.6);
  if (k === 6) return clamp(1 + 0.47 * push, 0.23, 1.8);
  return clamp(
    1 + 0.115 * push - w.mud[i] * 0.36 - w.snow[i] * 0.19 - w.water[i] * 0.49,
    0.38,
    1.23,
  );
}
export function touch(w, i, k, angle) {
  if (k === 2 || w.water[i] > 0.12) return;
  w.print[i] = 1;
  w.track[i] = angle;
  w.mud[i] = min(1, w.mud[i] + w.soil[i] * (k === 1 ? 0.32 : 0.6));
  demand(w,i,'fuel',w.tree[i]?.001:.026,'step:'+k,null,2);
  if (!k) w.smell[i] = 1;
}
function nearest(list,x,y){
 let distance=Infinity
 for(const p of list)distance=min(distance,hypot(x-p.x,y-p.y))
 return distance
}
function wildlife(w, players) {
  let { life, id, X, Y, tree, water, fire, soil, fuel, bloom, fruit, h } = w,
    season = year(w);
  const links = bonds(w);
  let old = life.map((a) => ({
    x: a.x,
    y: a.y,
    k: a.k,
    dir: a.dir,
    alignment: alignment.get(a.dir),
    uid: a.uid,
    pack: a.pack,
    stage: stageOf(a),
    egg: a.egg,
    alarm: a.action === "flee",
  }));
  // Populate adjacent 12-cell squares in snapshot order. Keep the exact
  // radius, tie breaking and the full population for long-range kin.
  const stride=Math.ceil(w.N/12)+3,bands=[]
  for(const b of old){
    const row=Math.floor(b.y/12),col=Math.floor(b.x/12)
    for(let j=row-1;j<=row+1;j++)for(let c=col-1;c<=col+1;c++){
      const key=(j+1)*stride+c+1
      let band=bands[key]
      if(!band){band=[];bands[key]=band}
      band.push(b)
    }
  }
  for (let a of life) {
    const { x, y, k } = a,
      i = id(x, y),
      fly = k === 4 || k === 6,
      fish = k === 5;
    a.expired=C.ageState(w,a);
    if(a.expired||a.sleeping){a.speed=0;a.action="rest";continue}
    if (a.egg > 0) {
      a.action="egg";a.speed=0;
      const failed=k===5?w.water[i]<.075:k===6?w.fuel[i]<.05||w.water[i]>.22||w.temp[i]>36:!w.tree[i];
      const warm=k===5?ramp(w.temp[i],0,12)*(1-ramp(w.temp[i],17,26)):
        k===4?(.15+.85*Number(w.life.some(p=>(p.uid===a.mother||p.uid===a.father)&&hypot(p.x-x,p.y-y)<2))):
        ramp(w.temp[i],4,24);
      if(failed)a.energy-=1/C.DAY;
      else if(C.incubate(w,a,warm)){
        a.action="hatch";
        w.log.push([w.t,"hatch",k,a.uid,a.mother,x,y]);
        if(w.log.length>128)w.log.shift();
      }
      continue;
    }
    const link = links.get(a),
      need = dependence(a);
    // A fed parent can slow down and exploit a nearby opportunity in sight
    // of a mobile youngster, without overriding danger or terrain.
    const pupil =
      link &&
      !link.child &&
      !link.pair &&
      link.need > 0.12 &&
      a.energy > 0.46 &&
      stageOf(link.to) !== "nest" &&
      hypot(link.to.x - x, link.to.y - y) < 3.8
        ? link.to
        : null;
    let peers = [],
      danger = [],
      prey = [];
    const hungry=a.hunger>(pupil?.21:echo(w,a,k===3?"track":"dive")?.18:a.mother?.28:.45)
    for (let b of bands[(Math.floor(y/12)+1)*stride+Math.floor(x/12)+1]??old) {
      const rx=b.x-x,ry=b.y-y
      if(rx>12||rx< -12||ry>12||ry< -12)continue
      const d2=rx*rx+ry*ry;
      if (d2 < 0.000001 || d2 > 144) continue;
      if (k === b.k && d2 < 36) peers.push(b);
      if (
        (k === 0 && b.k === 3) ||
        (fish && b.k === 1) ||
        (k === 6 && b.k === 4 && d2 < 4) ||
        (k === 4 && b.k === 3)
      )
        danger.push(b);
      if (
        hungry &&
        eats(k, b.k) &&
        !(b.k===5 && b.egg) &&
        (b.k !== 6 || b.stage === "male" || b.stage === "female")
      )
        prey.push(b);
    }
    for (let p of players)
      if (
        (fly || (fish && p.k === 1)) &&
        hypot(p.x - x, p.y - y) < (p.k === 2 ? 4 : 2.2)
      )
        danger.push(p);

    if (a.mother && a.age < 200)
      a.skill = min(
        1,
        (a.skill || 0) +
          (a.speed ? 0.002 : 0) +
          (a.action === "flee" ? 0.008 : 0),
      );
    // Juveniles can heed a fleeing adult beyond their own detection radius.
    const alarm =
      link?.child &&
      old.some(
        (b) =>
          b.uid === link.to.uid &&
          b.alarm &&
          hypot(x - b.x, y - b.y) < 7 * need,
      );
    const perception =
      4 +
      0.48 * (a.study || 0) +
      0.09 * (a.escapes || 0) -
      1.3 * need +
      0.35 * (a.skill || 0);
    const frightened =
      danger.some((b) => hypot(b.x - x, b.y - y) < perception) ||
      alarm ||
      fire[i] > 0.1 ||
      w.heat[i] > 0.62;
    practice(w, a, frightened);
    if (a.k === 3 && a.pack && a.age >= 190 && !frightened) {
      const associate = old.find(
        (b) =>
          b.k === 3 &&
          b.pack === a.pack &&
          b.uid !== a.uid &&
          hypot(x - b.x, y - b.y) < 6,
      );
      if (associate) a.affinity = Math.min(1, (a.affinity || 0) + 0.03);
      else a.affinity = Math.max(0, (a.affinity || 0) - 0.008);
    }
    const rate=k===6?(0.12+0.88*ramp(w.temp[i],1,12))*
        (a.age<27?.42+.58*ramp(w.fuel[i],.04,.28):1):1;
    C.develop(w,a,rate);
    if(a.canLeave&&!a.independent&&(!need||a.harvest&&a.travel>3)){
      a.independent=true;
      w.log.push([w.t,"independent",k,a.uid,a.mother,x,y]);
      if(w.log.length>128)w.log.shift();
    }
    if(k===4&&stageOf(a)==="nest")a.hunger+=.4/C.DAY;
    const returning =
      k === 4 &&
      link &&
      !link.child &&
      !link.pair &&
      !frightened &&
      link.need > 0.23 &&
      link.to.hunger > 0.04 &&
      a.energy > 0.43;
    if (a.careUntil > w.t && !frightened) continue;
    if (frightened) a.careUntil = 0;
    a.thirst += 1.2/C.DAY;
    a.hunger += .3*need/C.DAY;
    a.hunger += (k===3?.24:k===1?.33:.95)/C.DAY;
    const rain = w.rain[i] > 0.006,
      cold = w.temp[i] < 3;
    if(k===0||k===1||k===3)remember(w,a,i)
    const nearby = w.around(i),
      shore = nearby.some((j) => water[j] > 0.16);
    const stage = stageOf(a);
    if (stage === "nest" || stage === "pupa") {
      a.z = stage === "nest" ? 1.55 : 0.33;
      a.action = stage;
      a.speed = 0;
      a.rest = 0;
      continue;
    }
    if (k === 6 && stage === "young") {
      a.z =
        a.hostCell !== undefined
          ? 0.286 + 0.044 * ramp(a.age, 21, 27)
          : 0.012 + 0.318 * ramp(a.age, 21, 27);
      a.speed = 0;
      a.action = "crawl";
      a.rest = 0;
      if (w.temp[i] > 3 && w.leaf[i]+w.fuel[i] > 0.12) {
        demand(w,i,w.mat.options(['leaf','browse']),.65/C.DAY,'leaf:'+a.uid,r=>{
          a.energy=Math.min(1,a.energy+r*.45/C.DAY);a.leafMeals=(a.leafMeals||0)+1
        })
      }
      if (
        w.temp[i] > 3 &&
        a.age < 22 &&
        w.t % 4 === 0 &&
        (a.hostCell === undefined || fuel[i] < 0.14)
      ) {
        const j = nearby
          .filter(
            (j) =>
              water[j] < 0.06 &&
              !fire[j] &&
              fuel[j] > 0.12 &&
              (!w.host || w.host[j]),
          )
          .sort((a, b) => fuel[b] - fuel[a])[0];
        if (j !== undefined) {
          a.dir = Math.atan2(Y(j) - y, X(j) - x);
          a.speed = 0.05 + 0.09 * ramp(a.age, 0, 20);
          a.x += a.speed * cos(a.dir);
          a.y += a.speed * sin(a.dir);
        }
      }
      continue;
    }
    if (
      a.rest > 0 &&
      !returning &&
      !frightened &&
      ["graze", "drink", "perch", "eat", "pollinate"].includes(a.action)
    ) {
      a.rest--;
      a.speed = 0;
      if (k === 4) a.z += 0.42 * (1.9 - a.z);
      continue;
    }
    a.action = "roam";
    if (
      k === 0 &&
      need > 0.67 &&
      !frightened &&
      a.energy > 0.56 &&
      a.thirst < 0.6 &&
      w.grass[i] > 0.55 &&
      a.hunger < 0.082 &&
      link?.child &&
      hypot(link.to.x - x, link.to.y - y) > 1.25
    ) {
      a.action = "hide";
      a.speed = 0;
      a.rest = 1;
      continue;
    }
    if (returning) a.rest = 0;
    if (!frightened) {
      if (
        k === 0 &&
        a.thirst > (pupil ? 0.34 : echo(w, a, "drink") ? 0.22 : 0.62) &&
        shore
      ) {
        a.thirst = 0;
        a.rest = 6;
        a.action = "drink";
        success(w, a, "drink");
        w.events.drink++;
      } else if (
        k === 0 &&
        a.hunger > (pupil ? 0.28 : echo(w, a, "graze") ? 0.17 : 0.47) &&
        w.mat.available(i,w.mat.options(["graze","browse"])) > 0.24 &&
        !tree[i] &&
        w.snow[i] < 0.17
      ) {
        a.rest=7;a.action='graze'
        demand(w,i,w.mat.options(['graze','browse']),.15,'graze:'+a.uid,r=>{
          a.hunger*=1-r;w.events.feed++;success(w,a,'graze')
          a.energy=min(1.12,a.energy+(1-dependence(a))*.27*r)
          a.skill=min(1,(a.skill||0)+.08*r)
        })
      }
      if (
        k === 4 &&
        !returning &&
        tree[i] &&
        fuel[i]+w.leaf[i]+w.wood[i] > 0.3 &&
        (rain ||
          a.hunger > (pupil ? 0.32 : echo(w, a, "perch") ? 0.12 : 0.55) ||
          season.day < -0.56)
      ) {
        a.rest = 5;
        if (fruit[i] > 0.07 || w.leaf[i]>.14) {
          demand(w,i,w.mat.options(['fruit','seed']),.06,'fruit:'+a.uid,r=>{
            a.hunger*=1-r;a.energy=min(1.12,a.energy+.16*r);success(w,a,'fruit')
          })
        }
        a.action='perch'
      }
      if (k === 6) {
        if (rain || cold) {
          a.action = "shelter";
          if (tree[i] || w.grass[i] > 0.4) a.rest = 2;
        } else if (bloom[i] > 0.16 && a.hunger > 0.07) {
          w.mat.pollen(i,1);
          for (let j of nearby) w.mat.pollen(j,.56);
          a.hunger = 0;
          a.rest = 3;
          a.action = "pollinate";
          w.events.pollen++;
        }
      }
      if (
        k === 1 &&
        water[i] > 0.28 &&
        prey.some((b) => hypot(b.x - x, b.y - y) < 1.65)
      ) {
        a.action = "dive";
        if (!a.dive) w.events.dive++;
        a.dive = 6;
      }
    } else {
      a.rest = 0;
      a.action = "flee";
    }
    if (!frightened && pupil) demonstrate(w, a, pupil, prey);
    a.dive = max(0, (a.dive || 0) - 1);
    const target = fly
      ? k === 4
        ? a.rest
          ? 1.9
          : frightened
            ? 4.7
            : prey.length && a.hunger > (pupil ? 0.21 : 0.36)
              ? 0.74
              : 2.45 + w.lift[i]
        : a.rest
          ? 0.16
          : 0.54
      : 0;
    a.z +=
      0.34 *
      ((link && !link.child && k === 4 && !frightened
        ? max(0.3, link.to.z + w.h[id(link.to.x, link.to.y)] - h[i])
        : target) -
        a.z);
    if (a.rest > 0) {
      a.rest--;
      a.speed = 0;
      continue;
    }
    if (k === 3 && a.breath) a.breath = Math.max(0, a.breath - 0.041);
    const other =
      k === 3 && !prey.length && !frightened && need < 0.3 && !returning
        ? alternative(w, a)
        : null;
    const [u, v, lift] = wind(w, i, a.z);
    let baseline = -Infinity,
      plain = 0;
    let best = -Infinity,
      angle = a.dir;
    // Three interleaved groups for undisturbed adult steering. Perception,
    // movement, passability, feeding, births and mortality still run each tick.
    const ahead=id(x+cos(angle),y+sin(angle));
    const coast=a.independent && a.speed>0 && a.energy>.48 && !a.due &&
      !link && !a.lesson && !frightened && !danger.length && !prey.length &&
      !other && !returning && !w.fire[i] && !w.flash && !w.burning.length &&
      !w.schedule.pending.has(i) && w.heat[i]<.15 && a.hunger<.6 &&
      pass(w,k,i,ahead) && ((a.uid+w.t)%3!==0 || reuse(w,a,players,i,ahead));
    if(coast)best=0;
    const mates=!coast&&k===3&&a.pack&&!frightened?
       old.filter(p=>p.k===3&&p.pack===a.pack&&p.uid!==a.uid):null;
    for (let m = 0; !coast && m < 12; m++) {
      const {t,dx,dy}=headings[m],
        xx = x + dx,
        yy = y + dy;
      if (xx < 0 || xx > w.N - 1 || yy < 0 || yy > w.H - 1) continue;
      let j = id(xx, yy);
      if (!pass(w, k, i, j)) continue;
      let score =
        w.random() * 0.51 +
        0.42 * cos(t - a.dir) -
        w.heat[j] * 7 -
        fire[j] * 12 -
        (a.memory.includes(j) ? 0.34 : 0);
      let nearby=0;
      for (let b of peers) {
        const px=xx-b.x,py=yy-b.y,d=Math.sqrt(px*px+py*py);
        if(d<3)nearby++;
        score += 0.085 * (b.alignment?b.alignment[m]:cos(t - b.dir)) - 0.034 * d - 0.7 * max(0, 1.25 - d);
      }
      if (mates) {
        if (mates.length)
          score -=
            (prey.length ? 0.09 : 0.42) *
            min(15, nearest(mates,xx,yy));
      }
      if (fish && a.mother)
        score -=
          (1 - ramp(a.travel || 0, 0, 40)) *
          (1.8 - season.day * 0.5) *
          hypot(w.fx[i] - w.fx[j], w.fy[i] - w.fy[j]);
      score += pull(link, xx, yy) * (returning ? 1.85 : 1);

      if (k === 5 && a.mother)
        score +=
          min(1, a.hunger * 4) *
          (0.6 + 0.3 * min(2, a.harvest || 0)) *
          w.algae[j];
      if (alarm) score += need * 1.7 * cos(t - link.to.dir);
      if (link && !link.child && danger.length) {
        // A parent weighs staying within reach against its own escape.
        const c = link.to;
        for (const b of danger)
          if (hypot(c.x - b.x, c.y - b.y) < 6)
            score -= 0.75 * link.need * hypot(xx - c.x, yy - c.y);
      }
      if (k === 1 && need)
        score -= need * (1.4 * water[j] + hypot(w.fx[j], w.fy[j]));
      if (k === 0 && need) score += need * (0.65 * fuel[j] + 0.38 * tree[j]);
      if (k === 3 && need)
        score +=
          need *
          0.24 *
          nearby;
      if (need)
        score += need * (0.38 * tree[j] + 0.24 * fuel[j] - 0.7 * w.heat[j]);
      if (k === 5 && a.mother)
        score +=
          (1 - ramp(a.age, 0, 95)) *
          (0.65 * w.algae[j] -
            0.65 * hypot(w.fx[j], w.fy[j]) +
            0.28 * w.rock[j]);
      for (let b of danger) score -= 9 / max(0.35, hypot(xx - b.x, yy - b.y));
      if (prey.length)
        score -=
          (1 - 0.72 * need) *
          1.18 *
          nearest(prey,xx,yy);
      let s = id(x + 3 * dx, y + 3 * dy);
      if (k === 0)
        score +=
          0.55 * min(1, a.hunger) * (fuel[j] + fuel[s]) +
          min(1, a.thirst) *
            (0.86 * min(1, water[s] * 3) - 0.033 * abs(w.home[s])) -
          0.85 * w.snow[j] -
          0.36 * water[j] -
          0.28 * hypot(w.wx[j], w.wy[j]) +
          0.13 * tree[s] +
          0.23 * dy * cos(season.f * TAU);
      if (k === 3)
        score +=
          1.6 * w.smell[j] +
          w.smell[s] -
          0.4 * water[j] -
          0.12 * abs(h[i] - h[j]);
      if (k === 4)
        score +=
          fruit[s] +
          0.5 * fruit[j] +
          0.14 * (dx * u + dy * v) +
          0.15 * w.lift[j] +
          0.6 * (rain || season.day < -0.56) * tree[j] +
          0.36 * dy * cos(season.f * TAU);
      if (k === 6)
        score +=
          (cold || rain
            ? tree[j] * 0.62
            : bloom[j] + bloom[s] - 0.5 * w.dust[j]) +
          0.28 * (dx * u + dy * v) -
          water[j];
      if (fish)
        score +=
          0.4 * min(1, water[j]) +
          (a.hunger > 1 ? -1 : 1) * 3 * (dx * w.fx[i] + dy * w.fy[i]) +
          (a.hunger > 1 ? 0.29 : -0.15) * dy +
          0.35 * w.dust[j];
      if (k === 1) score += min(0.7, water[j]) + 0.27 * min(0.9, water[s]);
      if(a.shelter)score+=steerFlood(w,a,i,s)
      if(fish){
        // Prefer food-bearing depth over currents leading into a drying cell.
        score+=1.5*min(.55,water[j])+.45*min(1,a.hunger)*w.algae[j]
        if(water[j]<.23)score-=2.5*(.23-water[j])
      }
      if (other) score += pursuitScore(a, other, xx, yy);
      if (score > baseline) {
        baseline = score;
        plain = t;
      }
      if (!frightened && a.lesson) score += cue(w, a, xx, yy, t);
      if (score > best) {
        best = score;
        angle = t;
      }
    }
    if (best === -Infinity) {
      a.speed = 0;
      continue;
    }
    const dx = cos(angle),
      dy = sin(angle),
      step =
        (link &&
        !link.child &&
        !frightened &&
        hypot(link.to.x - x, link.to.y - y) < 2
          ? 1 - 0.57 * link.need
          : 1) *
        (a.show?.t === w.t
          ? 0.65
          : pupil && !frightened && prey.length
            ? 0.85
            : 1) *
        mobility(a) *
        [0.28, 0.46, 0, 0.48, 0.72, 0.32, 0.21][k] *
        (prey.length || other ? 1.36 : 1) *
        (frightened ? 1.55 : 1) *
        pace(w, k, i, dx, dy, a.z);
    let nx = clamp(x + dx * step, 0, w.N - 1),
      ny = clamp(y + dy * step, 0, w.H - 1);
    const j = id(nx, ny);
    if (!pass(w, k, i, j)) {
      a.dir += 1.8;
      continue;
    }
    if (i !== j) {
      a.memory.push(i);
      if (a.memory.length > 5) a.memory.shift();
      if (k === 0 || k === 3 || k === 1) touch(w, j, k, angle);
    }
    if (a.lesson && plain !== angle && a.lesson.t < w.t && !a.lesson.applied) {
      a.lesson.applied = w.t;
      w.log.push([
        w.t,
        "apply",
        a.k,
        a.uid,
        a.lesson.teacher,
        x,
        y,
        a.lesson.kind,
        plain,
        angle,
      ]);
      if (w.log.length > 128) w.log.shift();
    }
    a.dir = angle;
    a.x = nx;
    a.y = ny;
    a.speed = step;
    if (other) {
      a.lockTick = w.t;
      a.lockTarget = other.id;
      a.action = "track";
      a.breath = (a.breath || 0) + 0.08;
    }
    if (a.mother) a.travel = min(100, (a.travel || 0) + hypot(nx - x, ny - y));
    if (k === 3 && prey.length && !frightened) a.action = "track";
  }
  for (const a of life) copyAction(w, a);
  exchange(w, links);
}
export function faunaStep(w, players) {
  wildlife(w, players);
  population(w);
  observe(w);
  neighbours(w,players);
}
