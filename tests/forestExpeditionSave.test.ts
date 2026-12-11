import assert from "node:assert/strict";
import { test } from "node:test";
import { ForestSession } from "@/features/forestEdge/view/session";

const key = "emberwood:forest-edge:v1";

function fakeStorage(t) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = {
    saved: null as string | null,
    blocked: false,
    readBlocked: false,
    getItem(name: string) {
      assert.equal(name, key);
      if (this.readBlocked) throw new DOMException("Fixture", "SecurityError");
      return this.saved;
    },
    setItem(name: string, json: string) {
      assert.equal(name, key);
      if (this.blocked) throw new DOMException("Fixture", "QuotaExceededError");
      this.saved = json;
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  return storage;
}

test("failed restart preserves the active expedition and its saved bytes until retry", (t) => {
  const store = fakeStorage(t);
  const forest = new ForestSession();
  forest.walk({ x: -1, y: 0 });
  forest.flush();
  const original = forest.getSnapshot().state;
  const disk = store.saved;
  store.blocked = true;
  assert.equal(forest.reset(), undefined);
  assert.deepEqual(forest.getSnapshot().state, original);
  assert.match(forest.getSnapshot().status, /Could not save a new expedition/);
  assert.equal(store.saved, disk);
  store.blocked = false;
  forest.flush();
  assert.equal(
    store.saved,
    disk,
    "autosave must not retry the rejected replacement",
  );
  forest.reset();
  assert.equal(forest.getSnapshot().state.minute, 480);
  assert.deepEqual(
    new ForestSession().getSnapshot().state,
    forest.getSnapshot().state,
  );
});

test("autosave failure and recovery publish a status-only snapshot without copying the map", (t) => {
  const store = fakeStorage(t);
  const forest = new ForestSession();
  const initialState = forest.getSnapshot().state;
  forest.walk({ x: -1, y: 0 });
  const moved = forest.getSnapshot();
  assert.notEqual(moved.state, initialState);
  let publishes = 0;
  forest.subscribe(() => publishes++);
  const clone = globalThis.structuredClone;
  let clones = 0;
  t.mock.method(globalThis, "structuredClone", (state) => {
    clones++;
    return clone(state);
  });
  store.blocked = true;
  forest.flush();
  const failed = forest.getSnapshot();
  assert.notEqual(failed, moved);
  assert.match(failed.status, /Local storage is unavailable/);
  forest.flush();
  assert.equal(forest.getSnapshot(), failed);
  store.blocked = false;
  forest.flush();
  const recovered = forest.getSnapshot();
  assert.notEqual(recovered, failed);
  assert.match(recovered.status, /Progress saved/);
  assert.equal(publishes, 2);
  const old = process.env.EMBERWOOD_FOREST_FLUSH_BASELINE === "1";
  assert.equal(clones, old ? 2 : 0);
  if (!old) {
    assert.equal(failed.state, moved.state);
    assert.equal(recovered.state, moved.state);
  }
});

test("initial read failure never overwrites an existing slot after storage recovers", (t) => {
  const store = fakeStorage(t);
  const owner = new ForestSession();
  owner.walk({ x: -1, y: 0 });
  owner.flush();
  const protectedBytes = store.saved;
  store.readBlocked = true;
  const unopened = new ForestSession();
  store.readBlocked = false;
  unopened.reset();
  assert.match(unopened.getSnapshot().status, /another tab/);
  assert.equal(store.saved, protectedBytes);
});

test("an initially unreadable empty slot can start saving when storage recovers", (t) => {
  const store = fakeStorage(t);
  store.readBlocked = true;
  const forest = new ForestSession();
  store.readBlocked = false;
  forest.walk({ x: -1, y: 0 });
  forest.flush();
  assert.equal(forest.getSnapshot().status, "Progress saved on this device.");
  assert.equal(new ForestSession().getSnapshot().state.minute, 485);
});
