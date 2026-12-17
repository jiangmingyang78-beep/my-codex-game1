import assert from "node:assert/strict";
import test from "node:test";
import { type StorageLike, createMemoryStorage } from "@/core/storage";
import { RunSession } from "@/game/session/RunSession";
import { skipEternalPrep } from "@/systems/eternal/eternalDirector";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";

const key = "emberwood-torch:meta:v1";
const warning = "New record not saved. Check browser storage.";

function createSession(storage: StorageLike): RunSession {
	const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	Object.defineProperty(globalThis, "localStorage", {
		value: storage,
		configurable: true,
	});
	try {
		return new RunSession("eternal", undefined, undefined, undefined, async (work) => work());
	} finally {
		if (old) Object.defineProperty(globalThis, "localStorage", old);
		else Reflect.deleteProperty(globalThis, "localStorage");
	}
}

test("only a failed write of a new Eternal best adds the storage warning", async () => {
	for (const [block, previous, warned] of [
		[true, 0, true],
		[false, 0, false],
		[true, 100, false],
	] as const) {
		const storage = createMemoryStorage();
		storage.setItem(
			key,
			JSON.stringify({
				schemaVersion: 1,
				eternalBestSec: previous,
				eternalBestKills: 6,
			}),
		);
		const original = storage.getItem(key);
		const setItem = storage.setItem.bind(storage);
		let writes = 0;
		storage.setItem = (id, value) => {
			if (id === key) {
				writes++;
				if (block) throw new Error("fixture refused record storage");
			}
			setItem(id, value);
		};
		const session = createSession(storage);
		skipEternalPrep(session.state);
		session.advance(1 / 30, {}, []);
		const runtime = getEternalRuntime(session.state);
		assert.ok(runtime);
		assert.equal(runtime.phase, "combat");
		runtime.combatElapsedSec = 12;
		session.state.hero.hp = 0;
		session.advance(1 / 30, {}, []);
		await session.waitForMeta();
		const result = session.result();
		assert.equal(session.state.status, "dead");
		assert.equal(result.epilogue === warning, warned);
		assert.equal(result.eternal?.newRecord, previous === 0);
		assert.equal(writes, 1); // The shared meta finalizer also writes on this fixture's first loss.
		assert.equal(session.eternalRecord?.bestSec, Math.max(previous, 12));
		assert.equal(session.eternalRecord?.bestKills, 6);
		const persisted = storage.getItem(key);
		if (block) assert.equal(persisted, original);
		else {
			assert.ok(persisted);
			assert.equal(JSON.parse(persisted).eternalBestSec, 12);
		}
		session.release();
	}
});


test("an Eternal result can retry after a refused write and uses the newer device best", async () => {
	const storage = createMemoryStorage();
	const set = storage.setItem;
	let refuse = true;
	storage.setItem = (slot, value) => {
		if (slot === key && refuse) throw new Error("fixture refused record storage");
		set(slot, value);
	};
	const session = createSession(storage);
	skipEternalPrep(session.state);
	session.advance(1 / 30, {}, []);
	const runtime = getEternalRuntime(session.state);
	assert.ok(runtime);
	runtime.combatElapsedSec = 12;
	runtime.kills = 3;
	session.state.hero.hp = 0;
	session.advance(1 / 30, {}, []);
	assert.equal(await session.waitForMeta(), false);
	assert.equal(session.metaUnsaved, true);
	assert.equal(session.result().epilogue, warning);
	refuse = false;
	storage.setItem(key, JSON.stringify({ schemaVersion: 1, eternalBestSec: 16, eternalBestKills: 2 }));
	assert.equal(await session.retryMeta(), true);
	assert.equal(session.metaUnsaved, false);
	assert.notEqual(session.result().epilogue, warning);
	assert.equal(session.eternalRecord?.bestSec, 16);
	assert.equal(session.eternalRecord?.bestKills, 3);
	assert.equal(session.eternalRecord?.improvement, "kills");
	assert.equal(JSON.parse(storage.getItem(key)!).settledRunIds.length, 1);
	session.release();
});


test("a quota refusal still describes the latest Eternal best to a tab with stale results", async () => {
	const storage = createMemoryStorage();
	const session = createSession(storage);
	storage.setItem(key, JSON.stringify({ schemaVersion: 1, eternalBestSec: 30, eternalBestKills: 8 }));
	const set = storage.setItem;
	storage.setItem = (slot, value) => {
		if (slot === key) throw new Error("fixture refused record storage");
		set(slot, value);
	};
	skipEternalPrep(session.state);
	session.advance(1 / 30, {}, []);
	const runtime = getEternalRuntime(session.state);
	assert.ok(runtime);
	runtime.combatElapsedSec = 12;
	session.state.hero.hp = 0;
	session.advance(1 / 30, {}, []);
	assert.equal(await session.waitForMeta(), false);
	assert.equal(session.metaUnsaved, true);
	assert.equal(session.eternalRecord?.bestSec, 30);
	assert.equal(session.eternalRecord?.bestKills, 8);
	assert.equal(session.eternalRecord?.newRecord, false);
	assert.notEqual(session.result().epilogue, warning);
	session.release();
});


test("a full storage area is still readable and a terminal save can retry when space returns", async () => {
	const storage = createMemoryStorage({
		[key]: JSON.stringify({ schemaVersion: 1, eternalBestSec: 10, unlockedHeroes: ["gale_smith"] }),
	});
	const set = storage.setItem;
	storage.setItem = () => { throw new Error("quota at launch"); };
	const session = createSession(storage);
	assert.equal(session.meta.eternalBestSec, 10);
	assert.ok(session.meta.unlockedHeroes.includes("gale_smith"));
	skipEternalPrep(session.state);
	session.advance(1 / 30, {}, []);
	const runtime = getEternalRuntime(session.state);
	assert.ok(runtime);
	runtime.combatElapsedSec = 20;
	session.state.hero.hp = 0;
	session.advance(1 / 30, {}, []);
	assert.equal(await session.waitForMeta(), false);
	assert.equal(session.metaUnsaved, true);
	assert.equal(session.result().epilogue, warning);
	storage.setItem = set;
	assert.equal(await session.retryMeta(), true);
	assert.equal(session.metaUnsaved, false);
	assert.equal(JSON.parse(storage.getItem(key)!).eternalBestSec, 20);
	session.release();
});
