import assert from "node:assert/strict";
import { test } from "node:test";
import { ENEMY_TEXTURE_DEFS } from "@/vfx/enemyTextures.js";

test("the Frost Crow keeps its existing tile frame and gains a left-facing bill", () => {
	const art = ENEMY_TEXTURE_DEFS.find((def) => def.key === "enemy:frost_crow");
	assert.ok(art);
	assert.deepEqual(
		[art.size, art.anchorX, art.anchorY, art.refine],
		[16, 8, 12, "pad"],
	);
	const rows = art.pattern.split(" ");
	assert.equal(rows.length, 9);
	for (const row of rows) {
		assert.equal(row.length, 14);
		for (const cell of row) assert.ok(cell === "." || cell in art.palette);
	}
	assert.match(rows[3], /^oyyo/);
	assert.match(rows[8], /^\.{7}o\.\.o\.{3}$/);
});
