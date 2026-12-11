import { forEachFireSource } from "@/systems/campCircle";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import {
  getWeatherDef,
  readWeatherClimate,
} from "@/systems/survival/weatherSystem";
import { runContext } from "@/systems/world/runContext";
import { syncRunLight } from "@/systems/world/runLight";
import { baseIceAt, runTerrain } from "@/systems/world/runTerrain";
import {
  advancePressure,
  climateForDay,
  thunderStrikes,
} from "./cyclePressureSystem";
import {
  adventureTileAttributes,
  wetSurfaceAttributes,
} from "./elementAttributes";
import { enemyIds } from "./enemyRoster";
import {
  type SurvivalExposure,
  advanceSurvivalCondition,
  readSurvivalCondition,
  shelteredByHeat,
} from "./survivalCouplingSystem";
import {
  effectiveAir,
  hasNearbyElite,
  isPitchDark,
  warmthAt,
} from "./survivalExposure";
import type { EnemyState, GameEvent, RunState, Systems } from "./types";

const isElite = (enemy: EnemyState) =>
  Boolean(enemy.boss || enemy.category === "elite");

class ClimateScratch {
  readonly weather: Parameters<typeof readWeatherClimate>[1] = {
    fireDecay: 1,
    spreadMult: 1,
    snowfall: 0,
    moisture: 0,
    particleKind: getWeatherDef().particleKind,
  };
  readonly exposure: SurvivalExposure = {
    air: 0,
    groundMoisture: 0,
    rain: 0,
    hunger: 0,
    submerged: false,
    shelter: false,
    heat: 0,
    dark: false,
    elite: false,
  };
  heat = 0;
  constructor(private readonly run: RunState) {}
  readonly fire = (x: number, y: number, radius: number) => {
    this.heat = Math.max(this.heat, warmthAt(this.run.hero, x, y, radius));
  };
}

const climateScratch = new WeakMap<RunState, ClimateScratch>();
function climateScratchFor(state: RunState) {
  let scratch = climateScratch.get(state);
  if (!scratch) {
    scratch = new ClimateScratch(state);
    climateScratch.set(state, scratch);
  }
  return scratch;
}

function updateClimate(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  const tile = sys.data.tileSize;
  const { hero } = state;
  const px = Math.floor(hero.x / tile);
  const py = Math.floor(hero.y / tile);
  const submerged =
    state.elements.surfaceAt(px, py, baseIceAt(sys, px, py)) === "water";
  const ground = submerged
    ? wetSurfaceAttributes
    : (runTerrain(state, sys).attributes?.(px, py) ??
      adventureTileAttributes("path"));
  const scratch = climateScratchFor(state);
  const weather = readWeatherClimate(state.weather, scratch.weather);
  scratch.heat = 0;
  forEachFireSource(state, sys, scratch.fire);
  const heat = scratch.heat;
  const night = state.phase === "night";
  const light = night
    ? syncRunLight(state, sys).getLightLevel(hero.x, hero.y)
    : null;
  state.survivalCondition ??= readSurvivalCondition();
  const exposure = scratch.exposure;
  exposure.air = effectiveAir(
    climateForDay(state.day).air,
    ground.temperature,
    night,
    weather.snowfall,
  );
  exposure.groundMoisture = state.elements.moistureAt(px, py, ground.moisture);
  exposure.rain = weather.particleKind === "rain" ? weather.moisture : 0;
  exposure.hunger = hero.hunger;
  exposure.submerged = submerged;
  exposure.shelter = hero.inFire && shelteredByHeat(heat);
  exposure.heat = heat;
  exposure.dark = Boolean(light && isPitchDark(night, light.sky, light.block));
  exposure.elite = hasNearbyElite(
    hero,
    state.enemiesById,
    tile,
    isElite,
    enemyIds(state),
  );
  advanceSurvivalCondition(
    state.survivalCondition,
    exposure,
    state.inventory,
    dt,
    hero,
    events,
  );
}

export function updateAdventurePressure(
  state: RunState,
  sys: Systems,
  dt: number,
  before: number,
  previousDay: number,
  events: GameEvent[],
) {
  if (isEternalRun(state)) return;
  advancePressure(before === 0 ? 0 : previousDay, state.day, events);
  const { daySec, nightSec } = sys.data.balance.clock;
  const dayLength = daySec + nightSec;
  const dawn = (state.day - 1) * dayLength;
  const tile = sys.data.tileSize;
  const terrain = runTerrain(state, sys);
  const context = runContext(state, sys);
  thunderStrikes(
    state.seed,
    state.day,
    (before - dawn) / dayLength,
    (state.elapsedSec - dawn) / dayLength,
    {
      x: Math.floor(sys.world.campfire.x / tile),
      y: Math.floor(sys.world.campfire.y / tile),
    },
    (x, y) => terrain.flammable(x, y) && context.ignite(x, y, events),
  );
  updateClimate(state, sys, dt, events);
}
