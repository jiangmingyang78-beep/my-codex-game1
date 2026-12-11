import type { EnemyDef, Faction } from "@/core/dataTypes";
import { enemyIds } from "@/core/enemyRoster";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { enemyHomeTier } from "@/core/spatialEncounters";
import { spatialScale } from "@/core/spatialGradient";
import { SpatialHash, distance2D } from "@/core/spatialHash";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { rules } from "../runtimeRules";
import { runContext } from "../world/runContext";
import { torchPerceptionMultiplier, torchStance } from "../world/torchStance";
export const PLAYER = "player";
const hostile: Record<Faction, readonly Faction[]> = {
  beast: ["shadow"],
  shadow: ["beast"],
  construct: [],
  neutral: [],
};
const visitors: Record<Faction, readonly Faction[]> = {
  beast: ["construct", "neutral"],
  shadow: ["construct", "neutral"],
  construct: ["beast", "shadow", "neutral"],
  neutral: ["beast", "shadow", "construct"],
};
const neutrals = ["neutral"] as const;
const shadowNames = /shade|shadow|wisp|husk/;
const constructNames = /guard|warden|keeper|mill_|woodcutter|shield/;

export function factionOf(def: EnemyDef): Faction {
  if (def.faction) return def.faction;
  if (shadowNames.test(def.id)) return "shadow";
  if (constructNames.test(def.id)) return "construct";
  return def.id === "ice_ram" ? "neutral" : "beast";
}

export function actor(state: RunState, id?: string) {
  if (id === PLAYER) return state.hero;
  return id ? state.enemiesById[id] : undefined;
}

const awareness = (sys: Systems, enemy: EnemyState) =>
  enemy.spawnId === "eternal"
    ? 1
    : spatialScale("awareness", enemyHomeTier(sys, enemy));
const perception = (tile: number, scale: number) =>
  (rules.perception?.aggroTiles ?? 8) * tile * scale;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  distance2D(a.x - b.x, a.y - b.y);
// One frozen coordinate sample per living actor. Reuse slots across sensing passes.
const factionGroup = () => ({
  hash: new SpatialHash(6),
  actors: [] as EnemyState[],
  count: 0,
});
class Neighborhood {
  at = Number.NaN;
  private readonly groups = {
    beast: factionGroup(),
    shadow: factionGroup(),
    construct: factionGroup(),
    neutral: factionGroup(),
  };
  private readonly allGroups = Object.values(this.groups);
  private observer!: EnemyState;
  private context!: ReturnType<typeof runContext>;
  private territory?: number;
  private limit = 0;
  private liveTarget?: EnemyState;
  nearest(
    center: EnemyState,
    context: ReturnType<typeof runContext>,
    factions: readonly Faction[],
    limit: number,
    territory?: number,
  ) {
    this.observer = center;
    this.context = context;
    this.limit = limit;
    this.territory = territory;
    this.liveTarget = undefined;
    this.visit(center, factions, limit, this.sense);
  }

  private readonly sense = (
    other: EnemyState,
    dx: number,
    dy: number,
  ): number => {
    const e = this.observer;
    if (this.territory === undefined) {
      if (!this.context.senses(e, other))
        return this.liveTarget ? distance(e, this.liveTarget) : this.limit;
      this.liveTarget = other;
    } else if (
      distance2D(e.homeX - other.x, e.homeY - other.y) > this.territory ||
      !this.context.senses(e, other)
    )
      return this.limit;
    e.targetId = other.id;
    this.limit = distance2D(dx, dy);
    return this.limit;
  };
  private matches = new Int32Array(128);
  refresh(state: RunState, sys: Systems) {
    if (this.at === state.elapsedSec) return;
    this.at = state.elapsedSec;
    for (const group of this.allGroups) {
      group.hash.clear();
      group.count = 0;
    }
    const { enemiesById } = state;
    const definitions = sys.data.enemies;
    const ids = enemyIds(state);
    for (let i = 0; i < ids.length; i++) {
      const enemy = enemiesById[ids[i]];
      if (enemy.hp <= 0) continue;
      const def = definitions.get(enemy.enemyId);
      if (!def) continue;
      const group = this.groups[factionOf(def)];
      group.hash.add(enemy.x, enemy.y);
      group.actors[group.count++] = enemy;
    }
    for (const group of this.allGroups) group.actors.length = group.count;
  }
  visit(
    center: EnemyState,
    factions: readonly Faction[],
    radius: number,
    accept: (enemy: EnemyState, dx: number, dy: number) => number,
  ) {
    let limit = radius;
    let limitSquared = limit * limit;
    for (const faction of factions) {
      const group = this.groups[faction];
      if (!group.count) continue;
      const { hash, actors } = group;
      if (actors.length > this.matches.length)
        this.matches = new Int32Array(2 ** Math.ceil(Math.log2(actors.length)));
      const matches = this.matches;
      let searched = limit;
      let end = hash.queryRadius(center.x, center.y, searched, matches);
      for (let pos = 0; pos < end; pos++) {
        const i = matches[pos];
        const enemy = actors[i];
        const dx = hash.x(i) - center.x;
        const dy = hash.y(i) - center.y;
        if (enemy.hp <= 0 || dx * dx + dy * dy > limitSquared) continue;
        limit = accept(enemy, dx, dy);
        limitSquared = limit * limit;
        // Hearing uses live actors. A failed test can restore a larger search radius.
        if (limit > searched) {
          searched = limit;
          end = hash.queryRadius(center.x, center.y, searched, matches);
          pos = 0;
          while (pos < end && matches[pos] <= i) pos++;
          pos--;
        }
      }
    }
  }
}
const neighborhoods = new WeakMap<RunState, Neighborhood>();
function neighborhood(state: RunState, sys: Systems) {
  let grid = neighborhoods.get(state);
  if (!grid) {
    grid = new Neighborhood();
    neighborhoods.set(state, grid);
  }
  grid.refresh(state, sys);
  return grid;
}

