import {batches,landAt,wakeFlags} from '../rhythm.js'
// Sample a moving neighbourhood around each animal, plus an independent
// sweep for vegetation and resources. Camera motion never schedules work.
export function blocks(w, actors, landscape=false) {
  const used = w.tiles ??= new Uint8Array(w.L)
  const cells = w.indices ??= new Uint32Array(w.L)
  let n = 0
  used.fill(0)
  function mark(x,y,r){
    const left=Math.max(0,Math.round(x)-r),right=Math.min(w.N-1,Math.round(x)+r)
    const end=Math.min(w.H-1,Math.round(y)+r)
    for(let row=Math.max(0,Math.round(y)-r);row<=end;row++){
      for(let i=row*w.N+left;i<=row*w.N+right;i++)if(!used[i]){
        used[i]=1
        cells[n++]=i
      }
    }
  }
  for(let i=landscape?(landAt(w.t)-1)%batches:w.t%batches;i<w.L;i+=batches){used[i]=1;cells[n++]=i}
  for(const a of actors)mark(a.x,a.y,6)
  // Full neighbourhood on each landscape pass. Between passes keep occupied
  // cells and their immediate ring current; pending hazards retain full coverage.
  const full=landscape||w.burning.length||w.flash
  for(const a of w.life)mark(a.x,a.y,full||a.egg||a.due||w.schedule.pending.has(w.id(a.x,a.y))?3:1)
  for(const a of w.community.animals)mark(a.x,a.y,full||a.egg||a.pregnant||w.schedule.pending.has(w.id(a.x,a.y))?2:1)
  for(const i of w.burning)mark(w.X(i),w.Y(i),1)
  mark(w.X(w.vent),w.Y(w.vent),w.radius)
  if(landscape){
    const {pending,stats}=w.schedule
    for(const [i,mask] of pending){
      if(used[i])stats.hotOverlap++
      mark(w.X(i),w.Y(i),mask&(wakeFlags.ignite|wakeFlags.breach|wakeFlags.bolt)?1:0)
      stats.served++
    }
    pending.clear()
  }
  w.landCount=n
  // Weather extras are a suffix. They must not force another growth update.
  if(landscape)for(let i=w.t%batches;i<w.L;i+=batches)if(!used[i]){used[i]=1;cells[n++]=i}
  w.active=cells.subarray(0,n)
}
// A breached rim, eroded radial spurs and a branching, downslope lava bed.
export function mountain(w, x, y, i) {
  const dx = x - w.X(w.vent),
    dy = y - w.Y(w.vent),
    r = Math.hypot(dx, dy) / w.radius;
  if (r > 1.35) return 0;
  const a = Math.atan2(dy, dx),
    n = w.noise(x * 0.091, y * 0.091),
    s = w.seed % 19;
  const rib = Math.cos(9 * a + s + 0.7 * n) + 0.5 * Math.sin(14 * a + n);
  const d = r * (1 + 0.064 * rib + 0.085 * n);
  const path = Math.min(
    Math.abs(dx - 2 * Math.sin(dy * 0.29) - 0.26 * dy),
    Math.abs(dx + 0.52 * dy + 1.5 * Math.cos(0.32 * dy)),
  );
  const gully = dy < 0 ? Math.max(0, 1 - path / (1.6 + 0.7 * (1 - r))) : 0;
  const flank = 19 * Math.max(0, 1 - (d - 0.235) / 0.87) ** 1.48;
  const rim = 19 + 1.1 * rib + n;
  const caldera = 12 + 7 * Math.min(1, Math.max(0, (d - 0.14) / 0.102));
  const elevation = Math.max(
    0,
    Math.min(flank, rim, caldera) - gully * 2.6 + Math.max(0, 1 - r) * n,
  );
  w.basin[i] = d < 0.18 ? 1 : 0;
  w.lava[i] = w.basin[i]
    ? 1
    : gully > 0.2 && r < 0.88
      ? Math.max(0, 1 - r) * 0.87
      : 0;
  w.basalt[i] = elevation > 1.25 ? 1 : 0;
  return elevation;
}
