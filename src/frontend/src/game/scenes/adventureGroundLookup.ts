import type { GroundLoot } from "@/core/types";

type Point = { x: number; y: number };

export function pickGroundLoot(
  drops: Record<string, GroundLoot>,
  aim: Point,
  closerThanSq: number,
) {
  let nearest: string | undefined;
  let best = closerThanSq;
  for (const [id, drop] of Object.entries(drops)) {
    const sq = (drop.x - aim.x) ** 2 + (drop.y - 2 - aim.y) ** 2;
    if (sq >= best) continue;
    nearest = id;
    best = sq;
  }
  return nearest === undefined
    ? null
    : { key: `loot:${nearest}`, lootId: nearest };
}

export function groundLootDetails(
  drop: GroundLoot | undefined,
  name: (id: string) => string,
) {
  return drop
    ? {
        title: name(drop.itemId),
        rows: [["On the ground", String(drop.count)]],
      }
    : null;
}
