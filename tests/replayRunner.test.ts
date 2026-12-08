import { contractArchive } from "@/systems/combat/difficultyContracts";
import assert from "node:assert/strict";
import test from "node:test";
import {
	computeStateDigest,
	parseTape,
	type CommandTape,
} from "@/core/commandTape";
import { ReplayRunner } from "@/core/replayRunner";
import { createSimulation } from "@/core/simulation";
import { captureCheckpoint, restoreCheckpoint } from "@/core/replayCheckpoint";
import {
	drawStream,
	restoreRngStreams,
	serializeRngStreams,
} from "@/core/rngStreams";
import {
	initEternalRun,
	stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { createEternalSystems } from "@/systems/eternal/eternalWorld";
import { Simulation } from "@/core/simulation";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { runTerrain } from "@/systems/world/runTerrain";

test("recording sparse input at tick boundaries survives backward seeks and single stepping", () => {
	const sim = createSimulation({ seed: 124 });
	const record = ReplayRunner.record(sim);
	sim.advanceFrame(1 / 120, { attackPressed: true, moveX: 0.37 });
	sim.advanceFrame(1 / 120, { moveX: 0.37 });
	sim.stepTicks(296);
	sim.advanceFrame(1 / 60, {
		moveX: 0.2,
		dashPressed: true,
		torchStancePressed: "flare",
		inkAction: "reshape",
	});
	sim.stepTicks(2);
	sim.applyPanel({ type: "use", id: "ration" });
	sim.stepTicks(19);
	const end = captureCheckpoint(sim.state.view);
	const exported: CommandTape = JSON.parse(JSON.stringify(record.exportTape()));
	assert.ok(exported.entries.length < 12);
	assert.equal(exported.entries.at(-1)?.[0], 319);
	const replay = new ReplayRunner(exported);
	for (const runner of [record.review(), replay, record]) {
		runner.seekToTick(319);
		assert.deepEqual(captureCheckpoint(runner.simulation.state.view), end);
		runner.seekToTick(300);
		runner.stepForward(1);
		assert.equal(runner.simulation.clock.ticks, 301);
		runner.stepForward(18);
		assert.deepEqual(captureCheckpoint(runner.simulation.state.view), end);
		assert.equal(
			getInkState(runner.simulation.state.view).reshapeCooldownSec,
			getInkState(sim.state.view).reshapeCooldownSec,
		);
	}
});

test("all five stream cursors round-trip and another domain cannot advance loot", () => {
	const a = createSimulation({ seed: 18 }).state.view;
	const b = createSimulation({ seed: 18 }).state.view;
	for (const domain of ["combat", "ink", "weather", "world"] as const)
		drawStream(a, domain);
	assert.equal(drawStream(a, "loot"), drawStream(b, "loot"));
	const saved = serializeRngStreams(a);
	assert.deepEqual(
		restoreRngStreams(a.seed, JSON.parse(JSON.stringify(saved))),
		saved,
	);
	assert.throws(() => restoreRngStreams(1, { ...saved, weather: -1 }));
});

test("eternal loadout at tick zero and same-tick panel order survive JSON", () => {
	const sys = createEternalSystems();
	const run = createRun({ seed: 44, systems: sys });
	initEternalRun(run, sys);
	const sim = new Simulation(run, sys, stepEternalDirector);
	const record = ReplayRunner.record(sim, 20);
	sim.applyPanel({ type: "debug", id: "toggleGodMode" });
	sim.applyPanel({ type: "loadout", id: "free" });
	sim.applyPanel({ type: "equip", id: "iron_blade" });
	sim.applyPanel({ type: "startCombat", id: "" });
	sim.stepTicks(40);
	const runner = new ReplayRunner(
		parseTape(JSON.parse(JSON.stringify(record.exportTape()))),
		20,
	);
	const digest = computeStateDigest(sim.state.view);
	assert.equal(computeStateDigest(runner.seekToTick(40).state.view), digest);
	assert.equal(runner.simulation.state.view.inventory.iron_blade, 1);
	runner.seekToTick(20);
	assert.equal(computeStateDigest(runner.seekToTick(40).state.view), digest);
});

test("imports reject unknown opcodes, fractional ticks, bad payloads and unordered entries", () => {
	const base = { version: 1, mode: "adventure", heroId: "lin_tinder", seed: 4 };
	for (const entries of [
		[[1, "nope", null]],
		[[1.5, "dash", null]],
		[[0, "move", 0]],
		[[1, "ink", "??"]],
		[
			[2, "dash", null],
			[1, "attack", null],
		],
	])
		assert.throws(() => parseTape({ ...base, entries }));
});

test("two ink inputs sampled before one fixed tick both reach the exported tape", () => {
	const sim = createSimulation({ seed: 33 });
	const live = ReplayRunner.record(sim);
	sim.advanceFrame(1 / 120, { inkAction: "step_stage" });
	sim.advanceFrame(1 / 120, { inkAction: "revert_color" });
	sim.stepTicks(1);
	const tape = live.exportTape();
	assert.deepEqual(
		tape.entries.filter((e) => e[1] === "ink"),
		[
			[1, "ink", "step_stage"],
			[2, "ink", "revert_color"],
		],
	);
	assert.equal(
		computeStateDigest(new ReplayRunner(tape).seekToTick(2).state.view),
		computeStateDigest(sim.state.view),
	);
});

test("a checkpoint retains burning cells, spread RNG and water scheduling", () => {
	const sim = createSimulation({ seed: 194 });
	const run = sim.state.view;
	const terrain = runTerrain(run, sim.state.systems);
	const size = sim.state.systems.world.tileSize;
	const node = sim.state.systems.world.objectList.find(
		(o) =>
			o.kind === "node" &&
			!terrain.fireproof(Math.floor(o.x / size), Math.floor(o.y / size)),
	)!;
	const x = Math.floor(node.x / size),
		y = Math.floor(node.y / size);
	assert.ok(run.elements.ignite(x, y, terrain, []));
	run.elements.meltGround(x + 1, y, []);
	sim.stepTicks(7);
	const point = captureCheckpoint(run);
	const restored = new Simulation(
		restoreCheckpoint(point, size),
		sim.state.systems,
		undefined,
		7,
	);
	sim.stepTicks(52);
	restored.stepTicks(52);
	assert.deepEqual(
		captureCheckpoint(restored.state.view),
		captureCheckpoint(sim.state.view),
	);
});

test("import uses the original base map and injected balance when supplied", () => {
	const base = getSystems();
	const balance = structuredClone(base.data.balance);
	balance.hero.moveSpeedPxPerSec *= 0.75;
	const systems = { ...base, data: { ...base.data, balance } };
	const sim = createSimulation({ seed: 42, systems });
	const live = ReplayRunner.record(sim);
	sim.advanceFrame(0.25, { moveX: -0.0001, moveY: 1 });
	const replay = new ReplayRunner(live.exportTape(), 300, { systems });
	assert.deepEqual(
		captureCheckpoint(replay.seekToTick(15).state.view),
		captureCheckpoint(sim.state.view),
	);
});

test("contract rewards advance on paused panel actions and replay exactly once", () => {
	const sim = createSimulation({
		seed: 19,
		heroId: "corvus_hunt",
		difficultyContractIds: ["bitter_cold"],
	});
	const recording = ReplayRunner.record(sim);
	sim.clock.setPaused(true);
	sim.applyPanel({ type: "craft", id: "cook_roast_meat" });
	const replay = new ReplayRunner(recording.exportTape());
	assert.equal(contractArchive(sim.state.view)?.consumables, 1);
	assert.deepEqual(
		contractArchive(replay.simulation.state.view),
		contractArchive(sim.state.view),
	);
});
