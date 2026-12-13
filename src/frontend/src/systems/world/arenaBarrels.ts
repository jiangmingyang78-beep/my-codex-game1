import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { safeUnit } from "../combat/combatMath";
import { PLAYER } from "../combat/ecology";
import { hitEnemy } from "../combat/enemyDamage";
import { tileNeighborhood } from "./elementGrid";
import { baseIceAt, runTerrain } from "./runTerrain";
import { torchStance } from "./torchStance";
import { type World, type WorldObject, appearanceChanged } from "./worldTypes";

export const OIL_BLAST = {
  damage: 8,
  knockbackSpeed: 330,
  knockbackSec: 0.25,
  flareReachTiles: 1.5,
} as const;

const oilByWorld = new WeakMap<World, readonly WorldObject[]>();
function oilBarrels(world: World) {
  let barrels = oilByWorld.get(world);
  if (!barrels) {
    barrels = world.objectList.filter((o) => o.kind === "oil_barrel");
    oilByWorld.set(world, barrels);
  }
  return barrels;
}

function inBlast(x: number, y: number, size: number, tx: number, ty: number) {
  return (
    Math.abs(Math.floor(x / size) - tx) <= 1 &&
    Math.abs(Math.floor(y / size) - ty) <= 1
  );
}

export function detonateOilBarrel(
  state: RunState,
  sys: Systems,
  first: WorldObject,
  events: GameEvent[],
): boolean {
  if (first.kind !== "oil_barrel" || state.changesByObjectId[first.id]?.opened)
    return false;
  const size = sys.world.tileSize;
  const terrain = runTerrain(state, sys);
  const queue = [first];
  const queued = new Set([first.id]);
  for (const barrel of queue) {
    if (state.changesByObjectId[barrel.id]?.opened) continue;
    state.changesByObjectId[barrel.id] = { opened: true };
    const tx = Math.floor(barrel.x / size);
    const ty = Math.floor(barrel.y / size);
    events.push(
      makeEvent(EVT.arenaBlast, barrel.x, barrel.y, { objectId: barrel.id }),
    );
    for (const [dx, dy] of tileNeighborhood) {
      const x = tx + dx;
      const y = ty + dy;
      if (!terrain.fireproof(x, y))
        state.elements.blastGround(x, y, baseIceAt(sys, x, y), events);
    }
    for (const enemy of Object.values(state.enemiesById)) {
      if (!inBlast(enemy.x, enemy.y, size, tx, ty)) continue;
      if (
        !hitEnemy(
          state,
          sys,
          enemy,
          OIL_BLAST.damage,
          events,
          PLAYER,
          barrel,
        ) ||
        state.enemiesById[enemy.id] !== enemy
      )
        continue;
      const dir = safeUnit(
        enemy.x - barrel.x,
        enemy.y - barrel.y,
        state.hero.facingX,
        state.hero.facingY,
      );
      enemy.knockbackVx = dir.x * OIL_BLAST.knockbackSpeed;
      enemy.knockbackVy = dir.y * OIL_BLAST.knockbackSpeed;
      enemy.knockbackTimer = OIL_BLAST.knockbackSec;
    }
    for (const other of oilBarrels(sys.world)) {
      if (
        queued.has(other.id) ||
        state.changesByObjectId[other.id]?.opened ||
        !inBlast(other.x, other.y, size, tx, ty)
      )
        continue;
      queued.add(other.id);
      queue.push(other);
    }
  }
  appearanceChanged(state);
  events.push(makeEvent(EVT.saveDue, null, null, { reason: "arena_blast" }));
  return true;
}

function withinBlastReach(
  barrel: WorldObject,
  hero: RunState["hero"],
  radius: number,
): boolean {
  const dx = barrel.x - hero.x;
  const dy = barrel.y - hero.y;
  if (Math.abs(dx) > radius || Math.abs(dy) > radius) return false;
  return Math.hypot(dx, dy) <= radius;
}

export function tickOilBarrels(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): void {
  const size = sys.world.tileSize;
  const flare = torchStance(state).stance === "flare";
  const reach = size * OIL_BLAST.flareReachTiles;
  for (const barrel of oilBarrels(sys.world)) {
    if (state.changesByObjectId[barrel.id]?.opened) continue;
    const tile = state.elements.at(
      Math.floor(barrel.x / size),
      Math.floor(barrel.y / size),
    );
    if (
      tile?.burning ||
      tile?.scorched ||
      (flare && withinBlastReach(barrel, state.hero, reach))
    )
      detonateOilBarrel(state, sys, barrel, events);
  }
}

export function igniteOilFromRiposte(
  state: RunState,
  sys: Systems,
  radiusPx: number,
  events: GameEvent[],
): void {
  for (const barrel of oilBarrels(sys.world))
    if (
      !state.changesByObjectId[barrel.id]?.opened &&
      withinBlastReach(barrel, state.hero, radiusPx)
    )
      detonateOilBarrel(state, sys, barrel, events);
}
