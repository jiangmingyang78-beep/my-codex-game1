import assert from "node:assert/strict";
import { test } from "node:test";
import { interact } from "@/features/forestEdge/sim/commands";
import { freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";

test("nursery inspection reports only the wood currently short at the exposed bed", () => {
	const state = freshForest();
	const { bed } = geography.shore.north;
	const cost = geography.habitat.nurseryWood;
	state.day = 3;
	state.player = { ...bed };
	state.wood = cost - 1;
	const check = () => interact(state, "water-read-shoal");
	const build = () => interact(state, "water-build-nursery");

	assert.ok(check());
	assert.match(state.last, /Need 1 more wood to weave a reed nursery/);
	assert.doesNotMatch(state.water.notes["shoal-north"]!.label, /more wood/);
	assert.equal(build(), false);
	assert.equal(state.wood, cost - 1);
	assert.equal(state.water.pools.north.nursery, false);

	state.wood = cost;
	assert.ok(check());
	assert.doesNotMatch(state.last, /more wood/);
	assert.ok(build());
	assert.equal(state.wood, 0);
	assert.equal(state.water.pools.north.nursery, true);
	assert.ok(check());
	assert.doesNotMatch(state.last, /more wood/);
	assert.equal(build(), false);
});
