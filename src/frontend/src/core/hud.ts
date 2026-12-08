import spatialConfig from "@/data/spatialGradient.json";
import { difficultyModifiers } from "@/systems/combat/difficultyContracts";
import { isPostureBroken } from "@/systems/combat/riposteState";
import {
  type EternalHud,
  isEternalRun,
} from "@/systems/eternal/eternalRuntime";
import {
  type InkHudState,
  buildInkHud,
  inkAdjustedMaxHp,
} from "@/systems/ink/inkWorldSim";
import { bucklerBlockCooldown, heroMaxHp } from "@/systems/itemEffects";
import { getDashCooldownState, hasDashFullness } from "@/systems/movement";
import { getBucklerCooldownSec } from "@/systems/survival";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/dawn";
import { torchStance } from "@/systems/world/torchStance";
import { clockLabel, phaseLabel, remainingSec } from "./clock";
import {
  climateForDay,
  pressureForDay,
  pressureMessage,
} from "./cyclePressureSystem";
import { survivalReadout } from "./survivalCouplingSystem";
import type { RunState, Systems } from "./types";

export interface AnchorCompassReading {
  readonly title: string;
  readonly bearingDeg: number;
  readonly distanceTiles: number;
  readonly signal: number;
}

export function readAnchorCompass(
  state: RunState,
  sys: Systems,
): AnchorCompassReading | undefined {
  const { compass } = spatialConfig;
  if (!state.inventory[compass.itemId]) return;
  const { world } = sys;
  const beacon = world.objects.get(sys.data.worldObjects.finalBeaconId);
  let target = beacon && { x: beacon.x, y: beacon.y, title: compass.title };
  if (!target) {
    let farthest = -1;
    for (const region of world.regions) {
      const x = ((region.x0 + region.x1 + 1) * world.tileSize) / 2;
      const y = ((region.y0 + region.y1 + 1) * world.tileSize) / 2;
      const distance = Math.hypot(x - world.campfire.x, y - world.campfire.y);
      if (distance <= farthest) continue;
      farthest = distance;
      target = {
        x,
        y,
        title: sys.data.regions.get(region.id)?.name ?? region.id,
      };
    }
  }
  if (!target) return;
  const dx = target.x - state.hero.x;
  const dy = target.y - state.hero.y;
  const distanceTiles = Math.hypot(dx, dy) / world.tileSize;
  return {
    title: target.title,
    bearingDeg: distanceTiles ? (Math.atan2(dx, -dy) * 180) / Math.PI : 0,
    distanceTiles,
    signal:
      1 / (1 + (distanceTiles / compass.feedbackRange) ** compass.falloff),
  };
}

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

export interface HudEquipmentItem {
  id: string;
  name: string;
  description: string;
  /** / Express permanent entry into force, 0 sign in place, positive sign in remaining cooling seconds. */
  cooldownSec: number | null;
  maxCooldownSec: number | null;
}

export interface HudModel {
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  light: number;
  maxLight: number;
  extinguishedTorchHurts?: boolean;
  torch?: ReturnType<typeof torchStance>;
  ink?: InkHudState;
  inFire: boolean;
  phase: "day" | "night";
  day: number;
  clock: string;
  /** The current in-game day or night with its cycle number. */
  dayLabel: string;
  stormRemainingSec: number;
  campLevel: number;
  /** Seals collected out of total, e.g. "1/2". */
  sealText: string;
  regionName: string;
  quickSlots: { slot: number; itemId: string; name: string; count: number }[];
  buffSecondsLeft: number;
  attackSpeedBuffSecondsLeft: number;
  equipment: HudEquipmentItem[];
  survivalWarnings: ReturnType<typeof buildSurvivalWarnings>;
  dashCooldown: number;
  canFuelDash: boolean;
  dashBlockedByPosture?: true;
  compass?: AnchorCompassReading;
  coupling?: ReturnType<typeof survivalReadout> & {
    season: string;
    forecast: string;
  };
  /** Present only in Eternal Mode: replaces the storm clock and objective. */
  eternal?: EternalHud;
}

