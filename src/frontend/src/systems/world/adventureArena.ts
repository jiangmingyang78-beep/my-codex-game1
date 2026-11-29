import type { GameData } from "@/core/dataTypes";
import { createRng, hashString } from "@/core/rng";
import { solveArena } from "./arenaWfc";
import {
  type Point,
  type StampGrid,
  stampArenaIntoWorld,
} from "./setPieceStamp";
import { type RegionBounds, TILE, type World } from "./worldTypes";

const FOOTPRINTS = [
  { w: 7, h: 5 },
  { w: 5, h: 7 },
];
const SEARCH_TILES = 8;

type Footprint = (typeof FOOTPRINTS)[number];
type Candidate = Point & { size: Footprint; distance: number };

function candidates(region: RegionBounds, center: Point): Candidate[] {
  const out: Candidate[] = [];
  for (const size of FOOTPRINTS) {
    const cx = Math.round(center.x - (size.w - 1) / 2);
    const cy = Math.round(center.y - (size.h - 1) / 2);
    for (
      let y = Math.max(region.y0, cy - SEARCH_TILES);
      y <= Math.min(region.y1 - size.h + 1, cy + SEARCH_TILES);
      y++
    ) {
      for (
        let x = Math.max(region.x0, cx - SEARCH_TILES);
        x <= Math.min(region.x1 - size.w + 1, cx + SEARCH_TILES);
        x++
      )
        out.push({ x, y, size, distance: (x - cx) ** 2 + (y - cy) ** 2 });
    }
  }
  return out.sort((a, b) => a.distance - b.distance);
}

/** The footprint starts fully passable and stays connected through its untouched perimeter. */
function reserveCells(
  grid: StampGrid,
  site: Candidate,
  protectedCells: ReadonlySet<number>,
): Set<number> | null {
  const reserved = new Set<number>();
  for (let y = 0; y < site.size.h; y++) {
    for (let x = 0; x < site.size.w; x++) {
      const index = (site.y + y) * grid.width + site.x + x;
      const tile = grid.terrain[index];
      if (
        tile !== TILE.snow &&
        tile !== TILE.path &&
        tile !== TILE.floor &&
        tile !== TILE.ice &&
        tile !== TILE.bog
      )
        return null;
      if (tile === TILE.path || protectedCells.has(index))
        reserved.add(y * site.size.w + x);
    }
  }
  return reserved;
}

export function stampAdventureArenas(
  world: World,
  data: GameData,
  seed: number,
): World {
  const { widthTiles: width, heightTiles: height, tileSize } = world;
  const grid: StampGrid = {
    width,
    height,
    terrain: world.tiles.slice(),
    props: [],
    entities: [],
    triggers: [],
  };
  const index = (x: number, y: number) => y * width + x;
  const protectedCells = new Set<number>();
  for (const point of [
    ...world.objects.values(),
    ...world.spawns.values(),
    world.heroStart,
  ]) {
    const x = Math.floor(point.x / tileSize);
    const y = Math.floor(point.y / tileSize);
    protectedCells.add(index(x, y));
  }

  const objects = new Map(world.objects);
  const ice = new Set<number>();
  const pillars = new Set<number>();
  for (const region of world.regions) {
    const def = data.regions.get(region.id);
    const encounter = def?.encounterId
      ? data.encounters.get(def.encounterId)
      : undefined;
    if (!encounter || !def) continue;
    const members = new Set(encounter.members.map((member) => member.enemyId));
    const guards = def.residentSpawns.flatMap((spawn) => {
      const point = world.spawns.get(spawn.spawnId);
      return point?.regionId === region.id && members.has(spawn.enemyId)
        ? [point]
        : [];
    });
    if (!guards.length) continue;
    const meanTile = (axis: "x" | "y") =>
      guards.reduce((n, point) => n + Math.floor(point[axis] / tileSize), 0) /
      guards.length;
    const rng = createRng(seed ^ hashString(encounter.encounterId));
    for (const site of candidates(region, {
      x: meanTile("x"),
      y: meanTile("y"),
    })) {
      const reserved = reserveCells(grid, site, protectedCells);
      if (!reserved) continue;
      const blocks = solveArena(
        site.size.w,
        site.size.h,
        Math.floor(rng() * 2 ** 32),
        reserved,
      );
      if (!blocks) continue;
      const stamped = stampArenaIntoWorld(grid, site, site.size, blocks, rng);
      if (!stamped) continue;
      for (const prop of stamped.props) {
        const i = index(prop.x, prop.y);
        if (prop.kind === "ice_bridge") ice.add(i);
        else if (prop.kind === "stone_pillar") pillars.add(i);
        else {
          const id = `arena:${encounter.encounterId}:oil:${prop.x},${prop.y}`;
          objects.set(id, {
            id,
            kind: "oil_barrel",
            regionId: region.id,
            x: (prop.x + 0.5) * tileSize,
            y: (prop.y + 0.5) * tileSize,
          });
        }
      }
      break;
    }
  }
  return {
    ...world,
    tiles: grid.terrain,
    objects,
    objectList: [...objects.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
    textureKey: "world-ground-arena",
    arena: { seed, ice, pillars },
  };
}
