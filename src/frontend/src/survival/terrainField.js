import terrainData from "../data/survivalTerrain.json";
import { shoreMaterial } from "../game/textures/survivalShoreArt.ts";
import { SIZE, clamp, easeOut } from "./config.js";
import { FRINGE_DEPTH, fringeAt } from "./terrainPatterns.js";

const { edgeDirs } = terrainData;

export function createTerrainField({
  texCache,
  cached,
  makeCanvas,
  px,
  containsTile,
  terrainTile,
  biomeAt,
  iceFishingSpotAt,
}) {
  const foliage = new Map();
  const edgeCache = new Map();
  const foliageKey = (tx, ty) => (ty + 1100) * 4096 + tx + 1100;

  function foliageKick(tx, ty, velocity, pressureOnly = false) {
    const key = foliageKey(tx, ty);
    let f = foliage.get(key);
    if (!f) {
      f = { x: 0, v: 0, press: 0 };
      foliage.set(key, f);
    }
    // Livestock press the meadow without moving pre-existing tufts.
    if (!pressureOnly) f.v += velocity;
    f.press = Math.min(1, f.press + Math.abs(velocity) / 18);
  }

  function stepFoliage(dt) {
    if (!foliage.size) return;
    const recovery = Math.exp(-2.4 * dt);
    const steps = dt > 0.03 ? 2 : 1;
    const h = dt / steps;
    for (const [key, f] of foliage) {
      for (let i = 0; i < steps; i++) {
        f.v += (-95 * f.x - 8.5 * f.v) * h;
        f.x += f.v * h;
      }
      f.x = clamp(f.x, -5, 5);
      f.press *= recovery;
      if (f.press < 0.02 && Math.abs(f.x) < 0.03 && Math.abs(f.v) < 0.08)
        foliage.delete(key);
    }
  }

  function kickFoliageInRadius(
    wx,
    wy,
    radius,
    cyOff,
    yScale,
    velocityFn,
    pressureOnly = false,
  ) {
    const tx0 = Math.floor((wx - radius) / SIZE);
    const tx1 = Math.floor((wx + radius) / SIZE);
    const ty0 = Math.floor((wy - radius) / SIZE);
    const ty1 = Math.floor((wy + radius) / SIZE);
    for (let ty = ty0; ty <= ty1; ty++) {
      const cy = (ty * SIZE + cyOff - wy) * yScale;
      for (let tx = tx0; tx <= tx1; tx++) {
        const cx = tx * SIZE + 8 - wx;
        const d = Math.hypot(cx, cy);
        if (d < radius) foliageKick(tx, ty, velocityFn(cx, d), pressureOnly);
      }
    }
  }

  const foliageAround = (
    wx,
    wy,
    speed,
    dt,
    radius = 15,
    pressureOnly = false,
  ) =>
    kickFoliageInRadius(
      wx,
      wy,
      radius,
      10,
      1.2,
      (cx, d) =>
        (cx >= 0 ? 1 : -1) * (1 - d / radius) * Math.min(speed, 90) * 3.6 * dt,
      pressureOnly,
    );

  const shockFoliage = (wx, wy, power, radius) =>
    kickFoliageInRadius(
      wx,
      wy,
      radius,
      8,
      1,
      (cx, d) => (cx >= 0 ? 1 : -1) * easeOut(1 - d / radius) * power * 34,
    );

  function edgeInfo(tx, ty, land, type) {
    const key = foliageKey(tx, ty);
    let e = edgeCache.get(key);
    if (e) return e;
    if (edgeCache.size > 24000) edgeCache.clear();
    e = {
      dith: [null, null, null, null],
      water: 0,
      diagonal: 0,
      ice: 0,
      open: 0,
    };
    for (let i = 0; i < 4; i++) {
      const nx = tx + edgeDirs[i][0];
      const ny = ty + edgeDirs[i][1];
      if (!containsTile(nx, ny)) continue;
      e.open |= 1 << i;
      const tile = terrainTile(nx, ny);
      if (tile === 5) {
        e.water |= 1 << i;
        continue;
      }
      const biome = biomeAt(nx, ny);
      if (
        type === 5 &&
        ((tile === 4 && iceFishingSpotAt({ x: nx, y: ny })) ||
          shoreMaterial(biome, tile) === "ice")
      ) {
        e.ice |= 1 << i;
      }
      if (biome?.land && biome.land !== land) e.dith[i] = biome.land;
    }
    if (type !== 5) {
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4;
        if (e.water & ((1 << side) | (1 << next))) continue;
        const nx = tx + edgeDirs[side][0] + edgeDirs[next][0];
        const ny = ty + edgeDirs[side][1] + edgeDirs[next][1];
        if (containsTile(nx, ny) && terrainTile(nx, ny) === 5)
          e.diagonal |= 1 << side;
      }
    }
    edgeCache.set(key, e);
    return e;
  }

  // Blue-noise fringe of the neighbouring biome colour, thinning over four pixels from a tile side.
  const edgeDither = (color, side) =>
    cached(texCache, `e|${color}|${side}`, () => {
      const c = makeCanvas(16, 16);
      const g = c.getContext("2d");
      for (let d = 0; d < FRINGE_DEPTH; d++) {
        for (let a = 0; a < 16; a++) {
          const x = side === 1 ? 15 - d : side === 3 ? d : a;
          const y = side === 0 ? d : side === 2 ? 15 - d : a;
          if (fringeAt(x, y, d)) px(g, color, x, y);
        }
      }
      return c;
    });

  return {
    foliageKick,
    stepFoliage,
    foliageAround,
    shockFoliage,
    getFoliage: (tx, ty) => foliage.get(foliageKey(tx, ty)),
    clearFoliage: () => foliage.clear(),
    edgeInfo,
    edgeDither,
    clearEdgeCache: () => edgeCache.clear(),
    invalidateEdge: (tx, ty) => edgeCache.delete(foliageKey(tx, ty)),
  };
}
