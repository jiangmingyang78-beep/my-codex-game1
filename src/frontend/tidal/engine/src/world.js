import {stepsPerDay,seasonDays,ecoStride,landAt} from '../rhythm.js'
import { mountain } from "./land.js";
import { noiseField } from "./noise.js";
const {floor,PI}=Math
export const { sin, cos, hypot, abs, max, min, round } = Math,
  TAU = 2 * PI,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export function rng(s) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// Only initialize ecological fields. Never write to the source map.
export function generate(map, canopy) {
  const { width: N, height: H, seed } = map;
  const r = rng(seed),
    L = N * H,
    X = (i) => i % N,
    Y = (i) => floor(i / N),
    id = (x, y) => clamp(round(x), 0, N - 1) + N * clamp(round(y), 0, H - 1);
  const w = {
    seed,
    N,
    L,
    X,
    Y,
    id,
    t: 0,
    rand: seed ^ 731,
    sea: 0,
    bolt: -1,
    flash: 0,
    flowing: true,
    events: {
      rain: 0,
      melt: 0,
      evap: 0,
      fire: 0,
      lightning: 0,
      pollen: 0,
      feed: 0,
      drink: 0,
      dive: 0,
    },
  };
  w.random = () => {
    w.rand = (Math.imul(w.rand, 1664525) + 1013904223) >>> 0;
    return w.rand / 4294967296;
  };
  for (const k of "h rock soil snow water temp tree grass bloom fruit fuel heat fire ash mud print track dust rain fx fy wx wy lift slopeX slopeY smoke smell lava salt".split(
    " ",
  ))
    w[k] = new Float32Array(L);
  w.home = new Int16Array(L); // exact signed distance on all supported maps
  Object.assign(w, {
    H,
    noise: noiseField(seed),
    burning: [],
    active: Uint32Array.from({ length: L }, (_, i) => i),
  });
  for (const name of ["basalt", "basin", "nutrient", "algae", "remains"])
    w[name] = new Float32Array(L);
  // Bounded direct-mapped cache. A miss regenerates the exact ordered neighbours.
  const cache=new Array(L<=8192?8192:16384),mask=cache.length-1
  function near(i){
    const key=i&mask
    let hit=cache[key]
    if(hit?.i===i)return hit
    let valid=j=>j>=0&&j<L&&abs(X(j)-X(i))<=1
    let adj=[i-1,i+1,i-N,i+N].filter(valid)
    return cache[key]={i,adj,around:adj.concat([i-N-1,i-N+1,i+N-1,i+N+1].filter(valid))}
  }
  w.adj=i=>near(i).adj
  w.around=i=>near(i).around
  w.map = map;
  w.spawn = map.spawn;
  w.sy = Y(map.spawn[0]);
  const sy = w.sy,
    river = new Int32Array(H).fill(X(map.spawn[1]));
  w.bed = new Float32Array(L);
  w.vent = map.H.reduce((a, z, i) => (z > map.H[a] ? i : a), 0);
  w.radius = 9;
  const best = new Float32Array(H).fill(Infinity);
  for (let i = 0; i < L; i++) {
    const b = map.B[i],
      x = X(i),
      y = Y(i),
      wet = b === 12;
    if (wet && !map.sea[i] && abs(x - X(map.spawn[1])) < best[y]) {
      river[y] = x;
      best[y] = abs(x - X(map.spawn[1]));
    }
    w.salt[i] = r();
    w.water[i] = w.bed[i] = wet ? map.D[i] : 0;
    w.h[i] = 0.55 * map.elevation[i];
    w.rock[i] = +[3, 4, 6, 7, 9].includes(b);
    if (!wet && w.rock[i]) mountain(w, x, y, i); // geothermal mask only
    w.algae[i] = wet && !map.sea[i] ? 0.55 : 0;
    w.snow[i] = b === 6 ? 0.66 : 0;
    w.soil[i] = clamp(map.U[i] * 0.7, 0.09, 0.88);
    w.grass[i] = wet || w.rock[i] ? 0 : clamp(0.45 + 0.53 * w.soil[i]);
    w.tree[i] = canopy[i] ? (b === 5 ? 1 : 2) : 0;
    w.fuel[i] = w.tree[i] ? 1 : w.grass[i];
    w.fruit[i] = w.tree[i] === 2 ? r() * 0.7 : 0;
    w.bloom[i] = !w.tree[i] && w.grass[i] && r() < 0.19 ? 0.4 + r() * 0.5 : 0;
  }
  const axis = (w.axis = (y) => river[clamp(round(y), 0, H - 1)]);
  for (let i = 0; i < L; i++)
    w.home[i] = w.bed[i] ? -1 : abs(X(i) - axis(Y(i)));
  w.springs = map.falls.slice(0, 2).map(([x, y]) => id(x, y));
  while (w.springs.length < 2) w.springs.push(map.spawn[1]);
  w.sea = L * 0.56;
  for (let i = 0; i < L; i++) {
    let x = X(i),
      y = Y(i);
    w.slopeX[i] = (w.h[id(x + 1, y)] - w.h[id(x - 1, y)]) * 0.5;
    w.slopeY[i] = (w.h[id(x, y + 1)] - w.h[id(x, y - 1)]) * 0.5;
  }
  // Stratigraphy pass after terrain. Surviving foundations follow the contour.
  w.sites = [];
  for (let y = sy + 4; y < H - 5; y += 9 + floor(r() * 6)) {
    let side = w.sites.length && r() > 0.45 ? 1 : -1,
      bank = round(axis(y));
    while (bank > 1 && bank < N - 2 && w.home[id(bank, y)] < 0.25) bank += side;
    let run = [];
    for (let x = bank; x > 1 && x < N - 2 && run.length < 6; x += side) {
      let j = id(x, y);
      if (
        w.rock[j] ||
        w.home[j] < 0 ||
        w.soil[j] < 0.13 ||
        (run.length && abs(w.h[j] - w.h[run.at(-1)]) > 0.85)
      )
        break;
      run.push(j);
    }
    if (run.length >= 2) {
      let datum = w.h[run[0]] + 0.16;
      for (let i of run) {
        w.tree[i] = 0;
        w.grass[i] *= 0.45;
        w.fuel[i] = w.grass[i];
      }
      w.sites.push({
        run,
        datum,
        side,
        y,
        age: r(),
        repaired: w.sites.length === 0,
      });
    }
  }
  w.particles = [];
  w.life = [];
  w.weather = 0;
  return w;
}
export function year(w) {
  let f = (w.t * ecoStride / (stepsPerDay * seasonDays * 4)) % 1,
    day = cos(TAU * (w.t * ecoStride / stepsPerDay - 0.25)),
    sun = sin(TAU * (f - 0.12));
  return { f, day, sun, season: floor(4 * f), base: 12 + sun * 18 + day * 5 };
}
export function wind(w, i, z) {
  const a = clamp(z / 6),
    v = ((z + 0.16) / 1.16) ** 0.23;
  const x = w.wx[i],
    y = w.wy[i],
    j = w.jet;
  return [
    (x * (1 - a) + j[0] * a) * v,
    (y * (1 - a) + j[1] * a) * v,
    w.lift[i] * (1 - a * 0.47) + a * 0.18 * sin(w.t * 0.12 + i * 0.013),
  ];
}
export function weather(w,climate) {
  const {
    L,
    N,
    X,
    Y,
    id,
    h,
    slopeX,
    slopeY,
    soil,
    water,
    tree,
    fuel,
    lava,
    heat,
    snow,
    t,
  } = w;
  const { base, sun, day } = year(w),
    a = (w.seed % 317) + t * 0.004 + sin(t * 0.019) * 0.58;
  const wx = cos(a),
    wy = sin(a),
    v = 0.77 + 0.35 * sin(t * 0.036 + N);
  w.jet = [cos(a + 0.68) * 1.75, sin(a + 0.68) * 1.75];
  w.geothermal = clamp(
    0.25 + 0.78 * cos(t * 0.021 + (w.seed % 61)) + 0.27 * sin(t * 0.046),
  );
  // Interior tiles share the same two integer upwind offsets.
  const upStep=round(-2*wx)+N*round(-2*wy)
  const wakeStep=round(-5*wx)+N*round(-5*wy)
  const sunHeat=climate?6*climate.B.sun:0
  const lastRow=L/N-5,driftX=t*wx*.63,driftY=t*wy*.63
  for(let k=0;k<w.active.length;k++){
    const i=w.active[k]
    const x = X(i),
      y = Y(i),
      sx = slopeX[i],
      sy = slopeY[i],
      s = Math.sqrt(sx*sx + sy*sy) + 0.05;
    const inside=x>=5&&x<N-5&&y>=5&&y<lastRow;
    const up = inside?i+upStep:id(x - wx * 2, y - wy * 2),
      shade = clamp(0.32 * (h[up] - h[i]) + 0.42 * (tree[up] ? fuel[up] : 0));
    const eddy = w.noise(
      0.047 * (x - driftX),
      0.047 * (y - driftY),
    );
    const wave = 0.5 + 0.5 * cos(t * 0.149 - x * 0.17 - y * 0.09);
    const square = wave * wave, gust = square * square * (1 + eddy);
    const wake = clamp((h[inside?i+wakeStep:id(x - wx * 5, y - wy * 5)] - h[i]) * 0.24);
    const downdraft = clamp(w.rain[i] * 16);
    const drag = (1 - 0.72 * shade) * (1 - 0.64 * (tree[i] ? fuel[i] : 0));
    const across = (wx * sx + wy * sy) / s,
      thermal =
        clamp((base + 3 - 1.42 * h[i]) / 40) * (1 - soil[i]) * (1 - shade);
    const slope = 0.53 * day * min(s, 1),
      turb = (0.29 + 0.85 * wake) * eddy;
    w.wx[i] =
      (wx * (v + gust) * (1 - 1.2 * wake) -
        (0.63 * across * sx) / s +
        (slope * sx) / s +
        turb) *
      drag;
    w.wy[i] =
      (wy * (v + gust) * (1 - 1.2 * wake) -
        (0.63 * across * sy) / s +
        (slope * sy) / s -
        turb) *
      drag;
    w.lift[i] = clamp(
      across * 0.65 * min(1, s) +
        thermal -
        downdraft -
        wake * 0.55 +
        1.1 * heat[i] +
        lava[i] * w.geothermal,
      -1,
      2,
    );
    w.temp[i] =
      base +
      9 * (w.map.T[i] - 0.45) -
      1.05 * h[i] -
      3.4 * shade -
      2 * snow[i] +
      (1 - soil[i]) * max(0, sun) * 9 +
      lava[i] * w.geothermal * 90;
    // Read back the rounded weather value before applying valley heat.
    if(climate&&!climate.sea[i])w.temp[i]=.55*w.temp[i]+.45*(climate.temp[i]*32+sunHeat)
  }
}
export function ecology(w) {
  const {
    N,
    L,
    X,
    Y,
    h,
    water,
    soil,
    snow,
    temp,
    fuel,
    tree,
    grass,
    heat,
    fire,
    events: e,
  } = w;
  const next = (w.next ??= new Float32Array(L)),
    summer = max(0, year(w).sun);
  // Fire is stable during the heat pass, including after player ignitions.
  // Every ignition is registered by stock.flame. Quenching may leave
  // stale entries until settlement, so still test their actual intensity.
  const flames=w.burning.some(i=>fire[i]>0)
  const ventX=X(w.vent),ventY=Y(w.vent)
  for(let k=0;k<w.active.length;k++){
    const i=w.active[k]
    const vx=X(i)-ventX,vy=Y(i)-ventY
    const v=abs(vx)>w.radius||abs(vy)>w.radius?1:hypot(vx,vy)/w.radius;
    const geo =
      w.geothermal * clamp((0.96 - v) * 4) * (0.93 + 0.24 * w.salt[i]);
    let sunlight =
      summer * max(0, (temp[i] - 27) / 12) * max(0, 1 - 5 * soil[i]);
    let influx = 0;
    if(flames)for (let j of w.adj(i)) {
      if(!fire[j])continue
      let push = w.wx[j] * (X(i) - X(j)) + w.wy[j] * (Y(i) - Y(j));
      influx +=
        fire[j] *
        clamp(0.054 + 0.083 * push + 0.018 * (h[i] - h[j]), 0.012, 0.47);
    }
    const lightning = w.flash === 2 && w.bolt === i ? 1.38 : 0;
    let cooling =
      soil[i] * 0.072 + water[i] * 0.5 + snow[i] * 0.5 + w.rain[i] * 2;
    next[i] = clamp(
      heat[i] * 0.9 +
        0.27 * geo +
        0.25 * w.lava[i] * w.geothermal +
        0.067 *
          sunlight *
          (0.4 + 0.85 * w.salt[i]) *
          clamp(0.85 - w.slopeY[i] * 0.39, 0.4, 1.25) +
        lightning +
        influx +
        0.17 * fire[i] -
        cooling,
      0,
      1.6,
    );
  }
  const epoch=landAt(w.t),q=w.schedule
  w.burning.length = 0;
  for(let k=0;k<w.active.length;k++){
    const i=w.active[k]
    if(q){
      const gap=epoch-q.last[i]
      if(gap<1)throw Error('duplicate ecological settlement')
      q.stats.maxGap=max(q.stats.maxGap,gap)
      if(gap>1)q.stats.catchup+=gap-1
      q.last[i]=epoch
    }
    const previous=w.mat?auxiliary(w,i):0
    const warm=clamp((temp[i]+2)/18)
    heat[i] = next[i];
    let decayed=0
    const burn = heat[i] > (fire[i] ? 0.43 : 0.87) &&
      (w.env ? !w.env.ignition(i) :
        fuel[i] > .025 && soil[i] < .32 && water[i] < .04 && snow[i] < .04);
    if (burn) {
      w.stock.flame(i,min(1,heat[i]));
    } else {
      if(fire[i])w.stock.flame(i,0);
      let growth =
        warm *
        clamp((soil[i] - 0.09) * 3) *
        (water[i] < 0.14 ? 1 : 0);
      if(w.mat)decayed=w.mat.step(i,1,growth,warm,summer)
      else fuel[i] = min(
        tree[i] ? 1 : grass[i],
        fuel[i] + growth * (tree[i] ? 0.0015 : 0.005) * (1 + 2 * w.nutrient[i]),
      );
      w.ash[i] = max(0, w.ash[i] - 0.006 * growth);
      if (!tree[i] && grass[i] && w.salt[i] > 0.76)
        w.bloom[i] = clamp(
          w.bloom[i] + growth * 0.008 - 0.001 - summer * 0.002,
        );
      w.fruit[i] = clamp(w.fruit[i] - 0.0006 + w.dust[i] * growth * 0.013);
    }
    w.nutrient[i] *= 0.997;
    if (w.remains[i] > 0) {
      let rot = min(w.remains[i], 0.009 + 0.013 * warm);
      w.remains[i] -= rot;
      w.nutrient[i] += rot;
    }
    if (water[i] > 0.1)
      w.algae[i] = clamp(
        w.algae[i] +
          0.002 * clamp((temp[i] + 5) / 15) * (1 + w.nutrient[i]) -
          0.00045,
      );
    w.smell[i] *= 0.94;
    w.mud[i] *= 0.985;
    w.print[i] *= 0.987;
    w.dust[i] *= 0.995;
    if(w.mat)w.mat.renew(auxiliary(w,i)-previous-decayed)
  }
}

