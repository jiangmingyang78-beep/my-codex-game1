import { discoverRecipes, readRecipeIds } from "@/systems/recipeBook";
import { deserializeWeather } from "@/systems/survival/weatherSystem";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { ElementGrid } from "@/systems/world/elementGrid";
import { dayAt, phaseAt } from "./clock";
import { int, num, readEnemies, rec, str } from "./enemySnapshot";
import { registerDefaultFeatures } from "./features/defaultFeatures";
import { simFeatures } from "./features/featureRegistry";
import { deserializeWorld } from "./rleSaveCodec";
import { restoreRngStreams } from "./rngStreams";
import {
  RUN_SCHEMA_VERSION,
  SnapshotError,
  migrateRunSnapshot,
  readRunVersion,
} from "./saveMigration";
import { migrateAdventureCoordinates } from "./snapshotCoordinates";
import {
  pickupIds,
  readChanges,
  readExtras,
  readHero,
  readInventory,
} from "./snapshotReaders";
import { readSurvivalCondition } from "./survivalCouplingSystem";
import { systemsForArena } from "./systems";
import type { RunState, RunStatus, Systems } from "./types";

export { RUN_SCHEMA_VERSION } from "./saveMigration";

const STATUSES: readonly RunStatus[] = ["playing", "won", "dead", "storm_lost"];

/** Read-only summaries for diagnostic reporting, avoiding full archiving. */
export function summarizeRunSnapshot(run: RunState, eternal: boolean) {
  return {
    mode: eternal ? "Eternal Night" : "Adventure",
    schemaVersion: run.schemaVersion,
    seed: run.seed,
    elapsedSec: Math.floor(run.elapsedSec),
    day: run.day,
    phase: run.phase,
    status: run.status,
    regionId: run.regionId,
    heroId: run.heroId,
    hero: {
      x: Math.round(run.hero.x),
      y: Math.round(run.hero.y),
      hp: run.hero.hp,
    },
    campLevel: run.campLevel,
  };
}

/**
 * Validates an unknown value as a RunState and returns a clean deep copy. Throws SnapshotError
 * (reason `version_mismatch` or `invalid_*`) for corrupt or incompatible data.
 */
export function sanitizeRunState(raw: unknown, base: Systems): RunState {
  const source = rec(raw, "root");
  const sourceVersion = readRunVersion(source.schemaVersion);
  const r = migrateRunSnapshot(source);
  const arenaSeed =
    r.arenaSeed === undefined
      ? undefined
      : int(r.arenaSeed, "arena_seed", 0, 0xffffffff);
  const sys = systemsForArena(base, arenaSeed);
  const balance = sys.data.balance;
  const status = STATUSES.find((s) => s === r.status);
  if (!status) throw new SnapshotError("invalid_status");
  const campLevel = int(r.campLevel, "camp_level", 1);
  if (!(String(campLevel) in balance.camp.radiiTilesByLevel))
    throw new SnapshotError("invalid_camp_level");
  const elapsedSec = num(
    r.elapsedSec,
    "elapsed",
    0,
    balance.clock.runLimitSec * 2,
  );
  const inventory = readInventory(r.inventory, sys);
  const changesByObjectId = readChanges(r.changesByObjectId ?? {});
  const heroId = str(r.heroId, "hero_id");
  if (!sys.data.heroes.has(heroId)) throw new SnapshotError("invalid_hero_id");
  const hero = readHero(r.hero, sys, inventory, heroId);
  const savedRegionId = r.regionId ?? balance.starting.regionId;
  const savedSeals = pickupIds(r.seals);
  const collectedPickups = new Set([
    ...pickupIds(r.collectedPickups),
    ...savedSeals,
  ]);
  const sealIds = new Set<string>();
  for (const source of [
    ...sys.data.encounters.values(),
    ...sys.data.enemies.values(),
  ]) {
    for (const drop of source.drops)
      if (drop.pickupId && drop.itemId === "ember_seal")
        sealIds.add(drop.pickupId);
  }
  if (!savedSeals.every((id) => sealIds.has(id)))
    throw new SnapshotError("invalid_seals");
  const seals = [...collectedPickups].filter((id) => sealIds.has(id));
  if (seals.length)
    inventory.ember_seal = Math.min(
      seals.length,
      sys.data.items.get("ember_seal")?.maxStack ?? 3,
    );
  else Reflect.deleteProperty(inventory, "ember_seal");
  const layers =
    r.elements instanceof ElementGrid
      ? r.elements.saveLayers()
      : deserializeWorld(r.worldGrid);
  const state: RunState = {
    elements: ElementGrid.fromLayers(
      r.elements,
      layers,
      sys.data.tileSize,
      Number(r.seed),
    ),
    weather: deserializeWeather(r.weather, Number(r.seed)),
    survivalCondition: readSurvivalCondition(r.survivalCondition),
    trailSnow:
      typeof r.trailSnow === "number" && Number.isFinite(r.trailSnow)
        ? Math.max(0, Math.min(1, r.trailSnow))
        : 0,
    schemaVersion: RUN_SCHEMA_VERSION,
    runId: str(r.runId, "run_id"),
    seed: int(r.seed, "seed", 0, 4294967295),
    rngStreams: restoreRngStreams(Number(r.seed), r.rngStreams),
    rngState: int(r.rngState, "rng", 0, 4294967295),
    ...(arenaSeed === undefined ? {} : { arenaSeed }),
    elapsedSec,
    status,
    phase: phaseAt(elapsedSec, balance),
    day: dayAt(elapsedSec, balance),
    regionId: sys.world.regions.some((region) => region.id === savedRegionId)
      ? str(savedRegionId, "region")
      : balance.starting.regionId,
    heroId,
    hero,
    unlockedRecipeIds: readRecipeIds(r.unlockedRecipeIds, sys),
    unreadRecipeIds: readRecipeIds(r.unreadRecipeIds, sys),
    inventory,
    campLevel,
    seals,
    collectedPickups: [...collectedPickups],
    changesByObjectId,
    enemiesById: readEnemies(r.enemiesById ?? {}, sys),
    ...readExtras(r, sys, collectedPickups),
    autosaveSec: num(r.autosaveSec ?? 0, "autosave", 0, 3600),
    idCounter: int(r.idCounter ?? 0, "id_counter"),
  };
  state.rngStreams.loot = state.rngState;
  state.rngStreams.weather = state.weather.rngState;
  if (sourceVersion < 4) migrateAdventureCoordinates(state, sys.world);
  if (blockedAt(sys.world, changesByObjectId, hero.x, hero.y, 5)) {
    hero.x = sys.world.heroStart.x;
    hero.y = sys.world.heroStart.y;
  }
  state.regionId = regionIdAt(sys.world, hero.x, hero.y) ?? state.regionId;
  if (r.unlockedRecipeIds === undefined) {
    for (const recipe of sys.data.recipeList) {
      if (recipe.output.type === "item" && inventory[recipe.output.id] > 0)
        state.unlockedRecipeIds.add(recipe.id);
    }
  }
  discoverRecipes(state, sys);
  registerDefaultFeatures();
  simFeatures.init(state, sys);
  simFeatures.deserialize(
    state,
    sys,
    simFeatures.serialize(source as unknown as RunState),
  );
  return state;
}
