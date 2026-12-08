import type { RecipeDef } from "@/core/dataTypes";
import type { RunState, Systems } from "@/core/types";
import { countOf, freeSpace } from "./inventory";

/** Shared batch limit for the preview and the transaction. */
export function itemCraftBatchCount(
  recipe: RecipeDef,
  data: Systems["data"],
  inventory: RunState["inventory"],
  unlitRelays: () => number,
): number {
  const out = recipe.output;
  if (out.type !== "item" || recipe.constraints?.uniqueOutput) return 1;
  const room = freeSpace(data, inventory, out.id);
  const added = out.count - (recipe.inputs[out.id] ?? 0);
  const limits = Object.entries(recipe.inputs).map(([id, need]) =>
    Math.floor(countOf(inventory, id) / need),
  );
  if (added > 0) limits.push(Math.floor(room / added));
  if (recipe.constraints?.inventoryCapSource === "unlit_relay_socket_count") {
    limits.push(
      Math.floor((unlitRelays() - countOf(inventory, out.id)) / out.count),
    );
  }
  const maximum = Math.min(...limits);
  return Number.isFinite(maximum) ? Math.max(1, maximum) : 1;
}
