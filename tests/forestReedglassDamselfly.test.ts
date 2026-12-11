import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/forestReedglassDamselfly.json";
import { freshForest } from "@/features/forestEdge/sim/state";
import { drawReedglassNurseries } from "@/features/forestEdge/view/reedglassArt";

test("A reed nursery attracts Reedglass Damselfly only in exposed daylight", () => {
	const state = freshForest();
	const ink = art.palette.l;
	let onMap: number[][] = [];
	const rect = (color: string, x: number, y: number) => {
		if (color === ink) onMap.push([x, y]);
	};
	const render = (tick: number) => {
		onMap = [];
		drawReedglassNurseries(rect, state, tick);
		return onMap;
	};
	state.day = 3;
	assert.deepEqual(render(0), []);
	state.water.pools.north.nursery = true;
	const atRest = render(0);
	assert.equal(atRest.length, 1);
	assert.deepEqual(render(0), atRest);
	assert.deepEqual(render(2.75), [[atRest[0][0] + 5, atRest[0][1] - 4]]);
	state.day = 2;
	assert.deepEqual(render(0), []);
});
