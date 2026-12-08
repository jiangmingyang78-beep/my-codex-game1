import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { describePressureFeedback } from "@/game/session/pressureEventFeedback";
import { getTestSystems } from "./fixtures/testFactories";

test("Ambush retreat names the missing reward without changing the actual cache receipt", () => {
	const sys = getTestSystems();
	const notice = describePressureFeedback(
		makeEvent(EVT.tensionPhase, 10, 10, { phase: "relief" }),
		sys,
	);
	assert.deepEqual(notice?.toast, {
		kind: "info",
		label: "Ambush ended. No cache earned.",
		key: "tension:relief",
	});
	const clear = describePressureFeedback(
		makeEvent(EVT.tensionReward, 10, 10, {
			items: [{ itemId: "wood", count: 1 }],
		}),
		sys,
	);
	assert.equal(clear?.toast?.label, "Ambush broken · Wood ×1");
});
