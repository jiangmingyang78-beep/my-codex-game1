import type { GameData, ItemEffect } from "@/core/dataTypes";
import { getHero } from "@/core/gameData";
import type { Inventory } from "@/core/types";

type OwnedStat = Extract<ItemEffect, { type: "add_owned_stat" }>["stat"];

type FastEffect = "light_radius_multiplier" | "periodic_block";
const equipmentIndex = new WeakMap<
  GameData["items"],
  Map<FastEffect, string | null>
>();

/** The catalog is read-only; a null entry keeps inventory traversal order for multi-item effects. */
function effectOwner(data: GameData, type: FastEffect) {
  let index = equipmentIndex.get(data.items);
  if (!index) {
    index = new Map();
    for (const [id, item] of data.items) {
      for (const effect of item.effects) {
        const kind = effect.type;
        if (kind !== "light_radius_multiplier" && kind !== "periodic_block")
          continue;
        const old = index.get(kind);
        if (old === undefined) index.set(kind, id);
        else if (old !== id) index.set(kind, null);
      }
    }
    equipmentIndex.set(data.items, index);
  }
  return index.get(type);
}

const noEntries: readonly (readonly [string, number])[] = [];
function relevantInventory(
  data: GameData,
  inventory: Inventory,
  type: FastEffect,
): readonly (readonly [string, number])[] {
  const id = effectOwner(data, type);
  if (id === null) return Object.entries(inventory);
  if (
    id === undefined ||
    !Object.prototype.propertyIsEnumerable.call(inventory, id)
  )
    return noEntries;
  return [[id, inventory[id]]];
}

export function ownedStatBonus(
  data: GameData,
  inventory: Inventory,
  stat: OwnedStat,
): number {
  let bonus = 0;
  for (const id in inventory) {
    if (!Object.hasOwn(inventory, id) || inventory[id] <= 0) continue;
    const effects = data.items.get(id)?.effects;
    if (!effects) continue;
    for (const effect of effects) {
      if (effect.type === "add_owned_stat" && effect.stat === stat)
        bonus += effect.value;
    }
  }
  return bonus;
}

export function heroMaxHp(
  data: GameData,
  inventory: Inventory,
  heroId?: string,
): number {
  return (
    data.balance.stats.hp.max +
    (getHero(data, heroId).traits.maxHpDelta ?? 0) +
    ownedStatBonus(data, inventory, "maxHp")
  );
}

export function heroLightRadiusMultiplier(
  data: GameData,
  inventory: Inventory,
  heroId?: string,
): number {
  let multiplier = getHero(data, heroId).traits.lightRadiusMult ?? 1;
  for (const [id, count] of relevantInventory(
    data,
    inventory,
    "light_radius_multiplier",
  )) {
    if (count <= 0) continue;
    for (const effect of data.items.get(id)?.effects ?? []) {
      if (effect.type === "light_radius_multiplier")
        multiplier *= effect.multiplier;
    }
  }
  return multiplier;
}

/** Shortest periodic block cooldown among owned equipment, or null if none is owned. */
export function bucklerBlockCooldown(
  data: GameData,
  inventory: Inventory,
): number | null {
  let best: number | null = null;
  for (const [id, count] of relevantInventory(
    data,
    inventory,
    "periodic_block",
  )) {
    if (count <= 0) continue;
    for (const effect of data.items.get(id)?.effects ?? []) {
      if (effect.type === "periodic_block") {
        best =
          best === null
            ? effect.cooldownSec
            : Math.min(best, effect.cooldownSec);
      }
    }
  }
  return best;
}

export function heroMoveSpeedMultiplier(
  data: GameData,
  inventory: Inventory,
): number {
  return 1 + ownedStatBonus(data, inventory, "moveSpeedBonus");
}
