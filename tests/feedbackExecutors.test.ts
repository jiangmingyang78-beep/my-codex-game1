import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { JuiceBus } from "@/game/feedback/juiceBus";

const at = { x: 12, y: -3 };

function capture() {
	const log: unknown[] = [];
	const bus = new JuiceBus(
		{ triggerImpact: (...args) => log.push(args) },
		(event) => log.push(event),
		(...args) => log.push(args),
	);
	return { bus, log };
}

test("harvest pitch is local, capped, inclusive at 700 ms and independent of explicit pickups", () => {
	const { bus, log } = capture();
	bus.emitHarvestChain(undefined, 0);
	bus.emitHarvestPickup(7, at);
	for (let i = 1; i <= 11; i++) bus.emitHarvestChain(undefined, i * 700);
	bus.emitHarvestChain(undefined, 8401);
	assert.deepEqual(log, [
		["harvestPop", 0],
		["harvestPop", 7],
		{ type: EVT.collected, ...at, payload: { material: "plant", count: 2 } },
		...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 0].map((n) => ["harvestPop", n]),
	]);
	const fresh = capture();
	fresh.bus.dispatchEvent(
		makeEvent(EVT.collected, 1, 2, { material: "wood" }),
		"gather",
	);
	assert.deepEqual(fresh.log, [["materialWood"], ["harvestPop", 0]]);
});

test("element recipes keep their payloads and execute between sounds", () => {
	const { bus, log } = capture();
	bus.emitPerfectRiposte(at, ["water", "ice", "scorched"]);
	assert.deepEqual(log, [
		["riposteClang"],
		[60, { durationMs: 95, intensity: 0.0042 }, 0.06, true],
		["iceShatter"],
		{
			type: EVT.collected,
			...at,
			payload: { material: "stone", color: "#b9ecff", count: 15 },
		},
		["torchFlare"],
		{ type: EVT.hit, ...at, payload: { kind: "finisher", color: "#ffb063" } },
		{ type: "element.steam", ...at, payload: { count: 16 } },
	]);
});

test("missing and nonfinite coordinates suppress only particles", () => {
	const { bus, log } = capture();
	for (const x of [null, NaN, Infinity]) {
		bus.dispatchEvent(makeEvent(EVT.bossStaggered, x, 0), "guard_break");
	}
	assert.deepEqual(
		log,
		Array(3)
			.fill([
				["guard_break"],
				[125, { durationMs: 170, intensity: 0.008 }, 0.05, true],
			])
			.flat(),
	);
});

test("camp, fishing and build keep sound before their distinct bursts", () => {
	const { bus, log } = capture();
	bus.emitCampEntered(at);
	bus.emitFishingBite(at);
	bus.emitFishingCatch(at);
	bus.emitBuildCompleted(at);
	assert.deepEqual(log, [
		["campChord"],
		{ type: EVT.campEmber, ...at, payload: { count: 5, color: "#ffca7a" } },
		["fishingSplash"],
		{
			type: EVT.collected,
			...at,
			payload: {
				kind: "fishing_bite",
				material: "water",
				count: 7,
				color: "#a8e2f1",
			},
		},
		["fishingCatch"],
		{
			type: EVT.collected,
			...at,
			payload: { material: "water", count: 5, color: "#c5f2f5" },
		},
		["buildBounce"],
		{
			type: EVT.collected,
			...at,
			payload: { material: "wood", color: "#d4ae7d", count: 6 },
		},
		{ type: EVT.campEmber, ...at, payload: { count: 3, color: "#ffba72" } },
	]);
});
