import { EVT, makeEvent } from "@/core/events";
import { enemyMaxHealth } from "@/core/spatialEncounters";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { isEternalRun } from "../eternal/eternalRuntime";
import { rules } from "../runtimeRules";
import { torchStance } from "../world/torchStance";
import { PLAYER, factionOf } from "./ecology";
import {
  acquireEnemy,
  enemyPool,
  spawnGroup,
  spawnPoint,
} from "./spawnPopulation";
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

/** Resident (guard) enemies for every implemented region that are not recorded as defeated. */
export function spawnResidents(state: RunState, sys: Systems): void {
  for (const region of sys.data.regionList) {
    for (const s of region.residentSpawns) {
      const point = sys.world.spawns.get(s.spawnId);
      const def = sys.data.enemies.get(s.enemyId);
      if (
        !point ||
        !def ||
        state.changesByObjectId[s.spawnId]?.defeated ||
        state.enemiesById[s.spawnId]
      )
        continue;
      state.enemiesById[s.spawnId] = acquireEnemy(
        s.spawnId,
        s.enemyId,
        s.spawnId,
        point.x,
        point.y,
        enemyMaxHealth(def.maxHp, sys, point.x, point.y),
        null,
      );
    }
  }
}

function aliveEnemyCount(state: RunState, sys: Systems): number {
  let n = 0;
  for (const e of Object.values(state.enemiesById))
    if (
      e.nightRound !== null ||
      sys.world.spawns.get(e.spawnId)?.regionId === state.regionId
    )
      n++;
  return n;
}

/** Spawns the current region's night raid within the active enemy cap. */
export function spawnNightRaid(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  wave = 0,
): void {
  if (state.tension?.phase === "relief" || state.tension?.phase === "peak")
    return;
  const region = sys.data.regions.get(state.regionId);
  if (!region) return;
  const round = state.day;
  const spawnedIds =
    state.nightRaid?.round === round ? state.nightRaid.spawnedIds : [];
  const raid = { regionId: region.id, round, spawnedIds: [...spawnedIds] };
  const slots = region.nightSpawns;
  const weight = rules.weights?.[region.id] ?? 1;
  const expected = slots.length * weight;
  // Fractional weights distribute extra slots deterministically across nights.
  const fraction = (round * 0.61803398875 + wave * 0.41421356237) % 1;
  const count = Math.min(
    Math.floor(expected) + (fraction < expected % 1 ? 1 : 0),
    sys.data.balance.limits.activeEnemies,
  );
  if ((rules.waves?.count ?? 1) <= 0) return;
  for (let i = 0; i < count; i++) {
    const s = slots[i % slots.length];
    if (aliveEnemyCount(state, sys) >= sys.data.balance.limits.activeEnemies)
      break;
    const point = sys.world.spawns.get(s.spawnId);
    const def = sys.data.enemies.get(s.enemyId);
    const suffix = wave || i >= slots.length ? `_w${wave}_${i}` : "";
    const id = `night${round}_${s.spawnId}${suffix}`;
    if (!point || !def || state.enemiesById[id]) continue;
    const at = spawnPoint(state, sys, def.id, point, Boolean(def.phases));
    if (!at) continue;
    state.enemiesById[id] = acquireEnemy(
      id,
      s.enemyId,
      s.spawnId,
      at.x,
      at.y,
      enemyMaxHealth(def.maxHp, sys, at.x, at.y),
      round,
    );
    state.enemiesById[id].persistent = wave === 0 && i < slots.length;
    state.enemiesById[id].phase = "chase";
    raid.spawnedIds.push(id);
    events.push(
      makeEvent(EVT.enemySpawned, at.x, at.y, {
        id,
        enemyId: s.enemyId,
        night: round,
      }),
    );
  }
  state.nightRaid = raid;
}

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
      state.enemiesById[id] = enemy;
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
): void {
  if (isEternalRun(state) || state.status !== "playing" || dt <= 0) return;
  state.tension ??= createTensionState();
  const director = state.tension;
  const previous = director.phase;
  if (previous === "peak") {
    const targets = director.peakIds.map((id) => state.enemiesById[id]);
    const radius = TENSION.peak.abandonTiles * sys.world.tileSize;
    if (
      targets.some((e) => e?.spawnId !== TENSION_PEAK_SPAWN) ||
      targets.every(
        (e) => Math.hypot(e.x - state.hero.x, e.y - state.hero.y) > radius,
      )
    ) {
      for (const e of targets) {
        if (e?.spawnId !== TENSION_PEAK_SPAWN) continue;
        e.taskLocked = false;
        e.spawnId = TENSION_SCOUT_SPAWN;
      }
      beginRelief(director);
    }
  } else {
    const request = advanceTension(
      director,
      dt,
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

/** Keep nearby raiders when the hero crosses into a region with more residents. */
export function trimNightRaid(state: RunState, sys: Systems): void {
  const excess =
    aliveEnemyCount(state, sys) - sys.data.balance.limits.activeEnemies;
  if (excess <= 0) return;
  const { x, y } = state.hero;
  const distance = (e: EnemyState) => Math.hypot(e.x - x, e.y - y);
  const raiders = Object.values(state.enemiesById)
    .filter(
      (e) =>
        !e.persistent &&
        !e.playerInteracted &&
        !e.taskLocked &&
        !e.boss &&
        e.nightRound === state.day,
    )
    .sort((a, b) => distance(b) - distance(a));
  for (const e of raiders.slice(0, excess)) {
    delete state.enemiesById[e.id];
    enemyPool.release(e);
  }
}

/** Dawn: surviving raid enemies leave; resident enemies and their HP stay. */
export function despawnNightRaid(state: RunState): void {
  for (const id in state.enemiesById) {
    const enemy = state.enemiesById[id];
    if (enemy.nightRound !== null) {
      delete state.enemiesById[id];
      enemyPool.release(enemy);
    }
  }
  state.nightRaid = null;
}
