import { packRules } from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";

export function canAcceptTrade(survival, after) {
  const { slots, stackSize } = packRules;
  const packedLength = (stock) =>
    syncPack(survival.packSlots, stock, slots, stackSize).length;
  return packedLength(after) <= packedLength(survival.stock);
}
