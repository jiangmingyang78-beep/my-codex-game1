import type { GameEvent, RunState, Systems } from "@/core/types";
import { tickExposure } from "../buffs";
import { bossDamageMultiplier } from "../combat/bossFsm";
import { emberBoonModifiers } from "../combat/emberBoons";
import { defeatEnemy } from "../combat/loot";
import { isEternalRun } from "../eternal/eternalRuntime";
import { damageHero } from "../survival";
import { getPlantDef } from "../survival/plantRegistry";
import {
  getWeatherDef,
  getWeatherModifiers,
  tickWeather,
} from "../survival/weatherSystem";
import { tickOilBarrels } from "./arenaBarrels";
import {
  type ElementTerrain,
  elementalRules,
  tileNeighborhood,
} from "./elementGrid";
import { runContext } from "./runContext";
import { torchStance } from "./torchStance";
import { TILE, type WorldObject } from "./worldTypes";

const terrains = new WeakMap<RunState, ElementTerrain>();
export function baseIceAt(sys: Systems, x: number, y: number): boolean {
  const { widthTiles, heightTiles, tiles } = sys.world;
  return (
    x >= 0 &&
    x < widthTiles &&
    y >= 0 &&
    y < heightTiles &&
    tiles[y * widthTiles + x] === TILE.ice
  );
}

export function runTerrain(state: RunState, sys: Systems): ElementTerrain {
  const cached = terrains.get(state);
  if (cached) return cached;
  const { world } = sys;
  const size = world.tileSize;
  const plants = new Map<number, WorldObject>();
  const protectedTiles = new Set<number>();
  for (const o of world.objectList) {
    const index =
      Math.floor(o.y / size) * world.widthTiles + Math.floor(o.x / size);
    if (o.kind === "node") plants.set(index, o);
    if (
      o.fireproof ||
      [
        "campfire",
        "relay_socket",
        "beacon",
        "gate",
        "mirror_lamp",
        "story_prop",
      ].includes(o.kind)
    )
      protectedTiles.add(index);
  }
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < world.widthTiles && y < world.heightTiles;
  const terrain: ElementTerrain = {
    fireproof(x, y) {
      return (
        !inside(x, y) ||
        protectedTiles.has(y * world.widthTiles + x) ||
        Math.hypot(
          (x + 0.5) * size - world.campfire.x,
          (y + 0.5) * size - world.campfire.y,
        ) <=
          elementalRules.campCoreTiles * size ||
        world.tiles[y * world.widthTiles + x] === TILE.wall
      );
    },
    snowy(x, y) {
      if (!inside(x, y)) return false;
      return world.getTileMeta
        ? world.getTileMeta(x, y).snowDepth > 0
        : world.tiles[y * world.widthTiles + x] === TILE.snow;
    },
    flammable(x, y) {
      if (!inside(x, y)) return false;
      const i = y * world.widthTiles + x;
      const node = plants.get(i);
      if (node && state.changesByObjectId[node.id]?.gathered) return false;
      const plant =
        world.tiles[i] === TILE.tree || node?.itemId === "wood"
          ? "frost_pine"
          : node?.itemId === "berry"
            ? "snow_berry_bush"
            : node?.itemId === "fiber"
              ? "tundra_grass"
              : "";
      return getPlantDef(plant)?.flammable === true;
    },
  };
  terrains.set(state, terrain);
  return terrain;
}
export function igniteRunTile(
  state: RunState,
  sys: Systems,
  x: number,
  y: number,
  events: GameEvent[],
) {
  return runContext(state, sys).ignite(
    Math.floor(x / sys.world.tileSize),
    Math.floor(y / sys.world.tileSize),
    events,
  );
}

export function leaveFlareTrail(
  state: RunState,
  sys: Systems,
  fromX: number,
  fromY: number,
  events: GameEvent[],
): void {
  if (!state.emberBoons || torchStance(state).stance !== "flare") return;
  const { flareTrailSec } = emberBoonModifiers(state, sys.data.emberBoons);
  if (!flareTrailSec) return;

  const size = sys.world.tileSize;
  const x = Math.floor(fromX / size);
  const y = Math.floor(fromY / size);
  if (
    x === Math.floor(state.hero.x / size) &&
    y === Math.floor(state.hero.y / size)
  )
    return;
  const terrain = runTerrain(state, sys);
  if (terrain.fireproof(x, y)) return;
  if (baseIceAt(sys, x, y)) state.elements.meltGround(x, y, events);
  state.elements.scorch(x, y, flareTrailSec, terrain, events);
}

export function stepRunEnvironment(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  tickWeather(state.weather, dt, state.day);
  if (!isEternalRun(state)) {
    const snowfall = getWeatherDef(state.weather.weatherId).snowfall ?? 0;
    const change = snowfall > 0 ? snowfall * 3 : -1 / 48;
    state.trailSnow = Math.max(0, Math.min(1, state.trailSnow + change * dt));
  }
  const grid = state.elements;
  const size = sys.world.tileSize;
  const x = Math.floor(state.hero.x / size);
  const y = Math.floor(state.hero.y / size);
  const terrain = runTerrain(state, sys);
  // Frost forms locally on ice, or underfoot in a blizzard, once per second.
  if (torchStance(state).stance === "flare") {
    for (const [dx, dy] of tileNeighborhood) {
      const tx = x + dx;
      const ty = y + dy;
      if (terrain.snowy(tx, ty) && !baseIceAt(sys, tx, ty))
        grid.meltGround(tx, ty, events);
    }
  } else if (
    Math.floor(state.elapsedSec) !== Math.floor(state.elapsedSec + dt) &&
    grid.surfaceAt(x, y, false) !== "water" &&
    (baseIceAt(sys, x, y) ||
      (state.weather.weatherId === "blizzard" && terrain.snowy(x, y)))
  ) {
    runContext(state, sys).freeze(x, y, events);
  }
  tickOilBarrels(state, sys, events);
  grid.advance(dt, () => getWeatherModifiers(state.weather), terrain, events);
  // Direct burns and chills keep ticking even on a clear or inactive grid.
  const period = elementalRules.stepSec;
  const tickAt = (time: number) => Math.floor(time / period + 1e-9);
  const end = tickAt(state.elapsedSec + dt);
  for (let tick = tickAt(state.elapsedSec); tick < end; tick++) {
    const time = tick * period;
    const exposure = (p: { x: number; y: number }) =>
      grid.size
        ? grid.at(Math.floor(p.x / size), Math.floor(p.y / size))
        : undefined;
    tickExposure(
      state.hero,
      time,
      period,
      exposure(state.hero),
      undefined,
      () => damageHero(state, sys, 1, events, "burn"),
    );
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0 || (!grid.size && !enemy.thermal)) continue;
      const resist = sys.data.enemies.get(enemy.enemyId)?.elementResistance;
      tickExposure(enemy, time, period, exposure(enemy), resist, () => {
        enemy.hp -= bossDamageMultiplier(enemy.bossFsm);
        if (enemy.hp <= 0)
          defeatEnemy(
            state,
            sys,
            enemy,
            events,
            enemy.playerInteracted === true,
          );
      });
    }
  }
}
