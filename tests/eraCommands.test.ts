import assert from "node:assert/strict";
import test from "node:test";
import { checkpointCommands } from "@/adapters/worldActions";
import {
	commitDescent,
	dispatch,
	newWorld,
	restoreJournal,
} from "@/timeline/events";
import { knowledgeGraph } from "@/timeline/projections/knowledgeGraph";
import { visualEchoes } from "@/timeline/projections/visualEchoes";

const start = newWorld("test");
const device = { metaUnlocks: [], unlockedHeroes: [] };
const camp = { era: "present", kind: "survivor" } as const;
const hero = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const common = {
	zone: "valley",
	worldId: start.worldId,
	presentDay: 1,
} as const;
const find = {
	...common,
	commandId: "cellar",
	kind: "past.knowledge_discovered",
	knowledgeId: "sluice",
	visualEcho: { canal: "damaged" },
} as const;
const repair = {
	...common,
	commandId: "east",
	kind: "present.landmark_built_or_repaired",
	landmark: "canal",
	visualEcho: { canal: "restored" },
} as const;

test("Sluice events require the right era, a single echo and prior knowledge", () => {
	assert.throws(() => dispatch(start, [repair]), /missing blueprint/);
	assert.throws(() => dispatch(start, [find]), /wrong era/);
	const past = commitDescent(
		start,
		{ txId: "out", route: { activeForm: camp, targetForm: hero } },
		device,
	);
	const extra = {
		...find,
		visualEcho: { ...find.visualEcho, grove: "damaged" as const },
	};
	assert.throws(() => dispatch(past, [extra]), /unexpected field/);
	const learned = dispatch(past, [find]);
	assert.equal(dispatch(learned, [find]), learned);
	assert.throws(
		() => dispatch(learned, [{ ...find, commandId: "other" }]),
		/already completed/,
	);
	assert.equal(
		knowledgeGraph(learned, { water: false, seeds: false })[0].blueprint,
		"sluice",
	);
	assert.deepEqual(visualEchoes(learned), { canal: "damaged" });
	const returned = commitDescent(
		learned,
		{ txId: "in", route: { activeForm: hero, targetForm: camp } },
		device,
	);
	const built = dispatch(returned, [repair]);
	const restored = restoreJournal(
		"test",
		JSON.parse(JSON.stringify(built.events)),
		device,
	);
	assert.equal(dispatch(restored, [repair]), restored);
	assert.deepEqual(visualEchoes(restored), { canal: "restored" });
});

test("A camp day is recorded even without harvest and cannot advance in a deer checkpoint", () => {
	const live = {
		form: camp,
		worldId: start.worldId,
		journal: start,
		presentDay: 4,
		current: null,
		shard: "survival" as const,
		raw: null,
		frozen: false,
		save: async () => true,
		painted() {},
		fail() {},
	};
	const batch = checkpointCommands(live);
	assert.equal(batch[0].kind, "present.day");
	const journal = dispatch(start, batch);
	assert.equal(dispatch(journal, batch), journal);
	assert.deepEqual(checkpointCommands({ ...live, journal }), []);
	assert.deepEqual(
		checkpointCommands({
			...live,
			journal,
			form: { era: "future", kind: "deer" },
			presentDay: 90,
		}),
		[],
	);
});
