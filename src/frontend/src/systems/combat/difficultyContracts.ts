import { checkpointMemory } from "@/core/checkpointMemory";
import type { GameData } from "@/core/dataTypes";
import { EVT } from "@/core/events";
import type { GameEvent, RunState } from "@/core/types";

interface ContractModifiers {
  fuelDrainMultiplier: number;
  extinguishedDamageIntervalSec: number | null;
  enemyWindupMultiplier: number;
  iceOnDeath: boolean;
  campHealingMultiplier: number;
  fuelLossOnHit: number;
  hungerDrainMultiplier: number;
}

export interface DifficultyContract {
  id: string;
  name: string;
  desc: string;
  heat: number;
  rewardBonus: number;
  effects: Partial<Omit<ContractModifiers, "extinguishedDamageIntervalSec">> & {
    extinguishedDamageIntervalSec?: number;
  };
}

interface ContractTotals extends ContractModifiers {
  heat: number;
  rewardMultiplier: number;
}

const standard: Readonly<ContractTotals> = Object.freeze({
  heat: 0,
  rewardMultiplier: 1,
  fuelDrainMultiplier: 1,
  extinguishedDamageIntervalSec: null,
  enemyWindupMultiplier: 1,
  iceOnDeath: false,
  campHealingMultiplier: 1,
  fuelLossOnHit: 0,
  hungerDrainMultiplier: 1,
});

type Catalog = ReadonlyMap<string, DifficultyContract>;

export function aggregateDifficultyContracts(
  ids: readonly string[],
  catalog: Catalog,
): Readonly<ContractTotals> {
  const selected = new Set(ids);
  const totals = { ...standard };
  // Catalog order makes equivalent selections produce the same floating-point results.
  for (const { id, heat, rewardBonus, effects } of catalog.values()) {
    if (!selected.has(id)) continue;
    totals.heat += heat;
    totals.rewardMultiplier += rewardBonus;
    totals.fuelDrainMultiplier *= effects.fuelDrainMultiplier ?? 1;
    totals.enemyWindupMultiplier *= effects.enemyWindupMultiplier ?? 1;
    totals.campHealingMultiplier *= effects.campHealingMultiplier ?? 1;
    totals.hungerDrainMultiplier *= effects.hungerDrainMultiplier ?? 1;
    totals.fuelLossOnHit += effects.fuelLossOnHit ?? 0;
    totals.iceOnDeath ||= effects.iceOnDeath ?? false;
    if (effects.extinguishedDamageIntervalSec !== undefined) {
      totals.extinguishedDamageIntervalSec = Math.min(
        totals.extinguishedDamageIntervalSec ?? Number.POSITIVE_INFINITY,
        effects.extinguishedDamageIntervalSec,
      );
    }
  }
  return totals;
}

interface ContractProgress {
  kills: number;
  consumables: number;
}

interface ContractArchive extends ContractProgress {
  ids: readonly string[];
}

const active = checkpointMemory<
  RunState,
  { archive: ContractArchive; totals: Readonly<ContractTotals> }
>();

export function restoreDifficultyContracts(
  run: RunState,
  catalog: Catalog,
  value: unknown,
): void {
  if (!value || typeof value !== "object" || !("ids" in value)) return;
  if (!Array.isArray(value.ids)) return;
  const ids = [...new Set(value.ids)].filter(
    (id): id is string => typeof id === "string" && catalog.has(id),
  );
  if (!ids.length) return;
  const count = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;
  active.set(run, {
    totals: aggregateDifficultyContracts(ids, catalog),
    archive: {
      ids,
      kills: count("kills" in value ? value.kills : 0),
      consumables: count("consumables" in value ? value.consumables : 0),
    },
  });
}

export function contractArchive(run: RunState): ContractArchive | undefined {
  return active.get(run)?.archive;
}

export function difficultyModifiers(run: RunState): Readonly<ContractTotals> {
  return active.get(run)?.totals ?? standard;
}

const consumables = new Set(["food", "medicine", "consumable"]);

export function isConsumableCraft(event: GameEvent, data: GameData) {
  if (
    event.type !== EVT.craftDone ||
    typeof event.payload.recipeId !== "string"
  )
    return false;
  const output = data.recipes.get(event.payload.recipeId)?.output;
  const item = output?.type === "item" && data.items.get(output.id);
  return !!item && consumables.has(item.type);
}

export function settleContractEvents(
  run: RunState,
  events: readonly GameEvent[],
  data: GameData,
) {
  const archive = contractArchive(run);
  if (!archive) return;
  for (const event of events) {
    if (event.type === EVT.enemyDefeated) archive.kills++;
    else if (isConsumableCraft(event, data)) archive.consumables++;
  }
}

export function contractRewardBonus(run: RunState): ContractProgress {
  const archive = contractArchive(run);
  const multiplier = difficultyModifiers(run).rewardMultiplier;
  const extra = (count: number) => Math.floor(count * (multiplier - 1) + 1e-9);
  return {
    kills: archive ? extra(archive.kills) : 0,
    consumables: archive ? extra(archive.consumables) : 0,
  };
}
