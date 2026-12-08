// Turns knowledge.json into Solar System bodies and moves them in time.
// Planets hold documents as moons; commits form the belt; cited GitHub
// repositories fly on comet orbits.
import { heliocentric, orbitPath, seededRandom, toWorld } from "./orbits.js";

export const SUN_RADIUS = 34;
const planetRadius = (diameterKm) => 4 + 3.2 * Math.log2(1 + diameterKm / 2000);
const moonRadius = (lines) => Math.min(6, 1.6 + Math.sqrt(lines) / 8);

function moonsFor(planet, items, size) {
  const sorted = [...items].sort((a, b) => b.lines - a.lines);
  const base = planet.radius * (planet.cfg.ring?.outer ?? 1.15) + 9;
  return sorted.map((item, k) => ({
    kind: item.fileCount === undefined ? "doc" : "module",
    id: item.id,
    item,
    parent: planet,
    radius: size(item),
    orbit: base + k * 7.5,
    phase: seededRandom(item.id)() * Math.PI * 2,
    speed: 0.9 / Math.sqrt(1 + k),
    pos: { x: 0, y: 0, z: 0 },
  }));
}

function asteroid(commit, rank, total, belt) {
  const rnd = seededRandom(commit.hash);
  const el = {
    a: belt.inner + rnd() * (belt.outer - belt.inner),
    e: rnd() * 0.12,
    i: (rnd() - 0.5) * 14,
    L: rnd() * 360,
    peri: rnd() * 360,
    node: rnd() * 360,
  };
  return {
    kind: "commit",
    id: commit.hash,
    item: commit,
    el,
    radius: 1 + Math.min(2.6, Math.log2(1 + commit.fileCount) / 2.5),
    glow: 1 - rank / total,
    pos: { x: 0, y: 0, z: 0 },
  };
}

function comet(repo) {
  const rnd = seededRandom(repo.fullName);
  const stars = repo.meta?.stars ?? 0;
  const el = { a: 16 + rnd() * 16, e: 0.55 + rnd() * 0.3, i: 6 + rnd() * 34, L: rnd() * 360, peri: rnd() * 360, node: rnd() * 360 };
  return {
    kind: "repo",
    id: repo.fullName,
    item: repo,
    el,
    radius: 1.8 + Math.min(3, Math.log10(1 + stars) / 1.6),
    tail: 18 + Math.log10(1 + stars) * 14,
    path: orbitPath(el, 200).map(toWorld),
    pos: { x: 0, y: 0, z: 0 },
  };
}

export function buildSystem(knowledge) {
  const { config, docs, modules, commits, comets } = knowledge;
  const sun = {
    kind: "sun",
    id: "sun",
    cfg: config.sun,
    radius: SUN_RADIUS,
    docs: docs.filter((d) => d.body === "sun"),
    pos: { x: 0, y: 0, z: 0 },
  };
  const planets = config.planets.map((cfg) => {
    const planet = {
      kind: "planet",
      id: cfg.id,
      cfg,
      radius: planetRadius(cfg.facts.diameterKm),
      docs: docs.filter((d) => d.body === cfg.id),
      path: orbitPath(cfg.elements).map(toWorld),
      pos: { x: 0, y: 0, z: 0 },
      moons: [],
    };
    planet.moons = cfg.source
      ? moonsFor(planet, modules, (m) => Math.min(6, 1.8 + Math.sqrt(m.lines) / 32))
      : moonsFor(planet, planet.docs, (d) => moonRadius(d.lines));
    return planet;
  });
  const belt = commits.map((c, k) => asteroid(c, k, commits.length, config.belt));
  const repos = comets.map(comet);
  const moons = planets.flatMap((p) => p.moons);
  const all = [sun, ...planets, ...moons, ...belt, ...repos];
  const byId = new Map(all.map((b) => [b.id, b]));
  // Sun documents have no moon; links to them end at the Sun.
  const anchor = new Map(docs.map((d) => [d.id, byId.get(d.id) ?? sun]));
  return { sun, planets, moons, belt, repos, all, byId, anchor, spread: new Map() };
}

/** Moves every body to `days` since J2000. `seconds` drives moon rotation. */
export function updateSystem(system, days, seconds, focusId) {
  for (const p of system.planets) {
    Object.assign(p.pos, toWorld(heliocentric(p.cfg.elements, days)));
    // Moons of the focused planet spread out to full size; others stay tucked in.
    const goal = p.id === focusId ? 1 : 0.32;
    const s = (system.spread.get(p.id) ?? goal) + (goal - (system.spread.get(p.id) ?? goal)) * 0.08;
    system.spread.set(p.id, s);
    for (const m of p.moons) {
      const r = p.radius + (m.orbit - p.radius) * s;
      const a = m.phase + seconds * m.speed * 0.35;
      m.pos.x = p.pos.x + Math.cos(a) * r;
      m.pos.y = p.pos.y + Math.sin(a) * r;
      m.pos.z = p.pos.z + Math.sin(a * 0.5 + m.phase) * r * 0.08;
      m.expanded = s > 0.6;
    }
  }
  for (const b of system.belt) Object.assign(b.pos, toWorld(heliocentric(b.el, days)));
  for (const c of system.repos) Object.assign(c.pos, toWorld(heliocentric(c.el, days)));
}
