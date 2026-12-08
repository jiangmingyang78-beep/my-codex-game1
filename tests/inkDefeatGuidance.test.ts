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
