import { enemyIds } from "@/core/enemyRoster";
import { simFeatures } from "@/core/features/featureRegistry";
import { PLAYER } from "@/systems/combat/ecology";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import { heroMaxHp } from "@/systems/itemEffects";
import { heldTorchRadius, syncRunLight } from "@/systems/world/runLight";
import { directorRules, stepDirector } from "./tensionDirector";
import type { GameEvent, RunState, Systems } from "./types";

function* pursuingEnemies(state: RunState) {
  const ids = enemyIds(state);
  for (let at = 0; at < ids.length; at++) {
    const id = ids[at];
    const enemy = state.enemiesById[id];
    if (
      enemy.hp > 0 &&
      enemy.targetId === PLAYER &&
      enemy.category !== "neutral"
    )
      yield enemy;
  }
}

function readers(state: RunState, sys: Systems) {
  const { hero } = state;
  const tileSize = sys.world.tileSize;
  const reach = tileSize * directorRules.threatRadiusTiles;
  const { coldReference, threatBudget } = directorRules;
  return {
    world: sys.world,
    data: sys.data,
    telemetry: () => {
      let threat = 0;
      const ids = enemyIds(state);
      for (let at = 0; at < ids.length; at++) {
        const id = ids[at];
        const enemy = state.enemiesById[id];
        if (enemy.hp <= 0 || enemy.category === "neutral") continue;
        const square = (hero.x - enemy.x) ** 2 + (hero.y - enemy.y) ** 2;
        if (square >= reach * reach) continue;
        threat +=
          (enemy.boss ? 3 : enemy.category === "elite" ? 2 : 1) *
          (1 - Math.sqrt(square) / reach);
        if (threat >= threatBudget) break;
      }
      return {
        health: hero.hp / heroMaxHp(sys.data, state.inventory, state.heroId),
        fuel: hero.light / sys.data.balance.stats.light.max,
        cold:
          1 -
          (state.survivalCondition?.temperature ?? coldReference) /
            coldReference,
        threat: threat / threatBudget,
        ink: simFeatures.modify(state, "chemistryStage", 0),
        shelter: hero.inFire,
      };
    },
    darkness: {
      hero,
      tileSize,
      torchRadius: () => heldTorchRadius(state, sys),
      approaching: () => pursuingEnemies(state),
      lightAt: () => {
        const grid = syncRunLight(state, sys);
        return (x: number, y: number) =>
          grid.getLightLevel(x, y, true).effective;
      },
    },
  };
}

const cached = new WeakMap<RunState, ReturnType<typeof readers>>();

export function stepAdventureDirector(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
): void {
  if (state.legacyDirector || isEternalRun(state) || state.status !== "playing")
    return;
  let input = cached.get(state);
  if (!input || input.world !== sys.world || input.data !== sys.data) {
    input = readers(state, sys);
    cached.set(state, input);
  }
  const dark =
    state.phase === "night" && !state.hero.inFire && state.hero.light > 0;
  stepDirector(
    state,
    "adventure",
    state.seed,
    sec,
    input.telemetry,
    events,
    dark ? input.darkness : undefined,
  );
}
