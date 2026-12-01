import { getHero } from "@/core/gameData";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { lightDrainMultiplier } from "../buffs";
import { forEachFireSource } from "../campCircle";
import { difficultyModifiers } from "../combat/difficultyContracts";
import { heroLightRadiusMultiplier } from "../itemEffects";
import { fieldTorchRadius } from "../survival/weatherSystem";
import { darknessAt } from "./darkness";
import { LightGrid, type LightSource } from "./lightGrid";
import { evaluateRegionModifiers } from "./regionModifiers";
import { tickTorchStance, torchProfile } from "./torchStance";

import { obstacleRevision, opaqueAt } from "./collision";
class LightSources {
  readonly current: LightSource[] = [];
  private readonly slots: LightSource[] = [];
  readonly add = (x: number, y: number, radius: number, id: string) => {
    const i = this.current.length;
    if (!this.slots[i]) this.slots[i] = { id, x, y, radius };
    const slot = this.slots[i];
    slot.id = id;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    this.current.push(slot);
  };
}
const lists = new WeakMap<RunState, LightSources>();
const grids = new WeakMap<RunState, LightGrid>();
const visualGrids = new WeakMap<RunState, LightGrid>();
const burning = new WeakMap<
  RunState,
  Map<string, LightSource & { until: number }>
>();
export function ignite(state: RunState, source: LightSource, seconds: number) {
  const fires = burning.get(state) ?? new Map();
  fires.set(source.id, { ...source, until: state.elapsedSec + seconds });
  burning.set(state, fires);
}
export function heldTorchRadius(
  state: RunState,
  sys: Systems,
  multiplier = torchProfile(state).radius,
) {
  const fraction = Math.max(
    0,
    state.hero.light / sys.data.balance.stats.light.max,
  );
  return (
    fieldTorchRadius(state) *
    sys.data.tileSize *
    2.75 *
    Math.sqrt(fraction) *
    heroLightRadiusMultiplier(sys.data, state.inventory, state.heroId) *
    multiplier
  );
}

/** Updates fuel and applies the existing empty-torch damage through the caller. */
export function tickHeldTorch(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
  damage: (amount: number) => boolean,
): void {
  const { hero } = state;
  const { stats } = sys.data.balance;
  const night = state.phase === "night";
  const contracts = difficultyModifiers(state);
  const contractInterval = contracts.extinguishedDamageIntervalSec;
  if (hero.inFire) {
    hero.light = Math.min(
      stats.light.max,
      hero.light +
        stats.light.inFireRegenPerSec *
          sec *
          (getHero(sys.data, state.heroId).traits.inFireRegenMult ?? 1),
    );
  } else if (night) {
    const warmEmbers =
      state.elements.size &&
      state.elements.at(
        Math.floor(hero.x / sys.data.tileSize),
        Math.floor(hero.y / sys.data.tileSize),
      )?.scorched;
    const regionDrain =
      evaluateRegionModifiers(state, sys).lightDrainMult *
      (warmEmbers ? 0.8 : 1);
    hero.light = Math.max(
      0,
      hero.light -
        stats.light.nightDrainPerSec *
          lightDrainMultiplier(state, sys) *
          regionDrain *
          torchProfile(state).nightDrain *
          contracts.fuelDrainMultiplier *
          sec,
    );
  }
  tickTorchStance(state, sec, events);
  if (hero.inFire || hero.light > 0 || (!night && contractInterval === null)) {
    hero.darknessDamageSec = 0;
    return;
  }
  const interval = contractInterval ?? stats.light.zeroDamageIntervalSec;
  hero.darknessDamageSec += sec;
  if (hero.darknessDamageSec >= interval) {
    if (damage(stats.light.zeroDamage)) {
      hero.darknessDamageSec -= interval;
    }
  }
}

/** A presentation radius uses an independent grid while the visible halo catches up. */
export function syncRunLight(
  state: RunState,
  sys: Systems,
  visualRadius?: number,
) {
  const radius = Math.round(heldTorchRadius(state, sys));
  const selected =
    visualRadius !== undefined && visualRadius !== radius ? visualGrids : grids;
  let grid = selected.get(state);
  if (!grid) {
    grid = new LightGrid(sys.data.tileSize, (x, y) =>
      opaqueAt(sys.world, state.changesByObjectId, x, y),
    );
    selected.set(state, grid);
  }
  grid.invalidate(obstacleRevision(state));
  let list = lists.get(state);
  if (!list) {
    list = new LightSources();
    lists.set(state, list);
  }
  const sources = list.current;
  sources.length = 0;
  forEachFireSource(state, sys, list.add);
  list.add(
    (Math.floor(state.hero.x / sys.data.tileSize) + 0.5) * sys.data.tileSize,
    (Math.floor(state.hero.y / sys.data.tileSize) + 0.5) * sys.data.tileSize,
    visualRadius ?? radius,
    "held-torch",
  );
  grid.syncElements(state.elements);
  const fires = burning.get(state);
  if (fires)
    for (const [id, fire] of fires) {
      if (fire.until <= state.elapsedSec) fires.delete(id);
      else sources.push(fire);
    }
  grid.sync(
    Math.floor(15 * (1 - darknessAt(state.elapsedSec, sys.data.balance.clock))),
    sources,
  );
  return grid;
}
