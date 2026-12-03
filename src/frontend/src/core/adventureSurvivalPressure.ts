import { forEachFireSource } from "@/systems/campCircle";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import { getWeatherModifiers } from "@/systems/survival/weatherSystem";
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
import {
  advanceSurvivalCondition,
  readSurvivalCondition,
  shelteredByHeat,
} from "./survivalCouplingSystem";
import {
  effectiveAir,
  hasNearbyElite,
  isPitchDark,
  thermalFalloff,
} from "./survivalExposure";
import type { GameEvent, RunState, Systems } from "./types";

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
  const weather = getWeatherModifiers(state.weather);
  let heat = 0;
  forEachFireSource(state, sys, (x, y, radius) => {
    heat = Math.max(heat, thermalFalloff(hero, { x, y, radius }));
  });
  const night = state.phase === "night";
  const light = night
    ? syncRunLight(state, sys).getLightLevel(hero.x, hero.y)
    : null;
  state.survivalCondition ??= readSurvivalCondition();
  advanceSurvivalCondition(
    state.survivalCondition,
    {
      air: effectiveAir(
        climateForDay(state.day).air,
        ground.temperature,
        night,
        weather.snowfall,
      ),
      groundMoisture: state.elements.moistureAt(px, py, ground.moisture),
      rain: weather.particleKind === "rain" ? weather.moisture : 0,
      hunger: hero.hunger,
      submerged,
      shelter: hero.inFire && shelteredByHeat(heat),
      heat,
      dark: Boolean(light && isPitchDark(night, light.sky, light.block)),
      elite: hasNearbyElite(
        hero,
        Object.values(state.enemiesById),
        tile,
        (enemy) => Boolean(enemy.boss || enemy.category === "elite"),
      ),
    },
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