export function provoke(
  state: RunState,
  sys: Systems,
  e: EnemyState,
  source: string,
) {
  const alert = (ally: EnemyState) => {
    ally.threatId = source;
    ally.threatUntil = state.elapsedSec + 5;
    ally.nextSense = 0;
  };
  alert(e);
  const def = sys.data.enemies.get(e.enemyId);
  if (def && factionOf(def) === "neutral") {
    const radius = perception(sys.data.tileSize, awareness(sys, e));
    const context = runContext(state, sys);
    neighborhood(state, sys).visit(e, neutrals, radius, (ally) => {
      if (
        ally.enemyId === e.enemyId &&
        ally.id !== source &&
        context.senses(ally, e)
      )
        alert(ally);
      return radius;
    });
  }
}

export function selectTarget(
  state: RunState,
  sys: Systems,
  e: EnemyState,
  def: EnemyDef,
) {
  const region =
    e.nightRound === null
      ? sys.world.spawns.get(e.spawnId)?.regionId
      : undefined;
  const heroOutside = region !== undefined && region !== state.regionId;
  if (heroOutside && e.targetId === PLAYER) {
    e.targetId = undefined;
    e.phase = "idle";
    e.nextSense = 0;
  }
  const committed =
    e.phase === "windup" || e.phase === "attack" || e.phase === "recovery";
  if (committed) return actor(state, e.targetId ?? PLAYER);
  if (state.elapsedSec < (e.nextSense ?? 0)) return actor(state, e.targetId);
  return senseTarget(state, sys, e, def, heroOutside);
}

function senseTarget(
  state: RunState,
  sys: Systems,
  e: EnemyState,
  def: EnemyDef,
  heroOutside: boolean,
) {
  e.nextSense = state.elapsedSec + 0.2;
  const previous = e.targetId;
  e.targetId = undefined;
  const scale = awareness(sys, e);
  const tile = sys.data.tileSize;
  const radius = perception(tile, scale);
  const leash = rules.perception?.leashTiles ?? 16;
  const territory = (def.territoryRadius ?? leash) * tile;
  if (
    e.nightRound === null &&
    distance2D(e.homeX - e.x, e.homeY - e.y) > territory
  )
    return;
  const attacker = actor(state, e.threatId);
  if (
    attacker &&
    (e.threatUntil ?? 0) > state.elapsedSec &&
    distance(e, attacker) <= radius
  ) {
    e.targetId = e.threatId;
    return attacker;
  }
  const context = runContext(state, sys);
  const faction = factionOf(def);
  if (
    faction === "neutral" ||
    (def.activeWindow &&
      def.activeWindow !== "any" &&
      def.activeWindow !== state.phase)
  )
    return;
  if (hostile[faction].length) {
    neighborhood(state, sys).nearest(e, context, hostile[faction], radius);
  }
  if (e.targetId) return actor(state, e.targetId);
  const pursuing = e.phase !== "idle" && (!previous || previous === PLAYER);
  const reach = pursuing ? leash * tile * scale : radius;
  // Raids arrive with an assigned objective. Only new creature targets require a spatial query.
  const heroDistance = distance(e, state.hero);
  const heroInvades =
    !heroOutside &&
    (e.nightRound !== null ||
      distance2D(e.homeX - state.hero.x, e.homeY - state.hero.y) <=
        territory) &&
    heroDistance <=
      reach *
        (previous === PLAYER
          ? 1
          : torchPerceptionMultiplier(state, sys) *
            (torchStance(state).stance === "dim"
              ? simFeatures.modify(state, ATTR.heatSense, 1)
              : 1)) &&
    (previous === PLAYER || context.senses(e, state.hero));
  if (heroInvades) e.targetId = PLAYER;
  if (def.territoryRadius !== undefined && e.nightRound === null) {
    const limit = heroInvades ? Math.min(radius, heroDistance) : radius;
    neighborhood(state, sys).nearest(
      e,
      context,
      visitors[faction],
      limit,
      territory,
    );
  }
  return actor(state, e.targetId);
}
