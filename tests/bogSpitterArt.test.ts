import assert from "node:assert/strict";
import { test } from "node:test";
import { ENEMY_TEXTURE_DEFS } from "@/vfx/enemyTextures.js";

test("Bog Spitter has a low forward snout and keeps its texture anchor", () => {
	const art = ENEMY_TEXTURE_DEFS.find((def) => def.key === "enemy:bog_spitter");
	assert.ok(art);
	assert.deepEqual(
		[art.size, art.anchorX, art.anchorY, art.refine],
		[16, 8, 13, "pad"],
	);
	const rows = art.pattern.split(" ");
	assert.equal(rows.length, 10);
	for (const row of rows) {
		assert.equal(row.length, 14);
		for (const cell of row) assert.ok(cell === "." || cell in art.palette);
	}
	assert.equal(rows.map((row) => row.lastIndexOf("o")).indexOf(13), 5);
	assert.match(rows[9], /^\.\.oo\.\.\.\.oo\.\.\.\.$/);
});
