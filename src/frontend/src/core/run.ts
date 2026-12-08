import {
  despawnNightRaid,
  spawnNightRaid,
  spawnResidents,
} from "@/systems/EnemyManager";
import { stepCombat } from "@/systems/combat/combat";
import {
  contractArchive,
  restoreDifficultyContracts,
} from "@/systems/combat/difficultyContracts";
import {
  stepAdventureTension,
  trimNightRaid,
} from "@/systems/combat/enemySpawn";
import { recycleDistant } from "@/systems/combat/spawnPopulation";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import { dispatchInkAction } from "@/systems/ink/inkGridBake";
import { consumeItem } from "@/systems/inventory";
import { heroMaxHp } from "@/systems/itemEffects";
import { moveHero } from "@/systems/movement";
import { discoverRecipes } from "@/systems/recipeBook";
import { rules } from "@/systems/runtimeRules";
import { damageHero, tickHeroTimers, tickSurvival } from "@/systems/survival";
import { createWeatherState } from "@/systems/survival/weatherSystem";
import { regionIdAt } from "@/systems/world/collision";
import { renewAtDawn, renewTimed } from "@/systems/world/dawn";
import { ElementGrid } from "@/systems/world/elementGrid";
import { interact } from "@/systems/world/interact";
import { tickRegionEffects } from "@/systems/world/regionEffects";
import {
  leaveFlareTrail,
  stepRunEnvironment,
} from "@/systems/world/runElements";
import { toggleTorchStance } from "@/systems/world/torchStance";
import { updateAdventurePressure } from "./adventureSurvivalPressure";
import { clampStep, dayAt, phaseAt } from "./clock";
import { runCommands } from "./commands";
import { nextRaidDay } from "./cyclePressureSystem";
import { EVT, makeEvent } from "./events";
import { getHero } from "./gameData";
import { RUN_SCHEMA_VERSION, sanitizeRunState } from "./snapshot";
import { readSurvivalCondition } from "./survivalCouplingSystem";
import { getSystems, systemsForArena } from "./systems";
import type {
  GameEvent,
  RunConfig,
  RunState,
  StepRequest,
  Systems,
} from "./types";

function newRunId(seed: number): string {
  return `run-${seed.toString(36)}-${Date.now().toString(36)}`;
}