function buildEquipment(
  state: RunState,
  sys: Systems,
  dash: ReturnType<typeof getDashCooldownState>,
): HudEquipmentItem[] {
  return sys.data.itemList
    .filter(
      (item) =>
        item.type === "equipment" && (state.inventory[item.id] ?? 0) > 0,
    )
    .map((item): HudEquipmentItem => {
      const { id, name, description } = item;
      const view = { id, name, description };
      if (id === "iron_buckler") {
        return {
          ...view,
          cooldownSec: getBucklerCooldownSec(state, sys),
          maxCooldownSec: bucklerBlockCooldown(sys.data, state.inventory),
        };
      }
      if (id === "iron_boots") {
        return {
          ...view,
          cooldownSec: dash.remainingSec,
          maxCooldownSec: dash.maxSec,
        };
      }
      return { ...view, cooldownSec: null, maxCooldownSec: null };
    })
    .sort(
      (a, b) => Number(b.cooldownSec !== null) - Number(a.cooldownSec !== null),
    );
}

function buildQuickSlots(
  state: RunState,
  sys: Systems,
): HudModel["quickSlots"] {
  const slots: HudModel["quickSlots"] = [];
  const ids = sys.data.balance.hero.quickUseItemIds;
  for (let i = 0; i < ids.length; i++) {
    if (!(i in ids)) continue;
    const itemId = ids[i];
    const count = state.inventory[itemId] ?? 0;
    const slot = i + 1;
    if (slot <= 4 || count > 0) {
      slots.push({
        slot,
        itemId,
        name: sys.data.items.get(itemId)?.name ?? itemId,
        count,
      });
    }
  }
  return slots;
}

/** Read-only view data for the HUD (allocates; call at HUD refresh rate, not per physics step). */
export function buildHudModel(state: RunState, sys: Systems): HudModel {
  const { balance } = sys.data;
  const dash = getDashCooldownState(state, sys);
  let buff = 0;
  let attackSpeedBuff = 0;
  for (const active of Object.values(state.buffs)) {
    if (active.effect === "attack_speed_multiplier")
      attackSpeedBuff = Math.max(attackSpeedBuff, active.remainingSec);
    else buff = Math.max(buff, active.remainingSec);
  }
  return {
    hp: state.hero.hp,
    maxHp: inkAdjustedMaxHp(
      state,
      heroMaxHp(sys.data, state.inventory, state.heroId),
    ),
    hunger: state.hero.hunger,
    maxHunger: balance.stats.hunger.max,
    light: state.hero.light,
    maxLight: balance.stats.light.max,
    ...(difficultyModifiers(state).extinguishedDamageIntervalSec !== null && {
      extinguishedTorchHurts: true,
    }),
    torch: { ...torchStance(state) },
    ink: buildInkHud(state, sys),
    inFire: state.hero.inFire,
    phase: state.phase,
    day: state.day,
    clock: clockLabel(state.elapsedSec, balance),
    dayLabel: phaseLabel(state.day, state.phase),
    stormRemainingSec: remainingSec(state.elapsedSec, balance),
    campLevel: state.campLevel,
    sealText: `${countBeaconSeals(state)}/${BEACON_SEAL_IDS.length}`,
    regionName: sys.data.regions.get(state.regionId)?.name ?? state.regionId,
    quickSlots: buildQuickSlots(state, sys),
    buffSecondsLeft: buff,
    attackSpeedBuffSecondsLeft: attackSpeedBuff,
    equipment: buildEquipment(state, sys, dash),
    survivalWarnings: buildSurvivalWarnings(state, sys),
    dashCooldown: dash.remainingSec,
    canFuelDash: hasDashFullness(state),
    ...(isPostureBroken(state) && { dashBlockedByPosture: true as const }),
    compass: readAnchorCompass(state, sys),
    coupling:
      state.survivalCondition && !isEternalRun(state)
        ? {
            ...survivalReadout(state.survivalCondition, state.inventory),
            season: climateForDay(state.day).season.name,
            forecast: pressureForDay(state.day)
              .map((entry) => pressureMessage(entry, state.day))
              .join(" "),
          }
        : undefined,
  };
}
