import type { EnemyDef, Faction } from "@/core/dataTypes";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { adventureTier } from "@/core/spatialEncounters";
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

export function factionOf(def: EnemyDef): Faction {
  if (def.faction) return def.faction;
  if (/shade|shadow|wisp|husk/.test(def.id)) return "shadow";
  if (/guard|warden|keeper|mill_|woodcutter|shield/.test(def.id))
    return "construct";
  return def.id === "ice_ram" ? "neutral" : "beast";
}

export function actor(state: RunState, id?: string) {
  if (id === PLAYER) return state.hero;
  return id ? state.enemiesById[id] : undefined;
}

const awareness = (sys: Systems, enemy: EnemyState) =>
  enemy.spawnId === "eternal"
    ? 1
    : spatialScale("awareness", adventureTier(sys, enemy.homeX, enemy.homeY));
const perception = (sys: Systems, enemy: EnemyState) =>
  (rules.perception?.aggroTiles ?? 8) *
  sys.data.tileSize *
  awareness(sys, enemy);
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  distance2D(a.x - b.x, a.y - b.y);

// One frozen coordinate sample per living actor. Reuse slots across sensing passes.
class Neighborhood {
  at = Number.NaN;
  private readonly groups = new Map<
    Faction,
    {
      hash: SpatialHash;
      actors: EnemyState[];
      count: number;
    }
  >();
  private matches = new Int32Array(128);
  refresh(state: RunState, sys: Systems) {
    if (this.at === state.elapsedSec) return;
    this.at = state.elapsedSec;
    for (const group of this.groups.values()) {
      group.hash.clear();
      group.count = 0;
    }
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      const def = sys.data.enemies.get(enemy.enemyId);
      if (!def || enemy.hp <= 0) continue;
      const faction = factionOf(def);
      let group = this.groups.get(faction);
      if (!group) {
        group = { hash: new SpatialHash(6), actors: [], count: 0 };
        this.groups.set(faction, group);
      }
      group.hash.add(enemy.x, enemy.y);
      group.actors[group.count++] = enemy;
    }
    for (const group of this.groups.values()) group.actors.length = group.count;
  }
  visit(
    center: EnemyState,
    factions: readonly Faction[],
    radius: number,
    accept: (enemy: EnemyState, d: number) => number,
  ) {
    let limit = radius;
    for (const faction of factions) {
      const group = this.groups.get(faction);
      if (!group) continue;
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
        if (enemy.hp <= 0 || dx * dx + dy * dy > limit * limit) continue;
        limit = accept(enemy, distance2D(dx, dy));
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
    const radius = perception(sys, e);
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
  const radius =
    (rules.perception?.aggroTiles ?? 8) * sys.data.tileSize * scale;
  const territory =
    (def.territoryRadius ?? rules.perception?.leashTiles ?? 16) *
    sys.data.tileSize;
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
    neighborhood(state, sys).visit(e, hostile[faction], radius, (other, d) => {
      if (!context.senses(e, other))
        return e.targetId ? distance(e, actor(state, e.targetId)!) : radius;
      e.targetId = other.id;
      return d;
    });
  }
  if (e.targetId) return actor(state, e.targetId);
  const pursuing = e.phase !== "idle" && (!previous || previous === PLAYER);
  const reach = pursuing
    ? (rules.perception?.leashTiles ?? 16) * sys.data.tileSize * scale
    : radius;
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
    let limit = heroInvades ? Math.min(radius, heroDistance) : radius;
    neighborhood(state, sys).visit(e, visitors[faction], limit, (other, d) => {
      if (
        distance2D(e.homeX - other.x, e.homeY - other.y) <= territory &&
        context.senses(e, other)
      ) {
        e.targetId = other.id;
        limit = d;
      }
      return limit;
    });
  }
  return actor(state, e.targetId);
}
