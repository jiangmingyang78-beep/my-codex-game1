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
		return new RunSession("eternal");
	} finally {
		if (old) Object.defineProperty(globalThis, "localStorage", old);
		else Reflect.deleteProperty(globalThis, "localStorage");
	}
}

test("only a failed write of a new Eternal best adds the storage warning", () => {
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
