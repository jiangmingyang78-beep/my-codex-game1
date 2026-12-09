import { packRules } from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";

export function tradeSlotShortfall(survival, after) {
  const { slots, stackSize } = packRules;
  const packedLength = (stock) =>
    syncPack(survival.packSlots, stock, slots, stackSize).length;
  return Math.max(0, packedLength(after) - packedLength(survival.stock));
}

export function canAcceptTrade(survival, after) {
  return tradeSlotShortfall(survival, after) === 0;
}
