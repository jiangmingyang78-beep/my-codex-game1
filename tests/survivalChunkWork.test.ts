import assert from "node:assert/strict";
import test from "node:test";
import { activeFrontierVisits } from "@/survival/frontierWildlife.js";
import { createSurvivalChunkStream } from "@/systems/survival/survivalChunkStream";

test("an empty chunk queue does not start a time budget, even after turning", () => {
	const stream = createSurvivalChunkStream((x, y) => ({ x, y }));
	while (stream.advanceChunkStream(0, 0, 1, 0, () => 0)) {}
	const revision = stream.chunkRevision();
	let clockReads = 0;
	const now = () => clockReads++;
	for (let frame = 0; frame < 60; frame++) {
		assert.equal(stream.advanceChunkStream(0, 0, frame % 2, 0, now), 0);
	}
	assert.equal(clockReads, 0);
	assert.equal(stream.chunkRevision(), revision);
	assert.ok(stream.advanceChunkStream(16, 0, 1, 0, now) > 0);
	assert.ok(clockReads > 0);
});

test("repeated demand reads retain identity but do not survive an eviction", () => {
	const stream = createSurvivalChunkStream((x, y) => ({ x, y }));
	for (let y = 7; y <= 13; y++) {
		for (let x = 22; x <= 28; x++) stream.getChunk(x, y);
	}
	const revision = stream.chunkRevision();
	const chunk = stream.getChunk(-2, 1);
	for (let read = 0; read < 50; read++) {
		assert.equal(stream.getChunk(-2, 1), chunk);
	}
	assert.equal(stream.chunkRevision(), revision + 1);
	assert.equal(
		stream.advanceChunkStream(400, 160, 1, 0, () => 0),
		0,
	);
	assert.equal(stream.peekChunk(-2, 1), undefined);
	const restored = stream.getChunk(-2, 1);
	assert.notEqual(restored, chunk);
	assert.deepEqual(restored, chunk);
	assert.equal(stream.getChunk(-2, 1), restored);
});

test("frontier visit collection preserves visit order, same-cell duplicates and lazy position reads", () => {
	const wildlife = [
		{ foraging: false, id: 1 },
		{ foraging: true, id: 2, habitat: { animal: "frog" } },
		{ foraging: true, id: 3, habitat: { animal: "moth" } },
		{ foraging: false, id: 4 },
	];
	const at = { x: 3, y: -8 };
	const reads: number[] = [];
	const actual = activeFrontierVisits(wildlife, (animal) => {
		reads.push(animal.id);
		return at;
	});
	assert.deepEqual(reads, [2, 3]);
	assert.deepEqual(actual, [
		{ animal: "frog", at },
		{ animal: "moth", at },
	]);
	assert.equal(actual[0].at, at);
});
