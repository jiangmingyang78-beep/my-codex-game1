import {slots as space} from '../balance.js'
import {opportunity,room,exposed} from './pressure.js'
import {demand} from '../biomass.js'
import * as C from './cycle.js'
import { success } from "./learning.js";
import { dependence } from "./care.js";
import { rules, suitable, partners, partner } from "./breeding.js";
const { hypot, min, max } = Math;
import { adult } from "./stage.js";
const courtshipStride=rules.every(r=>!r||r.interval%4===0)?4:1;
const limit = [42, 14, 0, 12, 35, 64, 49];
export const eats = (k, b) =>
  (k === 3 && b === 0) || (k === 1 && b === 5) || (k === 4 && b === 6);
export function found(w) {
  w.uid = 0;
  w.log = [];
  for (const a of w.life) {
    a.uid = ++w.uid;
    a.sex = w.uid % 2;
    a.age = adult[a.k] + (a.uid % 19);
    a.energy = 0.92;
    a.ready = (a.uid * 17) % 31;
    a.mother = 0;
    C.init(w,a,true);
  }
}
export function size(a) {
  return 0.42 + 0.58 * min(1, a.age / adult[a.k]);
}
function note(w, type, a, b) {
  w.events[type] = (w.events[type] || 0) + 1;
  w.log.push([w.t, type, a.k, a.uid, b?.uid, a.x, a.y]);
  if (w.log.length > 128) w.log.shift();
}
function lose(w, a, type, portion = 1) {
  a.dead = true;
  const i = w.id(a.x, a.y);
  if(a.deposited)return
  a.deposited=true;w.mat.deposit(i,'remains',size(a)*portion,'death'); w.wake?.(i,'remains');
  note(w, type, a);
}
export function habitat(w, k, i) {
  const near = [i, ...w.around(i)];
  if (w.fire[i] || w.heat[i] > 0.54 || w.temp[i] < -7) return false;
  if (k === 5) return w.water[i] > 0.22 && w.algae[i] > 0.1;
  if (k === 1) return near.some((j) => w.water[j] > 0.18);
  if (k === 4) return near.some((j) => w.tree[j] && w.fuel[j] > 0.4);
  if (k === 6) return near.some((j) => w.host?.[j] && w.fuel[j] > 0.15);
  return w.water[i] < 0.1 && w.fuel[i] > 0.19 && w.snow[i] < 0.3;
}
export function population(w,elapsed=1) {
  const counts = [0,0,0,0,0,0,0];
  let losses=0,pending=false;
  const live = w.life;
  for (const a of live) counts[a.k]++;
  for (const a of live) {
    const { k, x, y } = a,
      i = w.id(x, y);
    const upkeep =
      (a.independent||k===5?0:dependence(a)) *
      (0.0015 + 0.003 * max(0, 0.65 - a.energy) + 0.003 * min(1, a.hunger));
    const hazard = w.fire[i] && a.z < 1.4 ? .15 : k === 5 && w.water[i] < .075 ? .018 : 0;
    const cold=k===0&&w.temp[i]<2;
    const sparse=(k===3||k===1)&&counts[k===3?0:5]<12;
    const effort=k===5&&w.temp[i]<8?.48:cold?.46:sparse?.32:k===6&&w.temp[i]<3?.12:k===4?.45:.85;
    a.energy -= elapsed*(hazard + C.cost(a)*(effort+(a.speed||0)) +
      (upkeep*18+(k===0&&a.thirst>1.45?.2:0)+(a.due?.05:0))/C.DAY);
    if (a.expired || a.energy<=0) {lose(w,a,a.expired?'old':'loss'); counts[k]--; losses++; continue}
    if (a.egg||a.sleeping)continue;
    if(a.due&&w.t>=a.due)pending=true;
    if ((a.action === "pollinate") && a.hunger === 0) {
      success(w, a, a.action);
      a.energy += (1 - dependence(a)) * 0.27;
      a.skill = min(1, (a.skill || 0) + 0.08);
    }
    if(k===5&&a.hunger>.28&&w.algae[i]>.12){
      demand(w,i,'algae',.095,'algae:'+a.uid,r=>{
        a.energy=min(1.12,a.energy+.16*r);a.hunger*=1-r;a.action='graze';success(w,a,'algae')
      })
    }
    // A secondary meal spends existing local benthic stock. No free energy.
    if(k===1&&a.dive&&a.energy<.51&&w.water[i]>.16&&
       (counts[5]<10||w.temp[i]<9)&&w.aquaticFood[i]>.08){
      demand(w,i,'aquaticFood',.08,'benthic:'+a.uid,r=>{
        if(r<=0)return
        success(w,a,'benthic');a.energy=min(1.12,a.energy+.115*r)
        a.hunger*=1-.45*r;a.rest=8
      })
    }
    if((k===1||k===3)&&(a.energy<.74||a.canLeave&&!a.independent&&a.energy<1)&&w.remains[i]>.09){
      demand(w,i,'remains',.08,'remains:'+a.uid,r=>{
        success(w,a,'remains');a.energy=min(1.12,a.energy+.08*r);a.rest=3
      })
    }
    a.energy = min(1.12, a.energy);

  }
  // Resolve each capture only once, after movement. No remote kills across banks.
  for (const a of live) {
    if (
      (a.k!==1&&a.k!==3&&a.k!==4) || a.dead || a.egg || a.sleeping ||
      a.rest ||
      dependence(a) > 0.32 ||
      a.hunger <
        (a.mother && !a.harvest
          ? 0.27
          : a.k === 3
            ? 0.83
            : a.k === 4
              ? 0.55
              : 0.78) ||
      a.age / adult[a.k] +
        0.13 * (a.study || 0) +
        0.08 * min(1, (a.travel || 0) / 35) <
        0.64
    )
      continue;
    const k=a.k,i=w.id(a.x,a.y);
    if(k===1||k===3){
      const prey=counts[k===3?0:5];
      if(!(a.canLeave&&!a.independent&&prey>9)&&a.energy>(prey<=5?.19:prey<12?.4:.63))continue;
    }
    for (const b of live) {
      if (
        b.dead ||
        !eats(k, b.k) ||
        (counts[b.k]<=3 && a.energy>.32) ||
        (b.k===5 && b.egg && (a.energy>.22||w.rock[w.id(b.x,b.y)])) ||
        (b.k === 6 && (b.egg > 0 || b.age < adult[6])) ||
        (a.x-b.x)**2+(a.y-b.y)**2 > (k===3?1.06**2:.86**2) || !exposed(w,b,a.energy,counts[b.k])
      )
        continue;
      const j = w.id(b.x, b.y);
      if (
        (k === 1 && (!a.dive || w.water[i] < 0.16 || w.water[j] < 0.1)) ||
        (k === 3 && Math.abs(w.h[i] - w.h[j]) > 1.25) ||
        (k === 4 && Math.abs(a.z - b.z) > 1.1)
      )
        continue;
      a.skill = min(1, (a.skill || 0) + 0.15);
      a.energy = min(1.16, a.energy + 0.62 * size(b));
      a.hunger = 0;
      a.rest = k === 3 ? 28 : 8;
      a.action = "eat";
      if (k === 3)
        for (const c of live)
          if (c.k === 3 && hypot(c.x - a.x, c.y - a.y) < 3) {
            c.energy = min(1.1, c.energy + 0.17);
            c.hunger = 0;
          }
      note(w, "catch", a, b);
      success(w, a, "catch");
      lose(w, b, "prey", 0.39);
      counts[b.k]--; losses++;
      break;
    }
  }
  if(!pending && w.t%courtshipStride!==0){
    if(losses)w.life=live.filter(a=>!a.dead);
    return
  }
  let males;
  let next = losses ? live.filter((a) => !a.dead) : live;
  for (const a of live) {
    const { k, x, y } = a;
    if (a.dead || a.sex || a.age < adult[k] || a.ready > w.t) continue;
    if (a.due) {
      if (w.t < a.due) continue;
      if (w.t > a.due + C.DAY || a.energy < 0.27) {
        C.finish(w,a,false);
        continue;
      }
      const i=w.id(x,y);
      if (counts[k] >= limit[k] || !habitat(w, k, i)) continue;
      const nest = w.around(i).filter(
        (j) =>
          (k !== 6 || (w.host?.[j] && w.fuel[j] > 0.15)) &&
          habitat(w, k, j) &&
          Math.abs(w.h[i] - w.h[j]) < 1.25,
      );
      if (!nest.length) continue;
      // Unguarded fry and caterpillars depend on the egg site, not a following target.
      const quality = (j) =>
        k === 1
          ? 2 * w.grass[j] - 3 * w.water[j] + 0.25 * w.tree[j]
          : k === 5
            ? w.algae[j]+.6*min(.6,w.water[j])+.15*w.rock[j] - 0.5 * hypot(w.fx[j], w.fy[j])
            : k === 6
              ? w.fuel[j] + w.bloom[j] - 0.15 * w.soil[j]
              : k === 4
                ? w.tree[j]
                : w.grass[j] - 0.3 * w.heat[j];
      const j = nest
        .map((j) => [j, quality(j) + w.random() * 0.24])
        .sort((a, b) => b[1] - a[1])[0][0];
      const slots=w.balance?min(limit[k]-counts[k],space(w,k,counts[k],k===1?counts[5]:k===3?counts[0]:undefined)):room(w,a,counts,limit[k]-counts[k]);
      if(!slots){C.finish(w,a,false);continue}
      const count=C.litter(a,slots,w.random);
      for(let n=0;n<count;n++){
      const child = {
        ...a,
        x: w.X(j),
        y: w.Y(j),
        uid: ++w.uid,
        age: 0, ageClock: 0,
        skill: 0,
        affinity: 0,
        show: null,
        copied: 0,
        egg: k === 6 ? 1 : 0,
        hostCell: k === 6 ? j : undefined,
        study: 0,
        travel: 0,
        escapes: 0,
        alarmed: 0,
        lesson: null,
        gaveAt: null,
        lastCarer: null,
        harvest: 0,
        waterSkill: 0,
        leafMeals: 0,
        development: 0,
        wing: 0,
        meals: 0,
        careUntil: 0,
        z: k === 4 ? 1.55 : k === 6 ? 0.286 : 0,
        speed: 0,
        dive: 0,
        sex: w.random() < 0.5 ? 0 : 1,
        mother: a.uid,
        father: a.mate,
        energy: 0.62,
        hunger: 0.1,
        thirst: 0,
        rest: 4,
        action: k === 6 ? "egg" : "born",
        due: 0,
        ready: 0,
        mate: 0,
        memory: [],
      };
      C.init(w,child);
      if (n) {
        const cell=nest[n%nest.length];
        child.x=w.X(cell);child.y=w.Y(cell);
        if(k===6)child.hostCell=cell;
      }
      child.action=child.egg?"egg":"born";
      if(next===live)next=live.slice();
      child.arrived=undefined;next.push(child);
      counts[k]++;
      note(w,child.egg?"lay":"birth",a,child);
      }
      a.energy -= 0.22;
      C.finish(w,a,true);
      a.rest = 12;
    } else if (
      w.t % rules[k].interval === 0 && C.canMate(w,a,opportunity(k,counts[k],C.season(w.t))) &&
      counts[k] < limit[k] && (w.balance ? space(w,k,counts[k],k===1?counts[5]:k===3?counts[0]:undefined)>0&&habitat(w,k,w.id(x,y)) : room(w,a,counts,limit[k]-counts[k])>0 && suitable(w,a))
    ) {
      if(w.balance)males??=partners(live);
      const male = w.balance ? partner(w,males[k],a,C.canMate) : live.find(
        (b) => !b.dead && b.k===k && hypot(b.x-x,b.y-y)<=rules[k].distance &&
          b.sex &&
          b.age >= adult[k] &&
          suitable(w, b) && C.canMate(w,b) && !C.related(a,b) &&
          b.mother !== a.uid &&
          a.father !== b.uid &&
          (!a.mother || a.mother !== b.mother),
      );
      if (!male) continue;
      a.rest = male.rest = 5;
      a.dir = Math.atan2(male.y - y, male.x - x);
      male.dir = a.dir + Math.PI;
      a.due = C.conceive(w,a,male);
      a.energy -= 0.08;
      male.energy -= 0.06;
      note(w, "pair", a, male);
    }
  }
  w.life = next;
}
