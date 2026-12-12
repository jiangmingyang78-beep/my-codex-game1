import type { GameData } from "@/core/dataTypes";
import { createRng, hashString } from "@/core/rng";
import { solveArena } from "./arenaWfc";
import {
  type Point,
  type StampGrid,
  stampArenaIntoWorld,
} from "./setPieceStamp";
import {
  type RegionBounds,
  TILE,
  type World,
  sortedWorldObjects,
} from "./worldTypes";

const FOOTPRINTS = [
  { w: 7, h: 5 },
  { w: 5, h: 7 },
];
const SEARCH_TILES = 8;

type Footprint = (typeof FOOTPRINTS)[number];
type Candidate = Point & { size: Footprint; distance: number };

// Translation and clipping leave the stable footprint/row/column tie order unchanged.
let offsets: Candidate[] | undefined;
function orderedOffsets() {
  if (offsets) return offsets;
  const out: Candidate[] = [];
  for (const size of FOOTPRINTS)
    for (let y = -SEARCH_TILES; y <= SEARCH_TILES; y++)
      for (let x = -SEARCH_TILES; x <= SEARCH_TILES; x++)
        out.push({ x, y, size, distance: x ** 2 + y ** 2 });
  offsets = out.sort((a, b) => a.distance - b.distance);
  return offsets;
}

function* candidates(
  region: RegionBounds,
  center: Point,
): Generator<Candidate> {
  const centers = FOOTPRINTS.map((size) => ({
    x: Math.round(center.x - (size.w - 1) / 2),
    y: Math.round(center.y - (size.h - 1) / 2),
  }));
  for (const offset of orderedOffsets()) {
    const { size, distance } = offset;
    const at = centers[size === FOOTPRINTS[0] ? 0 : 1];
    const x = at.x + offset.x;
    const y = at.y + offset.y;
    if (
      x >= region.x0 &&
      y >= region.y0 &&
      x <= region.x1 - size.w + 1 &&
      y <= region.y1 - size.h + 1
    )
      yield { x, y, size, distance };
  }
}

/** The footprint starts fully passable and stays connected through its untouched perimeter. */
function reserveCells(
  grid: StampGrid,
  site: Candidate,
  protectedCells: ReadonlySet<number>,
): Set<number> | null {
  let reserved: Set<number> | undefined;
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
      if (tile === TILE.path || protectedCells.has(index)) {
        reserved ??= new Set<number>();
        reserved.add(y * site.size.w + x);
      }
    }
  }
  return reserved ?? new Set<number>();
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
  const protect = (point: Point) => {
    const x = Math.floor(point.x / tileSize);
    const y = Math.floor(point.y / tileSize);
    protectedCells.add(index(x, y));
  };
  for (const point of world.objects.values()) protect(point);
  for (const point of world.spawns.values()) protect(point);
  protect(world.heroStart);

  const objects = new Map(world.objects);
  const ice = new Set<number>();
  const pillars = new Set<number>();
  for (const region of world.regions) {
    const def = data.regions.get(region.id);
    const encounter = def?.encounterId
      ? data.encounters.get(def.encounterId)
      : undefined;
    if (!encounter || !def) continue;
    const members = new Set<string>();
    for (const member of encounter.members) members.add(member.enemyId);
    let guardCount = 0;
    let sumX = 0;
    let sumY = 0;
    for (const spawn of def.residentSpawns) {
      const point = world.spawns.get(spawn.spawnId);
      if (point?.regionId !== region.id || !members.has(spawn.enemyId))
        continue;
      sumX += Math.floor(point.x / tileSize);
      sumY += Math.floor(point.y / tileSize);
      guardCount++;
    }
    if (!guardCount) continue;
    const rng = createRng(seed ^ hashString(encounter.encounterId));
    for (const site of candidates(region, {
      x: sumX / guardCount,
      y: sumY / guardCount,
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
    objectList: sortedWorldObjects(objects),
    textureKey: "world-ground-arena",
    arena: { seed, ice, pillars },
  };
}
