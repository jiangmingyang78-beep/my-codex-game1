import { attackSpeedMultiplier } from "@/systems/buffs";
import { difficultyModifiers } from "@/systems/combat/difficultyContracts";
import { isPostureBroken } from "@/systems/combat/riposteState";
import { buildEternalHud } from "@/systems/eternal/eternalHud";
import { heroMaxHp } from "@/systems/itemEffects";
import { getDashCooldownState, hasDashFullness } from "@/systems/movement";
import { torchStance } from "@/systems/world/torchStance";
import { clockLabel, phaseLabel, remainingSec } from "./clock";
import {
  climateForDay,
  pressureForDay,
  pressureMessage,
} from "./cyclePressureSystem";
import { publishInventory } from "./ecs/hudInventory";
import { objectiveLine } from "./ecs/hudObjective";
import {
  BuffTrait,
  CompassTrait,
  DashTrait,
  EternalTrait,
  HudPresenceTrait,
  ObjectiveTrait,
  PlayerVitalsTrait,
  WinterNeedsTrait,
  WorldCycleTrait,
} from "./ecs/hudTraits";
import type { TraitWorld } from "./ecs/traitWorld";
import { ATTR } from "./features/attributes";
import { simFeatures } from "./features/featureRegistry";
import { readAnchorCompass } from "./hudCompass";
import { survivalReadout } from "./survivalCouplingSystem";
import type { RunState, Systems } from "./types";

function availableRestorative(
  state: RunState,
  sys: Systems,
  stat: "hunger" | "light",
): string | null {
  const ids = sys.data.balance.hero.quickUseItemIds;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if ((state.inventory[id] ?? 0) < 1) continue;
    const item = sys.data.items.get(id);
    if (!item) continue;
    let restores = false;
    let unsafe = false;
    for (const effect of item.effects) {
      if (effect?.trigger !== "use" || effect.type !== "restore_stat") continue;
      if (effect.amount < 0 || effect.requiresBelowMax) {
        unsafe = true;
        break;
      }
      if (effect.stat === stat && effect.amount > 0) restores = true;
    }
    if (restores && !unsafe) return `Use ${item.name} (slot ${i + 1}).`;
  }
  return null;
}

/** UI-only thresholds; the existing zero-stat damage rules are unchanged. */
export function buildSurvivalWarnings(state: RunState, sys: Systems) {
  const { hero } = state;
  const { stats } = sys.data.balance;
  const coldContract =
    difficultyModifiers(state).extinguishedDamageIntervalSec !== null;
  return {
    hunger:
      hero.hunger <= stats.hunger.max * 0.25
        ? `${hero.hunger <= 0 ? "Starving" : "Low fullness"}: ${availableRestorative(state, sys, "hunger") ?? "Look for berries or cook food."}`
        : "",
    torch:
      (state.phase === "night" || coldContract) &&
      !hero.inFire &&
      hero.light <= stats.light.max * 0.2
        ? `${hero.light <= 0 ? "Torch out" : "Low torchlight"}: ${hero.light <= 0 && coldContract ? "Losing health. " : ""}${availableRestorative(state, sys, "light") ?? "Get to a lit campfire or relay."}`
        : "",
  };
}

