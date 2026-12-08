import assert from "node:assert/strict";
import test from "node:test";
import {
	computeStateDigest,
	type CommandTape,
	type Entry,
} from "@/core/commandTape";
import { packMove } from "@/core/commandTapeInput";
import { ReplayRunner } from "@/core/replayRunner";
import { encodeRun } from "@/core/runSaveEnvelope";
import { getInkState } from "@/features/ink/sim/inkPolarity";

const tape = (entries: Entry[], heroId = "lin_tinder"): CommandTape => ({
	version: 1,
	seed: 42,
	mode: "adventure",
	heroId,
	entries,
});
const move = (tick: number, x: number, y: number): Entry => [
	tick,
	"move",
	packMove(x, y),
];
const gather = tape(
	[
		move(1, 127, 0),
		[29, "interact", null],
		move(30, -127, 0),
		move(59, 0, 0),
		[59, "panel", { type: "craft", id: "cook_roast_meat" }],
		move(60, 127, 110),
		move(281, 127, -24),
		[282, "attack", null],
		move(285, 0, 0),
		[320, "attack", null],
		[375, "end", null],
	],
	"corvus_hunt",
);
const ink = tape([
	[1, "ink", "step_stage"],
	[36, "ink", "step_stage"],
	[71, "ink", "step_stage"],
	[106, "ink", "step_stage"],
	[107, "ink", "reshape_invert"],
	[108, "interact", null],
	[111, "ink", "revert_color"],
	[120, "end", null],
]);
const saving = tape([
	move(1, 93, 0),
	move(28, 0, 0),
	[55, "attack", null],
	move(61, -101, 24),
	[70, "item", "ration"],
	move(86, 0, 0),
	[96, "end", null],
]);

function runFrames(runner: ReplayRunner, frames: readonly number[]) {
	const hashes: string[] = [];
	const events = [];
	for (const tick of frames) {
		const sim = runner.seekToTick(tick);
		hashes.push(computeStateDigest(sim.state.view, sim.state.systems.data));
		events.push(...sim.state.drainEvents());
	}
	return { hashes, events };
}

function report(
	name: string,
	start: number,
	hashes: string[],
	tape: CommandTape,
) {
	console.log(
		name,
		(performance.now() - start).toFixed(2) + " ms",
		hashes.join(" "),
		Buffer.byteLength(JSON.stringify(tape)) + " bytes",
	);
}

test("golden 1 | camp harvest, craft and combat", () => {
	const start = performance.now();
	const r = new ReplayRunner(gather);
	const { hashes, events } = runFrames(r, [29, 59, 230, 375]);
	assert.deepEqual(hashes, ["5312b054", "f8a4bb65", "ad44381b", "4275646c"]);
	assert.ok(
		r.simulation.state.view.enemiesById.camp_edge_weasel.playerInteracted,
	);
	for (const type of [
		"resource.collected",
		"craft.done",
		"combat.swing",
		"combat.hit",
		"enemy.defeated",
	])
		assert.ok(
			events.some((e) => e.type === type),
			type,
		);
	assert.equal(r.simulation.state.view.inventory.roast_meat, 1);
	report("camp", start, hashes, gather);
});

test("golden 2 | four ink stages, inverted reshape, rift harvest and backlash", () => {
	const start = performance.now();
	const r = new ReplayRunner(ink, 36);
	const { hashes, events } = runFrames(r, [1, 36, 71, 106, 107, 108, 111, 120]);
	assert.deepEqual(hashes, [
		"681105f1",
		"ba8ed5aa",
		"9988220b",
		"9ce2a5ac",
		"fba2a35b",
		"ac834c65",
		"a2728b45",
		"ab938e21",
	]);
	assert.deepEqual(
		events
			.filter((e) => e.type === "ink.stage_changed")
			.map((e) => e.payload.stage),
		[1, 2, 3, 4, 0],
	);
	assert.ok(
		events.some(
			(e) =>
				e.type === "ink.world_reshaped" &&
				e.payload.inverted &&
				e.payload.modifiedCells,
		),
	);
	for (const type of ["ink.rift_harvested", "ink.backlash"])
		assert.ok(
			events.some((e) => e.type === type),
			type,
		);
	const state = r.simulation.state.view;
	assert.equal(getInkState(state).stage, 0);
	assert.ok(getInkState(state).backlashSec > 0);
	report("ink", start, hashes, ink);
});

test("golden 3 | RLE save, load and continue", () => {
	const start = performance.now();
	const continuous = new ReplayRunner(saving);
	const prefix = runFrames(continuous, [1, 28, 50]);
	const saved = encodeRun(continuous.simulation.state.view, 0, true);
	assert.ok(JSON.parse(saved).state.worldGrid.layers.explored.length > 0);
	const resumed = new ReplayRunner(
		tape([
			[0, "save", saved],
			...saving.entries
				.filter((e) => e[0] > 50)
				.map(([tick, type, p]) => [tick - 50, type, p] as Entry),
		]),
	);
	const suffix = runFrames(continuous, [55, 70, 96]);
	const restored = runFrames(resumed, [5, 20, 46]);
	assert.deepEqual(
		[...prefix.hashes, ...suffix.hashes],
		["5622ef7a", "8281ef5f", "86fd9679", "5b7e24f7", "87c15b39", "e3cd62b6"],
	);
	assert.deepEqual(restored.hashes, suffix.hashes);
	report("save", start, [...prefix.hashes, ...suffix.hashes], saving);
});
