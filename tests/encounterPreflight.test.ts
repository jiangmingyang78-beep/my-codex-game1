import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { placeEncounter } from "@/systems/survival/encounterPlacement";
import {
	encounterById,
	type RoadReader,
} from "@/systems/survival/encounterPlan";
import { CHUNK_SIZE, SURVIVAL_CAMP } from "@/systems/survival/survivalBiomes";
import { encounterPlan } from "@/systems/survival/survivalPasses";
import { it } from "./fixtures/it";

const camp = encounterById.get("frozen_lumber_camp")!;
const staff = encounterById.get("hanba_staff")!;

function trail(row: number) {
	const calls: number[][] = [];
	const read: RoadReader = function (this: unknown, seed, cx, cy, generation) {
		assert.equal(this, undefined);
		calls.push([seed, cx, cy, generation]);
		const terrain = new Uint8Array(CHUNK_SIZE ** 2).fill(1);
		const reserved = new Uint8Array(terrain.length);
		const y = row - cy * CHUNK_SIZE;
		if (y >= 0 && y < CHUNK_SIZE)
			reserved.fill(1, y * CHUNK_SIZE, (y + 1) * CHUNK_SIZE);
		return { terrain, reserved };
	};
	return { read, calls };
}

it("preserves reader errors and all four default reads before resolving LDtk", () => {
	const missing = { ...camp, ldtkLevelRef: "missing-preflight-level" };
	const fail = () => {
		throw new Error("reader first");
	};
	assert.throws(
		() => placeEncounter(42, -1, 5, 25, 16, missing, fail, 3),
		/reader first/,
	);
	const { read, calls } = trail(176);
	assert.throws(
		() => placeEncounter(42, -1, 5, 25, 16, missing, read, 3),
		/missing-preflight-level/,
	);
	assert.deepEqual(calls, [
		[42, -2, 10, 3],
		[42, -1, 10, 3],
		[42, -2, 11, 3],
		[42, -1, 11, 3],
	]);
	assert.throws(
		() => placeEncounter(42, -1, 5, 25, 16, missing, { pure: fail }, 3),
		/missing-preflight-level/,
	);
});

it("checks the full rotated footprint even when the center biome is eligible", () => {
	const { read, calls } = trail(176);
	// Three turns: (-9,179) is outside the unrotated footprint and has biome 4.
	assert.equal(
		placeEncounter(42, -1, 5, 25, 16, camp, { pure: read }, 3),
		null,
	);
	assert.equal(calls.length, 0);
	assert.equal(placeEncounter(42, -1, 5, 25, 16, camp, read, 3), null);
	assert.equal(calls.length, 4);
});

it("keeps the exact camp boundary, rotated shape, mirror and road order", () => {
	const { read, calls } = trail(178);
	const minimum = Math.hypot(79 - SURVIVAL_CAMP.x, 175 - SURVIVAL_CAMP.y);
	const piece = { ...camp, minDistanceFromCamp: minimum };
	const farther = { ...piece, minDistanceFromCamp: minimum + 0.001 };
	assert.equal(
		placeEncounter(0, 2, 5, 17, 18, farther, { pure: read }, 3),
		null,
	);
	assert.equal(calls.length, 0);
	const p = placeEncounter(0, 2, 5, 17, 18, piece, { pure: read }, 3)!;
	assert.deepEqual(calls, [
		[0, 4, 10, 3],
		[0, 5, 10, 3],
		[0, 4, 11, 3],
		[0, 5, 11, 3],
	]);
	assert.deepEqual([p.left, p.top, p.w, p.h], [79, 175, 5, 7]);
	assert.deepEqual([p.trigger.x, p.trigger.y], [81, 178]);
	assert.ok(
		p.entities.some((e) => e.ref === "frost_pine" && e.x === 80 && e.y === 180),
	);
	assert.deepEqual(p, placeEncounter(0, 2, 5, 17, 18, piece, read, 3));
});

it("bounds the preflight and still requires valid stamps and a path to a road", () => {
	const { read, calls } = trail(-139);
	const source = { pure: read };
	for (const w of [0, -1, 1.5, 33, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
		const bad = { ...staff, footprint: { w, h: 3 } };
		assert.equal(placeEncounter(0, -1, -5, 26, 21, bad, source, 6), null);
	}
	for (const hx of [0, 31, 1.5, NaN])
		assert.equal(placeEncounter(0, -1, -5, hx, 21, staff, source, 6), null);
	assert.equal(calls.length, 0);
	const malformed = { ...staff, tiles: [] };
	assert.equal(placeEncounter(0, -1, -5, 26, 21, malformed, source, 6), null);
	assert.equal(calls.length, 4);
	const noRoad = trail(0);
	assert.equal(
		placeEncounter(0, -1, -5, 26, 21, staff, { pure: noRoad.read }, 6),
		null,
	);
	assert.equal(noRoad.calls.length, 4);
	const p = placeEncounter(0, -1, -5, 26, 21, staff, source, 6)!;
	assert.deepEqual([p.left, p.top, p.w, p.h], [-7, -140, 3, 3]);
	assert.deepEqual(p, placeEncounter(0, -1, -5, 26, 21, staff, read, 6));
});

it("preserves complete ordered plans, quotas and hot cache identity across generations", () => {
	// Original SHA-256 of every field in the production planner at c0f73ce.
	const cases = [
		[3, 17, "0be4211b52b6233d1afe8a4ebc72dfc1911638a992625d72a24f619c64054466"],
		[4, 30, "fa14d00fd26bbbb16ce893206f6c1399da73458684c0206487a73526e3e8bdaa"],
		[5, 36, "30a4f41b62b9f1861b0b70a316938d830a765b162734607cd8a6cc80f5334aa1"],
		[6, 40, "63a08b8cd5aa277159d4a1c2decd1b086e442ab468f7722db347edc65c17c5ea"],
	] as const;
	for (const [generation, count, digest] of cases) {
		const plan = encounterPlan(42, generation);
		assert.equal(plan.length, count);
		assert.equal(
			createHash("sha256").update(JSON.stringify(plan)).digest("hex"),
			digest,
		);
		assert.strictEqual(encounterPlan(42, generation), plan);
		for (const t of encounterById.values()) {
			const quota =
				(t.introducedIn ?? 3) <= generation ? t.maxCountPerWorld : 0;
			assert.equal(
				plan.filter((p) => p.templateId === t.id).length,
				quota,
				t.id,
			);
		}
	}
	const cached = encounterPlan(42, 6);
	for (const seed of [0, 52, 99, 2026]) encounterPlan(seed, 6);
	const cold = encounterPlan(42, 6);
	assert.notStrictEqual(cold, cached);
	assert.deepEqual(cold, cached);
});
