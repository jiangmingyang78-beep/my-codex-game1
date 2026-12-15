import { resolveEncounter } from "@/core/ldtkSetPiece";
import plantData from "@/data/plants.json";
import {
  type EncounterSetPieceSchema,
  type StampGrid,
  stampSetPieceIntoWorld,
} from "../world/setPieceStamp";
import type { PlacedEncounter, RoadReader, RoadSource } from "./encounterPlan";
import {
  CHUNK_SIZE,
  SURVIVAL_CAMP,
  solidSurvivalTerrain,
} from "./survivalBiomes";
import { classifySurvivalBiome } from "./survivalClimatePass";
import { sampleClimate, seededValue } from "./survivalNoise";

export const ENCOUNTER_DISTRICT_SIZE = CHUNK_SIZE * 2;
const SIDE = ENCOUNTER_DISTRICT_SIZE;

const solidPlants = new Set(
  plantData.plants.filter((p) => p.solid).map((p) => p.id),
);
function touchesMainRoad(grid: StampGrid, inside: Uint8Array) {
  const blockers = new Set<number>();
  for (const entity of grid.entities) {
    if (entity.kind !== "plant" || !solidPlants.has(entity.ref)) continue;
    const i = entity.y * SIDE + entity.x;
    if (grid.road?.[i]) return false;
    blockers.add(i);
  }
  const start = grid.props.find((p) => p.interactive);
  if (!start) return false;
  const queue = [start.y * SIDE + start.x];
  const seen = new Uint8Array(SIDE * SIDE);
  let exit = false;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (
      seen[i] ||
      blockers.has(i) ||
      solidSurvivalTerrain(grid.terrain[i]) ||
      (!inside[i] && !grid.road?.[i])
    )
      continue;
    seen[i] = 1;
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    if (!inside[i] && (x === 0 || y === 0 || x === SIDE - 1 || y === SIDE - 1))
      exit = true;
    if (x > 0) queue.push(i - 1);
    if (x + 1 < SIDE) queue.push(i + 1);
    if (y > 0) queue.push(i - SIDE);
    if (y + 1 < SIDE) queue.push(i + SIDE);
  }
  if (!exit) return false;
  for (const group of [grid.props, grid.entities]) {
    for (const { x, y } of group) {
      const i = y * SIDE + x;
      if (!blockers.has(i)) {
        if (!seen[i]) return false;
      } else if (
        !(x > 0 && seen[i - 1]) &&
        !(x + 1 < SIDE && seen[i + 1]) &&
        !seen[i - SIDE] &&
        !seen[i + SIDE]
      ) {
        return false;
      }
    }
  }
  return true;
}

function readGrid(
  seed: number,
  dx: number,
  dy: number,
  read: RoadReader,
  generation: number,
) {
  const grid: StampGrid = {
    width: SIDE,
    height: SIDE,
    terrain: new Uint8Array(SIDE * SIDE),
    road: new Uint8Array(SIDE * SIDE),
    props: [],
    entities: [],
    triggers: [],
  };
  for (let cy = 0; cy < 2; cy++)
    for (let cx = 0; cx < 2; cx++) {
      const c = read(seed, 2 * dx + cx, 2 * dy + cy, generation);
      for (let i = 0; i < c.terrain.length; i++) {
        const j =
          (cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE)) * SIDE +
          cx * CHUNK_SIZE +
          (i % CHUNK_SIZE);
        grid.terrain[j] = c.terrain[i];
        grid.road![j] = c.reserved[i];
      }
    }
  return grid;
}

function fitsClimate(
  seed: number,
  dx: number,
  dy: number,
  generation: number,
  piece: EncounterSetPieceSchema,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++) {
      const wx = dx * SIDE + x;
      const wy = dy * SIDE + y;
      const c = sampleClimate(seed, wx, wy, SURVIVAL_CAMP);
      if (
        !piece.allowedBiomes.includes(
          classifySurvivalBiome(
            generation,
            c.elevation,
            c.temperature,
            c.moisture,
          ),
        ) ||
        Math.hypot(wx - SURVIVAL_CAMP.x, wy - SURVIVAL_CAMP.y) <
          piece.minDistanceFromCamp
      )
        return false;
    }
  return true;
}

export function placeEncounter(
  seed: number,
  dx: number,
  dy: number,
  hx: number,
  hy: number,
  template: EncounterSetPieceSchema,
  source: RoadSource,
  generation: number,
): PlacedEncounter | null {
  // Injected readers may throw or have side effects, even for rejected candidates.
  const read = typeof source === "function" ? source : source.pure;
  const initial =
    typeof source === "function"
      ? readGrid(seed, dx, dy, read, generation)
      : undefined;
  const piece = resolveEncounter(template);
  let salt = 872;
  const random = () => seededValue(seed, dx, dy, salt++);
  // Centre both rectangular orientations on the same junction.
  const rotation = random();
  const mirror = random();
  const swap = piece.rotate && Math.floor(rotation * 4) % 2 === 1;
  const width = swap ? piece.footprint.h : piece.footprint.w;
  const height = swap ? piece.footprint.w : piece.footprint.h;
  const left = hx - Math.floor(width / 2);
  const top = hy - Math.floor(height / 2);
  if (!initial) {
    // Bound the preflight before iterating; stamping remains authoritative.
    if (
      !Number.isSafeInteger(width) ||
      !Number.isSafeInteger(height) ||
      width <= 0 ||
      height <= 0 ||
      !Number.isInteger(left) ||
      !Number.isInteger(top) ||
      left < 0 ||
      top < 0 ||
      left + width > SIDE ||
      top + height > SIDE ||
      !fitsClimate(seed, dx, dy, generation, piece, left, top, width, height)
    )
      return null;
  }
  const grid = initial ?? readGrid(seed, dx, dy, read, generation);
  const rolls = piece.rotate ? [rotation, mirror] : [mirror];
  const stamped = stampSetPieceIntoWorld(
    grid,
    piece,
    left,
    top,
    () => rolls.shift() ?? 0,
  );
  if (!stamped) return null;
  if (
    initial &&
    !fitsClimate(
      seed,
      dx,
      dy,
      generation,
      piece,
      left,
      top,
      stamped.width,
      stamped.height,
    )
  )
    return null;
  const tiles: number[] = [];
  const inside = new Uint8Array(SIDE * SIDE);
  for (let y = top; y < top + stamped.height; y++)
    for (let x = left; x < left + stamped.width; x++) {
      const i = y * SIDE + x;
      inside[i] = 1;
      tiles.push(grid.terrain[i]);
    }
  if (!stamped.triggers.length || !touchesMainRoad(grid, inside)) return null;
  const absolute = <T extends { x: number; y: number }>(p: T) => ({
    ...p,
    x: p.x + dx * SIDE,
    y: p.y + dy * SIDE,
  });
  return {
    trigger: absolute(stamped.triggers[0]),
    id: `${piece.id}@${dx},${dy}`,
    templateId: piece.id,
    ...absolute({ x: hx, y: hy }),
    left: left + dx * SIDE,
    top: top + dy * SIDE,
    w: stamped.width,
    h: stamped.height,
    tiles,
    props: grid.props.map(absolute),
    entities: grid.entities.map(absolute),
  };
}
