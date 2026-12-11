import { advanceCycleWeather } from "@/core/advanceCycleWeather";
import { tileCoordinate } from "@/core/dirtyChunkManager";
import { enemyIds } from "@/core/enemyRoster";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { tickExposure } from "../buffs";
import { bossDamageMultiplier } from "../combat/bossFsm";
import { emberBoonModifiers } from "../combat/emberBoons";
import { defeatEnemy } from "../combat/loot";
import { isEternalRun } from "../eternal/eternalRuntime";
import { damageHero } from "../survival";
import {
  getWeatherDef,
  readWeatherClimate,
  tickWeather,
} from "../survival/weatherSystem";
import { tickOilBarrels } from "./arenaBarrels";
import {
  type ElementWeather,
  elementalRules,
  tileNeighborhood,
} from "./elementGrid";
import { stepRunChemistry } from "./runChemistry";
import { runContext } from "./runContext";
import { baseIceAt, runTerrain } from "./runTerrain";
import { torchStance } from "./torchStance";

/** @public Ignition export retained at the original environment module path. */
export { igniteRunTile } from "./runIgnition";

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

class EnvironmentFrame {
  active = false;
  events: GameEvent[] = [];
  private readonly weather: Parameters<typeof readWeatherClimate>[1] = {
    fireDecay: 1,
    spreadMult: 1,
    snowfall: 0,
    moisture: 0,
    particleKind: getWeatherDef().particleKind,
  };

  constructor(
    private readonly state: RunState,
    readonly sys: Systems,
  ) {}

  readonly climate = (): ElementWeather => {
    const state = this.state;
    const weather = readWeatherClimate(state.weather, this.weather);
    weather.spreadMult = simFeatures.modify(
      state,
      ATTR.fireSpread,
      weather.spreadMult,
    );
    weather.moisture = simFeatures.modify(
      state,
      ATTR.moisture,
      weather.moisture,
    );
    return weather;
  };

  readonly burnHero = () => {
    damageHero(this.state, this.sys, 1, this.events, "burn");
  };

  readonly burnEnemy = (enemy: EnemyState) => {
    enemy.hp -= bossDamageMultiplier(enemy.bossFsm);
    if (enemy.hp <= 0)
      defeatEnemy(
        this.state,
        this.sys,
        enemy,
        this.events,
        enemy.playerInteracted === true,
      );
  };
}

const environmentFrames = new WeakMap<RunState, EnvironmentFrame>();

function acquireEnvironmentFrame(state: RunState, sys: Systems) {
  const cached = environmentFrames.get(state);
  if (cached?.active) return new EnvironmentFrame(state, sys);
  if (cached?.sys === sys) return cached;
  const frame = new EnvironmentFrame(state, sys);
  environmentFrames.set(state, frame);
  return frame;
}

const tickAt = (time: number) =>
  Math.floor(time / elementalRules.stepSec + 1e-9);

export function stepRunEnvironment(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  const { daySec, nightSec } = sys.data.balance.clock;
  if (isEternalRun(state)) tickWeather(state.weather, dt, state.day);
  else {
    advanceCycleWeather(state.weather, dt, state.elapsedSec, daySec + nightSec);
    const snowfall = getWeatherDef(state.weather.weatherId).snowfall ?? 0;
    const change = snowfall > 0 ? snowfall * 3 : -1 / 48;
    state.trailSnow = Math.max(0, Math.min(1, state.trailSnow + change * dt));
  }
  state.rngStreams.weather = state.weather.rngState;
  const grid = state.elements;
  const size = sys.world.tileSize;
  const x = tileCoordinate(state.hero.x, size);
  const y = tileCoordinate(state.hero.y, size);
  const terrain = runTerrain(state, sys);
  grid.observePlayer(x, y, terrain);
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
  const frame = acquireEnvironmentFrame(state, sys);
  frame.active = true;
  frame.events = events;
  try {
    grid.advance(dt, frame.climate, terrain, events);
    stepRunChemistry(state, sys, dt, events);
    stepExposure(state, sys, dt, size, frame);
  } finally {
    frame.active = false;
  }
}

function stepExposure(
  state: RunState,
  sys: Systems,
  dt: number,
  size: number,
  frame: EnvironmentFrame,
) {
  const grid = state.elements;
  // Direct burns and chills keep ticking even on a clear or inactive grid.
  const period = elementalRules.stepSec;
  const useResistance = simFeatures.modify(state, ATTR.resistance, 1) !== 0;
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
      frame.burnHero,
    );
    const ids = enemyIds(state);
    for (let at = 0; at < ids.length; at++) {
      const id = ids[at];
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0 || (!grid.size && !enemy.thermal)) continue;
      const resist = !useResistance
        ? undefined
        : sys.data.enemies.get(enemy.enemyId)?.elementResistance;
      tickExposure(
        enemy,
        time,
        period,
        exposure(enemy),
        resist,
        frame.burnEnemy,
      );
    }
  }
}