function freshState(sys: Systems, config: RunConfig, seed: number): RunState {
  const { data } = sys;
  const { balance } = data;
  const hero = getHero(data, config.heroId);
  const inventory = { ...hero.startingInventory };
  return {
    elements: new ElementGrid(sys.data.tileSize, seed),
    weather: createWeatherState(seed),
    trailSnow: 0,
    survivalCondition: readSurvivalCondition(),
    schemaVersion: RUN_SCHEMA_VERSION,
    runId: config.runId ?? newRunId(seed),
    seed,
    rngState: seed,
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

/**
 * Creates a new run, or restores one from a saved snapshot (validated and deep copied).
 * Throws SnapshotError for an invalid snapshot; use core/save.loadRun for safe loading.
 */
export function createRun(
  config: RunConfig = {},
  snapshot?: unknown,
): RunState {
  let sys = config.systems ?? getSystems();
  let state: RunState;
  if (snapshot === undefined) {
    const seed = (config.seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
    if (!config.systems) sys = systemsForArena(sys, seed);
    state = freshState(sys, config, seed);
    restoreDifficultyContracts(state, sys.data.difficultyContracts, {
      ids: config.difficultyContractIds,
    });
    discoverRecipes(state, sys);
  } else {
    state = sanitizeRunState(snapshot, sys);
    sys = systemsForArena(sys, state.arenaSeed);
    restoreDifficultyContracts(
      state,
      sys.data.difficultyContracts,
      contractArchive(snapshot as RunState),
    );
  }
  prepareRunPopulation(state, sys);
  return state;
}

/** Finishes setup on the session's owned, validated run from loadRun. */
export function prepareRunPopulation(state: RunState, sys: Systems): void {
  spawnResidents(state, sys);
  if (state.phase === "day") despawnNightRaid(state);
  else trimNightRaid(state, sys);
}

function phaseTransition(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): void {
  const next = phaseAt(state.elapsedSec, sys.data.balance);
  const day = dayAt(state.elapsedSec, sys.data.balance);
  if (next === state.phase) {
    state.day = day;
    return;
  }
  state.phase = next;
  state.day = day;
  if (next === "night") {
    if (isEternalRun(state) || nextRaidDay(day) === day)
      spawnNightRaid(state, sys, events);
    events.push(makeEvent(EVT.dusk, null, null, { day }));
  } else {
    despawnNightRaid(state);
    state.hero.darknessDamageSec = 0;
    const renewed = renewAtDawn(state, sys);
    events.push(makeEvent(EVT.dawn, null, null, { day, renewed }));
  }
}

function checkEnd(state: RunState, sys: Systems, events: GameEvent[]): void {
  // Death wins over a simultaneous timeout.
  if (state.hero.hp <= 0) state.status = "dead";
  else if (state.elapsedSec >= sys.data.balance.clock.runLimitSec)
    state.status = "storm_lost";
  else return;
  events.push(
    makeEvent(EVT.runEnded, state.hero.x, state.hero.y, {
      status: state.status,
      runId: state.runId,
      day: state.day,
      elapsedSec: state.elapsedSec,
    }),
  );
}

/**
 * Advances the run by `request.sec` (clamped to clock.maxStepSec). Order: movement and
 * region, commands/interaction, combat, clock + survival, end conditions. Returns the
 * GameEvents produced this step; the state is mutated in place. Not running when status != playing.
 */
export function step(
  state: RunState,
  request: StepRequest,
  systems?: Systems,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== "playing" || state.emberBoons?.offers.length)
    return events;
  const sys = systemsForArena(systems ?? getSystems(), state.arenaSeed);
  const sec = clampStep(request.sec, sys.data.balance);
  const input = request.input ?? {};
  const { hero } = state;

  if (input.torchStancePressed)
    toggleTorchStance(state, input.torchStancePressed, events, sys);
  if (input.inkAction)
    dispatchInkAction(state, sys, input.inkAction, events, (amt, cause) =>
      damageHero(state, sys, amt, events, cause),
    );
  tickHeroTimers(state, sec);
  const { x, y } = hero;
  moveHero(
    state,
    sys,
    {
      moveX: input.moveX ?? 0,
      moveY: input.moveY ?? 0,
      dashPressed: input.dashPressed === true,
    },
    sec,
    request.frame?.hero,
  );
  leaveFlareTrail(state, sys, x, y, events);
  tickRegionEffects(state, sys, sec, events);
  stepRunEnvironment(state, sys, sec, events);

  const region = regionIdAt(sys.world, hero.x, hero.y);
  if (region && region !== state.regionId) {
    state.regionId = region;
    if (state.phase === "night") trimNightRaid(state, sys);
    events.push(
      makeEvent(EVT.regionEntered, hero.x, hero.y, {
        regionId: region,
        name: sys.data.regions.get(region)?.name ?? region,
      }),
    );
  }

  runCommands(state, sys, request.commands ?? [], events);
  if (state.status !== "playing") return events;
  if (input.interactPressed) events.push(...interact(state, sys).events);
  if (state.status !== "playing") return events;
  if (input.itemId)
    events.push(...consumeItem(state, sys, input.itemId).events);

  stepCombat(
    state,
    sys,
    { attackPressed: input.attackPressed === true },
    sec,
    events,
  );

  const before = state.elapsedSec;
  const previousDay = state.day;
  const previousSecond = Math.floor(before);
  state.elapsedSec += sec;
  if (Math.floor(state.elapsedSec) !== previousSecond)
    recycleDistant(state, sys);
  const sameNight = state.phase === "night";
  phaseTransition(state, sys, events);
  const scheduled = isEternalRun(state) || nextRaidDay(state.day) === state.day;
  if (
    scheduled &&
    sameNight &&
    state.phase === "night" &&
    (rules.waves?.count ?? 1) > 1
  ) {
    const clock = sys.data.balance.clock;
    const age =
      (state.elapsedSec % (clock.daySec + clock.nightSec)) - clock.daySec;
    const interval = rules.waves?.intervalSec ?? 30;
    const wave = Math.floor(age / interval);
    if (
      wave > 0 &&
      wave < (rules.waves?.count ?? 1) &&
      wave > Math.floor((age - sec) / interval)
    )
      spawnNightRaid(state, sys, events, wave);
  }
  renewTimed(state, sys);
  tickSurvival(state, sys, sec, events);
  updateAdventurePressure(state, sys, sec, before, previousDay, events);
  state.autosaveSec += sec;
  if (state.autosaveSec >= sys.data.balance.storage.autosaveIntervalSec) {
    state.autosaveSec = 0;
    events.push(makeEvent(EVT.saveDue, null, null, { reason: "interval" }));
  }
  checkEnd(state, sys, events);
  if (scheduled && state.phase === "night")
    stepAdventureTension(state, sys, sec, events);
  return events;
}
