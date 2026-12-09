import assert from "node:assert/strict";
import { test } from "node:test";
import { defeatGuidance } from "@/game/session/defeatGuidance";

test("continuous drain and a lethal reversion have distinct ink advice", () => {
	assert.deepEqual(defeatGuidance("dead", "ink_drain"), {
		cause: "The ink shift drained your last Health.",
		advice: "Stand inside a Cinnabar Seal to slow the drain.",
	});
	assert.deepEqual(defeatGuidance("dead", "ink_backlash"), {
		cause: "Restoring color triggered a fatal ink backlash.",
		advice: "Leave higher ink stages while you still have Health to spare.",
	});
	assert.deepEqual(defeatGuidance("won", "ink_drain"), { cause: "" });
});

test("fatal frost spikes identify the terrain and two ways to avoid it", () => {
	assert.deepEqual(defeatGuidance("dead", "frost_spikes"), {
		cause: "Frost spikes took your last Health.",
		advice: "Step off ice or water, or stand inside a Cinnabar Seal.",
	});
	assert.deepEqual(defeatGuidance("won", "frost_spikes"), { cause: "" });
	assert.equal(defeatGuidance("storm_lost", "frost_spikes").cause, "");
});
