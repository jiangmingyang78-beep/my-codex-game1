import assert from "node:assert/strict";
import { test } from "node:test";
import { createSurvivalSeedEnemy } from "@/shared/monsterCatalog.js";
import { createCombatStrikes } from "@/survival/combatStrikes.js";
import { survivalEnemyDetails } from "@/survival/survivalEnemyDetails.js";

test("a real charm-enhanced hit stays exact while the F1 row is rounded", () => {
	const enemy = createSurvivalSeedEnemy("ash_wolf", 136, 248, 0);
	Object.assign(enemy, { raid: true });
	const run = {
		enemies: [enemy],
		player: { x: 112, y: 248 },
		survival: { stock: { peachwood_charm: 1 } },
	};
	const index = { enemyDrops: () => [] };
	const strikes = createCombatStrikes({
		getState: () => run,
		sparks: () => {},
	});
	const health = () => survivalEnemyDetails(run, index, enemy)?.rows[0];
	assert.deepEqual(health(), ["Health", "4 / 4"]);
	strikes.strikeEnemy(enemy, 2, 1, 0);
	const exact = 4 - 2 * 1.35;
	assert.equal(enemy.hp, exact);
	assert.deepEqual(health(), ["Health", "1.3 / 4"]);
	assert.equal(enemy.hp, exact);
	enemy.hp = 0.004;
	assert.deepEqual(health(), ["Health", "<0.01 / 4"]);
	assert.equal(enemy.hp, 0.004);
	enemy.hp = 0;
	assert.equal(survivalEnemyDetails(run, index, enemy), null);
});
