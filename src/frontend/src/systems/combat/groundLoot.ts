import type { RunState } from "@/core/types";

export function spawnLoot(
  state: RunState,
  itemId: string,
  count: number,
  x: number,
  y: number,
  pickupId: string | null,
): void {
  const id = pickupId ?? `loot_${state.idCounter++}`;
  state.groundLoot[id] = {
    id,
    itemId,
    count,
    x,
    y,
    pickupId,
    refusedNotified: false,
  };
}
