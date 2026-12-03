import { difficultyModifiers } from "@/systems/combat/difficultyContracts";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import type { EternalHud } from "@/systems/eternal/eternalTypes";
import { bucklerBlockCooldown, heroMaxHp } from "@/systems/itemEffects";
import { getDashCooldownState, hasDashFullness } from "@/systems/movement";
import { getBucklerCooldownSec } from "@/systems/survival";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/beacon";
import { torchStance } from "@/systems/world/torchStance";
import { type AnchorCompassReading, readAnchorCompass } from "./anchorCompass";
import { clockLabel, phaseLabel, remainingSec } from "./clock";
import {
  climateForDay,
  pressureForDay,
  pressureMessage,
} from "./cyclePressureSystem";
import { survivalReadout } from "./survivalReadout";
import { buildSurvivalWarnings } from "./survivalWarnings";
import type { RunState, Systems } from "./types";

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
    maxHp: heroMaxHp(sys.data, state.inventory, state.heroId),
    hunger: state.hero.hunger,
    maxHunger: balance.stats.hunger.max,
    light: state.hero.light,
    maxLight: balance.stats.light.max,
    ...(difficultyModifiers(state).extinguishedDamageIntervalSec !== null && {
      extinguishedTorchHurts: true,
    }),
    torch: { ...torchStance(state) },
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
