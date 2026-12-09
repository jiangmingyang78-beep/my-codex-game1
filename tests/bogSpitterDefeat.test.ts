import assert from "node:assert/strict";
import { test } from "node:test";
import { defeatGuidance } from "@/game/session/defeatGuidance";

test("a Bog Spitter loss gives the area cue instead of projectile advice", () => {
	const result = defeatGuidance("dead", "bog_spitter", "Bog Spitter");
	assert.match(result.cause, /Bog Spitter.*blast/);
	assert.match(result.advice ?? "", /out of the marked circle/);
	assert.match(defeatGuidance("dead", "projectile").advice ?? "", /path/);
	assert.deepEqual(defeatGuidance("won", "bog_spitter"), { cause: "" });
});
