import type { LookupDrop } from "@/core/lookupIndex";
import config from "@/data/survivalConfig.json";

const tables = config.enemyLoot.map(({ item, count, healing, maxHp }) => ({
  maxHp: maxHp ?? Number.POSITIVE_INFINITY,
  stock: { [item]: count },
  healing: healing ?? 0,
  rows: [
    { id: item, count, chance: 1 },
    ...(healing ? [{ id: "healing_pickup", count: healing, chance: 1 }] : []),
  ] satisfies LookupDrop[],
}));

/** Survival's existing guaranteed drops are keyed by the unscaled enemy HP. */
export function survivalEnemyLoot(baseHp: number) {
  return tables.find((row) => baseHp <= row.maxHp) ?? tables[tables.length - 1];
}
