import { insideStarterCamp } from "../survival/survivalBiomes.ts";
import { chunkHash } from "../survival/survivalNoise.ts";

export const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const around = (p) => steps.map(([x, y]) => ({ x: x + p.x, y: y + p.y }));
export function bearing(a, b, fine = true) {
  const rose = fine
    ? ["E", "SE", "S", "SW", "W", "NW", "N", "NE"]
    : ["E", "S", "W", "N"];
  return rose[
    (Math.round(
      (Math.atan2(b.y - a.y, b.x - a.x) * rose.length) / (2 * Math.PI),
    ) +
      rose.length) %
      rose.length
  ];
}

// Flood only walkable, four-connected cells. Rank the reachable frontier before writing clues.
function exposedTrail(bank, suitable) {
  const trail = [];
  let at = bank;
  while (trail.length < 3) {
    const next = around(at).filter(
      (p) =>
        !insideStarterCamp(p.x, p.y) &&
        gap(p, bank) > 0 &&
        suitable(p.x, p.y) &&
        !trail.some((q) => gap(p, q) === 0),
    );
    next.sort((a, b) => gap(b, bank) - gap(a, bank));
    if (!next.length) break;
    at = next[0];
    trail.push(at);
  }
  return trail;
}
export function surveySites(seed, camp, terrain, walk) {
  const queue = [camp];
  const seen = new Set();
  const candidates = [];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const n of around(p)) {
      const k = `${n.x},${n.y}`;
      if (seen.has(k) || gap(n, camp) > 42) continue;
      seen.add(k);
      if (!walk(n.x, n.y)) continue;
      queue.push(n);
      if (insideStarterCamp(n.x, n.y) || gap(n, camp) < 16) continue;
      const adj = around(n);
      const water = adj.find((t) => terrain(t.x, t.y) === 5);
      const rock = adj.some((t) => [6, 8, 9].includes(terrain(t.x, t.y)));
      candidates.push({
        ...n,
        water,
        rock,
        rank:
          (water ? 4 : 0) +
          (rock ? 2 : 0) +
          chunkHash(seed, n.x, n.y, 61) / 2 ** 32,
      });
    }
  }
  candidates.sort((a, b) => b.rank - a.rank);
  const sites = [];
  for (const p of candidates) {
    if (sites.some((s) => gap(s, p) < 7)) continue;
    const decoy = queue.find(
      (q) => gap(q, p) >= 3 && gap(q, p) < 5 && !insideStarterCamp(q.x, q.y),
    );
    if (!decoy) continue;
    const wet = exposedTrail(p, (x, y) => [5, 6, 8].includes(terrain(x, y)));
    const path = wet.length ? wet : exposedTrail(p, walk);
    sites.push({
      x: p.x,
      y: p.y,
      water: p.water ?? null,
      decoy,
      rock: p.rock,
      id: `scar-${p.x}-${p.y}`,
      rune: 1 + (chunkHash(seed, p.x, p.y, 42) % 3),
      window: chunkHash(seed, p.x, p.y, 37) % 3,
      path,
      tidal: wet.length > 0,
      terrain: p.water ? "lake bank" : p.rock ? "quarry shelf" : "open ridge",
    });
    if (sites.length === 8) break;
  }
  return sites;
}
export function compass(domain, p, terrain, wall = () => false) {
  const cells = [];
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      if (!dx && !dy) continue;
      const x = p.x + dx;
      const y = p.y + dy;
      const t = terrain(x, y);
      let mark = "";
      if (domain === "LeyLine" && [6, 8, 9].includes(t)) mark = "rock";
      if (domain === "Starlight" && t === 5) mark = "water";
      if (domain === "CloudQi" && t === 0) mark = "screen";
      if (
        domain === "Celestial" &&
        dy < 0 &&
        Math.abs(dx) <= -dy &&
        (t === 0 || wall(x, y))
      )
        mark = "shade";
      if (mark) cells.push({ x, y, mark });
    }
  const open = ["CloudQi", "Celestial"].includes(domain);
  const good = open ? !cells.length : !!cells.length;
  return {
    good,
    cells,
    reason: {
      LeyLine: good ? "Rock in reach" : "Missing rock",
      Starlight: good ? "Reflecting water" : "Missing water",
      Celestial: good ? "Open northern sky" : "Sun line blocked",
      CloudQi: good ? "Clear wind" : "Tall trees block wind",
    }[domain],
  };
}
export const windows = ["early light", "high sun", "late light"];
export function fieldHint(domain, lvl, p, site) {
  if (!site)
    return "Survey ground is not yet accessible. Open a route out of camp.";
  const dir = bearing(p, site, lvl >= 2);
  const d = gap(p, site);
  const range =
    d < 3 ? "underfoot" : d < 9 ? "strong" : d < 18 ? "faint" : "distant";
  const band =
    lvl >= 2
      ? `; ${Math.floor(d / 5) * 5}–${Math.floor(d / 5) * 5 + 4} paces`
      : "";
  const cue = {
    LeyLine: `Bead falls ${dir} · ${range}`,
    CloudQi: `Streamer trails ${dir}`,
    Celestial: `Track ${dir} at ${windows[site.window]}`,
    Starlight: `Search ${dir} after dark for ${site.rune} points`,
  };
  return cue[domain] + band + (lvl >= 3 ? ` · ${site.terrain}` : "");
}
