// Each tuple: check interval (ticks), pair distance, min/max degrees,
// feeding radius, water radius, crowd limit, minimum stored energy.
export const rules = [
  [20, 4.5, -3, 33, 4, 16, 9, 0.63],
  [16, 5, -4, 32, 12, 3, 6, 0.63],
  null,
  [28, 5, -9, 29, 21, 23, 6, 0.64],
  [16, 5, -2, 34, 7, 22, 8, 0.58],
  [12, 4, 1, 31, 2, 1, 12, 0.56],
  [8, 4, 4, 35, 3, 18, 10, 0.55],
].map((r) => {
  if (!r) return null;
  const [interval, distance, low, high, forage, water, crowd, energy] = r;
  return { interval, distance, low, high, forage, water, crowd, energy };
});
export function suitable(w, a, animals = w.life) {
  const k = a.k,
    r = rules[k],
    i = w.id(a.x, a.y);
  if (
    !r ||
    a.energy < r.energy ||
    a.dead ||
    a.ready > w.t ||
    a.due ||
    a.action === "flee" ||
    w.temp[i] < r.low ||
    w.temp[i] > r.high
  )
    return false;
  if (
    w.fire[i] ||
    w.heat[i] > 0.4 ||
    w.around(i).some((j) => w.fire[j] || w.heat[j] > 0.6)
  )
    return false;
  if (
    (k === 5 && w.water[i] < 0.22) ||
    (k === 6 && w.rain[i] > 0.006) ||
    (k === 0 && (w.water[i] > 0.2 || w.snow[i] > 0.35))
  )
    return false;
  const near = (b, d) => !b.dead && Math.hypot(a.x - b.x, a.y - b.y) <= d;
  if (animals.filter((b) => b.k === k && near(b, r.distance)).length > r.crowd)
    return false;
  if (
    animals.some(
      (b) =>
        near(b, 3.5) &&
        ((k === 0 && b.k === 3) ||
          (k === 5 && b.k === 1) ||
          (k === 6 && b.k === 4)),
    )
  )
    return false;
  let food = animals.some(
    (b) =>
      near(b, r.forage) &&
      ((k === 3 && b.k === 0) ||
        (k === 1 && b.k === 5) ||
        (k === 4 && b.k === 6)),
  );
  let wet = false,
    nest = k !== 4;
  const x = w.X(i),
    y = w.Y(i),
    radius = Math.max(r.water, r.forage);
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const d = dx * dx + dy * dy,
        j = w.id(x + dx, y + dy);
      if (d <= r.water * r.water && w.water[j] > 0.13) wet = true;
      if (d <= r.forage * r.forage) {
        if (k === 4 && w.tree[j] && w.fuel[j] > 0.45) nest = true;
        if (
          (k === 0 && !w.tree[j] && w.fuel[j] > 0.32) ||
          (k === 5 && w.water[j] > 0.15 && w.algae[j] > 0.13) ||
          (k === 6 && w.bloom[j] > 0.18) ||
          (k === 4 && w.fruit[j] > 0.15)
        )
          food = true;
      }
      if (wet && food && nest) return true;
    }
  return false;
}

export function partners(animals,key='k'){
 const index=[]
 for(const a of animals)if(a.sex&&!a.dead&&a.independent)(index[a[key]]??=[]).push(a)
 return index
}
export function partner(w,group,a,ready){
 if(!group)return
 for(const b of group)if((b.x-a.x)**2+(b.y-a.y)**2<=256&&ready(w,b))return b
}