// Slow state only. A held climate approximates unobserved intervals. No
// historical fire, water transfers, RNG draws or animal actions are replayed.
// Background batches share the same integer age. Preserve Math.pow
// rounding at every exponent, including the first catch-up after loading.
const decay=base=>Float64Array.from({length:257},(_,n)=>base**n)
const nutrientDecay=decay(.997),dustDecay=decay(.995),smellDecay=decay(.94),mudDecay=decay(.985),printDecay=decay(.987)
function auxiliary(w,i){return w.dust[i]+w.remains[i]+w.fruit[i]+w.algae[i]+w.bloom[i]+w.nutrient[i]}
export function catchUp(w,i,n,summer){
 const previous=w.mat?auxiliary(w,i):0
 if(n<1)return
 const tree=w.tree[i],grass=w.grass[i],warm=clamp((w.temp[i]+2)/18)
 const g=w.water[i]<.14?warm*clamp((w.soil[i]-.09)*3):0
 const speed=g*(tree?.0015:.005),cap=tree?1:grass
 let nutrient=w.nutrient[i],r=w.remains[i],fuel=w.fuel[i],k=n
 while(k&&r>0){
  fuel=min(cap,fuel+speed*(1+2*nutrient))
  const rot=min(r,.009+.013*warm)
  r-=rot;nutrient=nutrient*.997+rot;k--
 }
 const p=nutrientDecay[k]??.997**k
 if(!w.mat)w.fuel[i]=min(cap,fuel+speed*(k+2*nutrient*(1-p)/.003))
 w.nutrient[i]=nutrient*p;w.remains[i]=r
 if(w.mat&&w.water[i]>.1){
  const uptake=min(w.nutrient[i],max(0,1-w.algae[i]),n*.001*warm)
  w.nutrient[i]-=uptake;w.algae[i]+=uptake
  w.mass.uptake=(w.mass.uptake||0)+uptake
 }
 w.ash[i]=max(0,w.ash[i]-.006*g*n)
 if(!tree&&grass&&w.salt[i]>.76)w.bloom[i]=clamp(w.bloom[i]+n*(g*.008-.001-summer*.002))
 const d=dustDecay[n]??.995**n
 w.fruit[i]=clamp(w.fruit[i]-.0006*n+w.dust[i]*g*.013*(1-d)/.005)
 if(w.water[i]>.1)w.algae[i]=clamp(w.algae[i]+n*(.002*clamp((w.temp[i]+5)/15)*(1+w.nutrient[i])-.00045))
 w.smell[i]*=smellDecay[n]??.94**n;w.mud[i]*=mudDecay[n]??.985**n;w.print[i]*=printDecay[n]??.987**n;w.dust[i]*=d
 if(w.mat){w.mat.renew(auxiliary(w,i)-previous);w.mat.step(i,n,g,warm,summer)
  // Transfer surplus algae to the existing aquatic food pool after accounting
  // external production. Use the actual stored increment even on float32 maps.
  if(w.water[i]>.2&&w.algae[i]>.45&&w.aquaticFood[i]<.18){
   const before=w.aquaticFood[i]
   w.aquaticFood[i]+=min(.18-before,w.algae[i]-.45,n*.00014*warm)
   w.algae[i]-=w.aquaticFood[i]-before
  }
 }
}
