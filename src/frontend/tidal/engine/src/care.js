import { adult, stageOf, ramp } from "./stage.js";
import { needs as dependence } from "./learning.js";
export { dependence };
const { hypot, min, max } = Math;
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
// Local family bonds. No stored target or itinerary. Recompute every tick.
export function bonds(w) {
  const links = new Map(),
    byID = new Map(w.life.map((a) => [a.uid, a]));
  // Mated swallows and wolves can maintain contact before parturition.
  for (const p of w.life)
    if (p.due && (p.k === 3 || p.k === 4)) {
      const mate = byID.get(p.mate);
      if (
        mate &&
        !mate.dead &&
        dist(p, mate) < 14 &&
        mate.energy > 0.41 &&
        !links.has(mate)
      )
        links.set(mate, { to: p, need: 0.43, score: 0.32, pair: true });
    }
  for (const c of w.life) {
    const need = dependence(c);
    if (!need) continue;
    const family = [byID.get(c.mother)];
    if (c.k === 3 || c.k === 4) family.push(byID.get(c.father));
    if (c.k === 3)
      family.push(
        ...w.life.filter(
          (a) =>
            a.k === 3 &&
            a.age >= adult[3] &&
            !dependence(a) &&
            (a.pack === c.pack || !c.pack) &&
            dist(a, c) < (c.pack ? 12 : 4) &&
            a.energy > 0.48 &&
            (a.hunger || 0) < 0.88,
        ),
      );
    for (const p of new Set(family)) {
      if (!p || p.dead || p.k !== c.k || p === c) continue;
      const d = dist(p, c);
      if (d > (c.k === 4 ? 36 : 17)) continue;
      const strength =
        need *
        (0.4 + min(1, c.hunger * 4 + max(0, 0.68 - c.energy) * 3)) *
        (p.uid === c.mother ? 1 : c.k === 3 ? 0.72 : 1);
      if (!links.has(c) || links.get(c).score < strength / (1 + d))
        links.set(c, { to: p, score: strength / (1 + d), need, child: true });
      if (p.energy > 0.38 && (!links.has(p) || links.get(p).score < strength))
        links.set(p, { to: c, score: strength, need });
    }
  }
  return links;
}
export function pull(link, x, y) {
  if (!link) return 0;
  const { to, need, child, score } = link,
    d = hypot(to.x - x, to.y - y);
  if (to.action === "hide" && !child) return -score * max(0, d - 3);
  if (link.pair) return -0.85 * max(0, d - 2);
  const space = to.k === 4 ? 0.74 : to.k === 1 ? 1.35 : 1.15;
  return (
    -(child ? need * 2.3 : score * 2.9) * max(0, d - space) -
    need * 1.4 * max(0, space - 0.16 - d)
  );
}
export function exchange(w, links) {
  const busy = new Set();
  const rank = ([p, l]) => {
    const c = l.to;
    const reserve = p.energy - 0.24 * (p.hunger || 0);
    const recent = max(0, 1 - (w.t - (p.gaveAt ?? -100)) / 30);
    return (
      reserve +
      (p.k === 3 && p.uid !== c.mother && p.uid !== c.father
        ? 0.18 * (p.affinity || 0) - 0.06
        : 0) -
      0.48 * recent -
      0.24 * dist(p, c) +
      (c.k === 3 && c.mother === p.uid
        ? 0.3 * (1 - ramp(c.age, 0, adult[3] * 0.36))
        : 0)
    );
  };
  const offers = [...links].filter(([, l]) => !l.child && !l.pair);
  offers.sort((a, b) => rank(b) - rank(a));
  for (const [p, l] of offers) {
    const c = l.to;
    if (
      l.child ||
      busy.has(c) ||
      busy.has(p) ||
      c.dead || c.egg ||
      p.dead ||
      p.energy < 0.38 ||
      (p.k === 3 && p.hunger > 0.94) ||
      (c.hunger < (stageOf(c) === "nest" ? 0.052 : 0.095) && c.energy > 0.58) ||
      p.action === "flee" ||
      c.action === "flee" ||
      p.careUntil > w.t ||
      c.careUntil > w.t ||
      dist(p, c) > 1.48 ||
      Math.abs(w.h[w.id(p.x, p.y)] + p.z - w.h[w.id(c.x, c.y)] - c.z) > 1.6
    )
      continue;
    const milk =
      p.uid === c.mother &&
      p.k !== 4 &&
      !c.weaned;
    if (!milk && p.k === 0) continue;
    const amount = min(
      p.energy - 0.34,
      (stageOf(c) === "nest" ? 0.057 : 0.12) * l.need,
      1 - c.energy,
    );
    if (amount < 0.018) continue;
    p.energy -= amount;
    p.gaveAt = w.t;
    p.hunger += amount * 0.48;
    c.energy += amount * 0.88;
    c.hunger = max(0, c.hunger - amount * 1.55);
    for (const [a, b] of [
      [p, c],
      [c, p],
    ]) {
      a.dir = Math.atan2(b.y - a.y, b.x - a.x);
      a.careUntil = w.t + 4;
      a.speed = 0;
      a.action = a === p ? (milk ? "nurse" : "provision") : "receive";
      busy.add(a);
    }
    c.meals = (c.meals || 0) + 1;
    c.lastCarer = p.uid;
    w.events.care = (w.events.care || 0) + 1;
    w.log.push([w.t, p.action, p.k, p.uid, c.uid, p.x, p.y]);
    if (w.log.length > 128) w.log.shift();
  }
}
