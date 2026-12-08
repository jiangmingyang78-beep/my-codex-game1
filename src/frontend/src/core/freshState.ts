import { heroMaxHp } from "@/systems/itemEffects";
import { createWeatherState } from "@/systems/survival/weatherSystem";
import { ElementGrid } from "@/systems/world/elementGrid";
import { getHero } from "./gameData";
import { restoreRngStreams } from "./rngStreams";
import { RUN_SCHEMA_VERSION } from "./snapshot";
import { readSurvivalCondition } from "./survivalCouplingSystem";
import type { RunConfig, RunState, Systems } from "./types";

function newRunId(seed: number): string {
  return `run-${seed.toString(36)}-${Date.now().toString(36)}`;
}

export function freshState(
  sys: Systems,
  config: RunConfig,
  seed: number,
): RunState {
  const { data } = sys;
  const { balance } = data;
  const hero = getHero(data, config.heroId);
  const inventory = { ...hero.startingInventory };
  const rngStreams = restoreRngStreams(seed);
  const weather = createWeatherState(rngStreams.weather, true);
  rngStreams.weather = weather.rngState;
  return {
    elements: new ElementGrid(sys.data.tileSize, rngStreams.world),
    weather,
    trailSnow: 0,
    survivalCondition: readSurvivalCondition(),
    schemaVersion: RUN_SCHEMA_VERSION,
    runId: config.runId ?? newRunId(seed),
    seed,
    rngState: rngStreams.loot,
    rngStreams,
    ...(sys.world.arena && { arenaSeed: sys.world.arena.seed }),
    elapsedSec: 0,
    status: "playing",
    phase: "day",
    day: 1,
    regionId: balance.starting.regionId,
    heroId: hero.id,
    hero: {
      x: sys.world.heroStart.x,
      y: sys.world.heroStart.y,
      facingX: 0,
      facingY: 1,
      hp: Math.min(
        heroMaxHp(data, inventory, hero.id),
        balance.stats.hp.initial + (hero.traits.maxHpDelta ?? 0),
      ),
      hunger: balance.stats.hunger.initial,
      light: balance.stats.light.initial,
      attackCooldownSec: 0,
      attackAnimSec: 0,
      invulnerableSec: 0,
      hungerDamageSec: 0,
      darknessDamageSec: 0,
      inFire: true,
    },
    unlockedRecipeIds: new Set(),
    unreadRecipeIds: new Set(),
    inventory,
    campLevel: balance.starting.campLevel,
    seals: [],
    collectedPickups: [],
    changesByObjectId: {},
    enemiesById: {},
    projectiles: [],
    groundLoot: {},
    buffs: {},
    nightRaid: null,
    autosaveSec: 0,
    idCounter: 0,
  };
}
