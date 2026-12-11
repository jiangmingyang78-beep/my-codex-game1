import { survivalLookupName } from "./survivalLookupIndex.js";

export function survivalEnemyDetails(run, index, enemy) {
  if (enemy.hp <= 0 || !run.enemies.includes(enemy)) return null;
  const def = enemy._def;
  if (!def) return null;
  const loot = index.enemyDrops(enemy.enemyId);
  const health = enemy.hp < 0.01 ? "<0.01" : Number(enemy.hp.toFixed(2));
  return {
    title: def.name,
    rows: [
      ["Health", `${health} / ${enemy.max}`],
      ...loot.map((drop) => [
        survivalLookupName(run, drop.id),
        `×${drop.count} · ${drop.chance === 1 ? "Guaranteed drop" : `${drop.chance * 100}% drop chance`}`,
      ]),
      ...(!loot.length ? [["Drops", "None"]] : []),
    ],
  };
}
