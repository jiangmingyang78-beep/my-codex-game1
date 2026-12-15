import type { GameData } from "@/core/dataTypes";
import { createRng } from "@/core/rng";
import type { WorldLayout } from "./worldLayout";
import { type Grid, at, tileIndex } from "./worldOverrides";
import { TILE, type WorldObject } from "./worldTypes";

export const tileCenter = (tile: number, size: number) => (tile + 0.5) * size;

function reserve(
  g: Grid,
  taken: Set<number>,
  cx: number,
  cy: number,
  r: number,
): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x >= 0 && y >= 0 && x < g.w && y < g.h) taken.add(at(g, x, y));
    }
  }
}

function placeNodes(
  data: GameData,
  g: Grid,
  taken: Set<number>,
  layout: WorldLayout,
): WorldObject[] {
  const rng = createRng(layout.seed);
  const size = data.tileSize;
  const out: WorldObject[] = [];
  for (const id of data.worldObjects.renewableWoodNodeIds) {
    const pt = layout.renewableWoodTiles[id];
    if (!pt) throw new Error(`Missing renewable wood tile for ${id}`);
    tileIndex(g, pt.x, pt.y);
    reserve(g, taken, pt.x, pt.y, 1);
    out.push({
      id,
      kind: "node",
      regionId: data.balance.starting.regionId,
      x: tileCenter(pt.x, size),
      y: tileCenter(pt.y, size),
      itemId: "wood",
      yield: 1,
      renewable: true,
    });
  }
  for (const { bounds, nodes, nodeArea } of layout.regions) {
    for (const plan of nodes ?? []) {
      if (!data.items.has(plan.itemId))
        throw new Error(`Unknown resource item ${plan.itemId}`);
      if (bounds.x1 - bounds.x0 <= 10 || bounds.y1 - bounds.y0 <= 10)
        throw new Error(`Resource area too small for ${bounds.id}`);
      for (let n = 1; n <= plan.count; n++) {
        for (let attempt = 0; attempt < 400; attempt++) {
          const x =
            bounds.x0 + 5 + Math.floor(rng() * (bounds.x1 - bounds.x0 - 10));
          const y =
            bounds.y0 + 5 + Math.floor(rng() * (bounds.y1 - bounds.y0 - 10));
          const index = at(g, x, y);
          const tile = g.tiles[index];
          if (tile !== TILE.snow && tile !== TILE.floor && tile !== TILE.bog)
            continue;
          if (taken.has(index)) continue;
          if (nodeArea?.minX !== undefined && x < nodeArea.minX) continue;
          if (plan.maxX !== undefined && x > plan.maxX) continue;
          if (nodeArea?.campDistance) {
            const d = Math.hypot(x - layout.campfire.x, y - layout.campfire.y);
            if (d < nodeArea.campDistance[0] || d > nodeArea.campDistance[1])
              continue;
          }
          reserve(g, taken, x, y, 1);
          out.push({
            id: `${plan.idPrefix}_${n}`,
            kind: "node",
            regionId: bounds.id,
            x: tileCenter(x, size),
            y: tileCenter(y, size),
            itemId: plan.itemId,
            yield: plan.yield,
            renewable: data.dawnRenewal.renewableItemIds.includes(plan.itemId),
          });
          break;
        }
      }
    }
  }
  return out;
}

function scatterTrees(g: Grid, taken: Set<number>, layout: WorldLayout): void {
  const rng = createRng(layout.seed ^ 0x7ee5);
  for (const { bounds: b, trees } of layout.regions) {
    if (!trees) continue;
    const right = Math.min(b.x1, trees.maxX);
    for (let y = b.y0 + 2; y <= b.y1 - 2; y++) {
      for (let x = b.x0 + 2; x <= right; x++) {
        const i = at(g, x, y);
        if (g.tiles[i] !== TILE.snow || taken.has(i)) continue;
        if (
          rng() < trees.density ||
          (trees.denseEdges !== false &&
            (x === b.x0 + 2 || y === b.y0 + 2 || y === b.y1 - 2))
        )
          g.tiles[i] = TILE.tree;
      }
    }
  }
}

/** Reserve fixed features first. Nodes then reserve space before trees draw from their own stream. */
export function placeWorldResources(
  data: GameData,
  g: Grid,
  layout: WorldLayout,
): WorldObject[] {
  const { campfire, heroStart } = layout;
  const taken = new Set<number>();
  for (let i = 0; i < g.tiles.length; i++)
    if (g.tiles[i] === TILE.path) taken.add(i);
  reserve(g, taken, campfire.x, campfire.y, 3);
  reserve(g, taken, heroStart.x, heroStart.y, 2);
  for (const t of Object.values(layout.spawns)) {
    tileIndex(g, t.x, t.y);
    reserve(g, taken, t.x, t.y, 2);
  }
  for (const {
    bounds,
    gate,
    relay,
    beacon,
    barrels,
    mirrorLamps,
  } of layout.regions) {
    if (relay) reserve(g, taken, relay.x, relay.y, 2);
    if (beacon) reserve(g, taken, beacon.x, beacon.y, 2);
    for (const b of barrels ?? []) reserve(g, taken, b.x, b.y, 1);
    for (const m of mirrorLamps ?? []) reserve(g, taken, m.x, m.y, 1);
    for (const p of data.regions.get(bounds.id)?.storyProps ?? [])
      reserve(g, taken, p.tileX, p.tileY, 1);
    for (const t of gate?.tiles ?? [])
      reserve(
        g,
        taken,
        t.x + (gate?.reserveOffset?.x ?? 0),
        t.y + (gate?.reserveOffset?.y ?? 0),
        2,
      );
  }

  const nodes = placeNodes(data, g, taken, layout);
  scatterTrees(g, taken, layout);
  return nodes;
}
