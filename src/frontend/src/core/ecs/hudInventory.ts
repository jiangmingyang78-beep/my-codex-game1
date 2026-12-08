import { bucklerBlockCooldown } from "@/systems/itemEffects";
import { getBucklerCooldownSec } from "@/systems/survival";
import type { RunState, Systems } from "../types";
import {
  EquipmentTrait,
  type HudEquipmentItem,
  InventorySummaryTrait,
  type QuickSlot,
} from "./hudTraits";
import type { TraitWorld } from "./traitWorld";

export function publishInventory(
  world: TraitWorld,
  entity: number,
  state: RunState,
  sys: Systems,
  dash: { remainingSec: number; maxSec: number },
): void {
  const draft = world.draft(entity, InventorySummaryTrait);
  const ids = sys.data.balance.hero.quickUseItemIds;
  let slots: QuickSlot[] | undefined;
  let cursor = 0;
  for (let i = 0; i < ids.length; i++) {
    const itemId = ids[i];
    const count = state.inventory[itemId] ?? 0;
    if (i >= 4 && count === 0) continue;
    const name = sys.data.items.get(itemId)?.name ?? itemId;
    const old = draft.slots[cursor];
    if (
      old?.slot !== i + 1 ||
      old.itemId !== itemId ||
      old.name !== name ||
      old.count !== count
    ) {
      slots ??= draft.slots.slice();
      slots[cursor] = Object.freeze({ slot: i + 1, itemId, name, count });
    }
    cursor++;
  }
  if (slots || draft.slots.length !== cursor) {
    slots ??= draft.slots.slice();
    slots.length = cursor;
    draft.slots = Object.freeze(slots);
  }
  world.commit(entity, InventorySummaryTrait);
  publishEquipment(world, entity, state, sys, dash);
}

function publishEquipment(
  world: TraitWorld,
  entity: number,
  state: RunState,
  sys: Systems,
  dash: { remainingSec: number; maxSec: number },
): void {
  const draft = world.draft(entity, EquipmentTrait);
  let items: HudEquipmentItem[] | undefined;
  let cursor = 0;
  const buckler = getBucklerCooldownSec(state, sys);
  for (let active = 1; active >= 0; active--) {
    for (const item of sys.data.itemList) {
      const { id, name, description } = item;
      if (item.type !== "equipment" || !(state.inventory[id] > 0)) continue;
      const cooldownSec =
        id === "iron_boots"
          ? dash.remainingSec
          : id === "iron_buckler"
            ? buckler
            : null;
      if (Number(cooldownSec !== null) !== active) continue;
      const maxCooldownSec =
        id === "iron_boots"
          ? dash.maxSec
          : id === "iron_buckler"
            ? bucklerBlockCooldown(sys.data, state.inventory)
            : null;
      const old = draft.items[cursor];
      if (
        old?.id !== id ||
        old.name !== name ||
        old.description !== description ||
        old.cooldownSec !== cooldownSec ||
        old.maxCooldownSec !== maxCooldownSec
      ) {
        items ??= draft.items.slice();
        items[cursor] = Object.freeze({
          id,
          name,
          description,
          cooldownSec,
          maxCooldownSec,
        });
      }
      cursor++;
    }
  }
  if (items || draft.items.length !== cursor) {
    items ??= draft.items.slice();
    items.length = cursor;
    draft.items = Object.freeze(items);
  }
  world.commit(entity, EquipmentTrait);
}
