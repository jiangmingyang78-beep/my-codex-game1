import { survivalLookupName } from "./survivalLookupIndex.js";

export function survivalEnemyDetails(run, index, enemy) {
  if (enemy.hp <= 0 || !run.enemies.includes(enemy)) return null;
  const def = enemy._def;
  if (!def) return null;
  const loot = index.enemyDrops(enemy.enemyId);
  return {
    title: def.name,
    rows: [
      ["Health", `${enemy.hp} / ${enemy.max}`],
      ...loot.map((drop) => [
        survivalLookupName(run, drop.id),
        `×${drop.count} · ${drop.chance * 100}%`,
      ]),
      ...(!loot.length ? [["Drops", "None"]] : []),
    ],
  };
}
