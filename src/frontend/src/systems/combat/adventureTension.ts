import { publishEnemy } from "@/core/enemyRoster";
import { EVT, makeEvent } from "@/core/events";
import { enemyMaxHealth } from "@/core/spatialEncounters";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { isEternalRun } from "../eternal/eternalRuntime";
import { torchStance } from "../world/torchStance";
import { PLAYER, factionOf } from "./ecology";
import { acquireEnemy, aliveEnemyCount, spawnGroup } from "./spawnPopulation";
import { categoryOf } from "./spawnRules";
import {
  TENSION,
  TENSION_PEAK_SPAWN,
  TENSION_SCOUT_SPAWN,
  type TensionSpawn,
  advanceTension,
  beginPeak,
  beginRelief,
  createTensionState,
} from "./tensionDirector";

/** Spends the Adventure director's requests through the shared light, view and mob budgets. */
export function spawnTensionWave(
  state: RunState,
  sys: Systems,
  kind: TensionSpawn,
  events: GameEvent[],
): string[] {
  const room =
    sys.data.balance.limits.activeEnemies - aliveEnemyCount(state, sys);
  if (room <= 0) return [];
  const spawnId = kind === "peak" ? TENSION_PEAK_SPAWN : TENSION_SCOUT_SPAWN;
  if (
    kind === "scout" &&
    (room === 1 ||
      Object.values(state.enemiesById).filter((e) => e.spawnId === spawnId)
        .length >= TENSION.build.maxScouts)
  )
    return [];

  const valid = (id: string) => {
    const def = sys.data.enemies.get(id);
    return def &&
      def.scope !== "adventure_only" &&
      !def.phases &&
      !def.specialKey &&
      factionOf(def) !== "neutral" &&
      (!def.activeWindow ||
        def.activeWindow === "any" ||
        def.activeWindow === state.phase) &&
      !def.drops.some((drop) => drop.pickupId)
      ? def
      : undefined;
  };
  const spawn = (
    enemyId: string,
    count: number,
    preferred?: { x: number; y: number },
  ) => {
    const def = valid(enemyId);
    if (
      !def ||
      count > room ||
      ((kind === "scout" || count > 1) && categoryOf(enemyId) !== "hostile")
    )
      return [];
    const points = spawnGroup(state, sys, enemyId, count, preferred);
    if (!points) return [];
    return points.map(({ x, y }) => {
      const id = `tension_${state.idCounter++}`;
      const enemy = acquireEnemy(
        id,
        enemyId,
        spawnId,
        x,
        y,
        enemyMaxHealth(def.maxHp, sys, x, y),
        state.day,
      );
      enemy.phase = "chase";
      enemy.targetId = PLAYER;
      enemy.taskLocked = kind === "peak";
      publishEnemy(state, id, enemy);
      events.push(
        makeEvent(EVT.enemySpawned, x, y, {
          id,
          enemyId,
          night: state.day,
          tension: kind,
        }),
      );
      return id;
    });
  };

  if (kind === "peak") {
    for (const id of TENSION.peak.elites) {
      if (!sys.data.enemies.get(id)?.regionIds.includes(state.regionId))
        continue;
      const ids = spawn(id, 1);
      if (ids.length) return ids;
    }
  }
  const region = sys.data.regions.get(state.regionId);
  const count = kind === "peak" ? TENSION.peak.packSize : 1;
  for (const slot of region?.nightSpawns ?? []) {
    const ids = spawn(slot.enemyId, count, sys.world.spawns.get(slot.spawnId));
    if (ids.length) return ids;
  }
  for (const id of TENSION.build.fallback) {
    const ids = spawn(id, count);
    if (ids.length) return ids;
  }
  if (kind === "peak") return spawn(TENSION.peak.elites[0], 1);
  return [];
}

export function stepAdventureTension(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
  spawnMultiplier = 1,
): void {
  if (isEternalRun(state) || state.status !== "playing" || dt <= 0) return;
  state.tension ??= createTensionState();
  const director = state.tension;
  const previous = director.phase;
  if (previous === "peak") {
    const radius = TENSION.peak.abandonTiles * sys.world.tileSize;
    let abandoned = true;
    for (const id of director.peakIds) {
      const enemy = state.enemiesById[id];
      if (enemy?.spawnId !== TENSION_PEAK_SPAWN) {
        abandoned = true;
        break;
      }
      abandoned &&=
        Math.hypot(enemy.x - state.hero.x, enemy.y - state.hero.y) > radius;
    }
    if (abandoned) {
      for (const id of director.peakIds) {
        const e = state.enemiesById[id];
        if (e?.spawnId !== TENSION_PEAK_SPAWN) continue;
        e.taskLocked = false;
        e.spawnId = TENSION_SCOUT_SPAWN;
      }
      beginRelief(director);
    }
  } else {
    const request = advanceTension(
      director,
      dt * (director.phase === "relief" ? 1 : spawnMultiplier),
      torchStance(state).stance,
      state.phase === "night",
      !state.hero.inFire,
    );
    if (request) {
      const ids = spawnTensionWave(state, sys, request, events);
      if (request === "peak") beginPeak(director, ids);
    }
  }
  if (director.phase !== previous)
    events.push(
      makeEvent(EVT.tensionPhase, state.hero.x, state.hero.y, {
        phase: director.phase,
      }),
    );
}
