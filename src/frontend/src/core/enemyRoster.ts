import type { EnemyState, RunState } from "./types";

interface Roster {
  depth: number;
  ids: readonly string[] | undefined;
}

const rosters = new WeakMap<RunState, Roster>();

export function beginEnemyRoster(state: RunState): void {
  let roster = rosters.get(state);
  if (!roster) {
    roster = { depth: 0, ids: undefined };
    rosters.set(state, roster);
  }
  roster.depth++;
  roster.ids = undefined;
}

export function endEnemyRoster(state: RunState): void {
  const roster = rosters.get(state)!;
  roster.depth--;
  roster.ids = undefined;
}

/** Keep native key ordering and leave readers holding independent snapshots after edits. */
export function enemyIds(state: RunState): readonly string[] {
  const roster = rosters.get(state);
  if (!roster?.depth) return Object.keys(state.enemiesById);
  roster.ids ??= Object.keys(state.enemiesById);
  return roster.ids;
}

export function invalidateEnemyRoster(state: RunState): void {
  const roster = rosters.get(state);
  if (roster) roster.ids = undefined;
}

export function publishEnemy(
  state: RunState,
  id: string,
  enemy: EnemyState,
): void {
  state.enemiesById[id] = enemy;
  invalidateEnemyRoster(state);
}

export function removeEnemy(state: RunState, id: string): void {
  delete state.enemiesById[id];
  invalidateEnemyRoster(state);
}