function formatStorm(sec: number): string {
  const total = Math.max(0, Math.ceil(sec));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function publishHudTraits(
  world: TraitWorld,
  entity: number,
  state: RunState,
  sys: Systems,
): void {
  world.begin();
  try {
    const { balance } = sys.data;
    const { hero } = state;
    const eternal = buildEternalHud(state, sys);
    const presence = world.draft(entity, HudPresenceTrait);
    presence.eternal = eternal !== null;
    presence.prep = eternal?.phase === "prep";
    world.commit(entity, HudPresenceTrait);

    const vitals = world.draft(entity, PlayerVitalsTrait);
    vitals.hp = hero.hp;
    vitals.maxHp = simFeatures.modify(
      state,
      ATTR.maxHp,
      heroMaxHp(sys.data, state.inventory, state.heroId),
    );
    vitals.hunger = hero.hunger;
    vitals.maxHunger = balance.stats.hunger.max;
    vitals.light = hero.light;
    vitals.maxLight = balance.stats.light.max;
    vitals.inFire = hero.inFire;
    vitals.extinguishedTorchHurts =
      difficultyModifiers(state).extinguishedDamageIntervalSec !== null;
    const warnings = buildSurvivalWarnings(state, sys);
    vitals.lowHunger = warnings.hunger;
    vitals.lowTorch = warnings.torch;
    world.commit(entity, PlayerVitalsTrait);

    const cycle = world.draft(entity, WorldCycleTrait);
    cycle.phase = state.phase;
    cycle.dayLabel = phaseLabel(state.day, state.phase);
    cycle.clock = clockLabel(state.elapsedSec, balance);
    cycle.regionName =
      sys.data.regions.get(state.regionId)?.name ?? state.regionId;
    cycle.stormRemainingSec = Math.ceil(
      remainingSec(state.elapsedSec, balance),
    );
    cycle.clockText =
      eternal?.clockText ?? `${cycle.dayLabel} · ${cycle.clock}`;
    cycle.threatText =
      eternal?.threatText ??
      `${cycle.regionName}  ·  Storm ${formatStorm(cycle.stormRemainingSec)}`;
    world.commit(entity, WorldCycleTrait);
    world.draft(entity, ObjectiveTrait).text =
      eternal?.objective ?? objectiveLine(state, sys);
    world.commit(entity, ObjectiveTrait);
    world.draft(entity, EternalTrait).hud = eternal;
    world.commit(entity, EternalTrait);

    const dash = getDashCooldownState(state, sys);
    const dashView = world.draft(entity, DashTrait);
    dashView.cooldown = dash.remainingSec;
    dashView.fueled = hasDashFullness(state);
    dashView.blocked = isPostureBroken(state);
    world.commit(entity, DashTrait);
    publishInventory(world, entity, state, sys, dash);
    publishCondition(world, entity, state, eternal !== null);
    publishBuffs(world, entity, state);

    const compass = readAnchorCompass(state, sys);
    if (compass) {
      Object.assign(world.draft(entity, CompassTrait), compass);
      world.commit(entity, CompassTrait);
    } else world.clear(entity, CompassTrait);
    simFeatures.publishTraits(state, sys, world, entity);
  } finally {
    world.end();
  }
}

function publishCondition(
  world: TraitWorld,
  entity: number,
  state: RunState,
  eternal: boolean,
): void {
  if (eternal || !state.survivalCondition) {
    world.clear(entity, WinterNeedsTrait);
    return;
  }
  const draft = world.draft(entity, WinterNeedsTrait);
  Object.assign(
    draft,
    survivalReadout(state.survivalCondition, state.inventory),
  );
  draft.season = climateForDay(state.day).season.name;
  draft.forecast = pressureForDay(state.day)
    .map((entry) => pressureMessage(entry, state.day))
    .join(" ");
  world.commit(entity, WinterNeedsTrait);
}

function publishBuffs(
  world: TraitWorld,
  entity: number,
  state: RunState,
): void {
  const draft = world.draft(entity, BuffTrait);
  const torch = torchStance(state);
  draft.torch = torch.stance;
  draft.torchSeconds = Math.ceil(torch.remainingSec);
  draft.lightBuff = draft.attackBuff = 0;
  for (const key in state.buffs) {
    const buff = state.buffs[key];
    if (buff.effect === "attack_speed_multiplier")
      draft.attackBuff = Math.max(
        draft.attackBuff,
        Math.ceil(buff.remainingSec),
      );
    else
      draft.lightBuff = Math.max(draft.lightBuff, Math.ceil(buff.remainingSec));
  }
  draft.attackSpeedMultiplier =
    draft.attackBuff > 0 ? attackSpeedMultiplier(state) : 1;
  world.commit(entity, BuffTrait);
}
