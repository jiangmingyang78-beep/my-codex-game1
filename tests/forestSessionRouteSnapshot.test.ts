import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, freshForest, landmarks } from "@/features/forestEdge/sim/state";
import { ForestSession } from "@/features/forestEdge/view/session";

test("route-only publications reuse the detached state without hiding new targets", (t) => {
  const checkpoint = freshForest();
  advance(checkpoint, balance.dusk - checkpoint.minute);
  assert.ok(checkpoint.night?.wolf.length);
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => JSON.stringify(checkpoint) },
  });
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  const session = new ForestSession();
  const before = session.getSnapshot();
  const publications: ReturnType<typeof session.getSnapshot>[] = [];
  session.subscribe(() => publications.push(session.getSnapshot()));

  const clone = t.mock.method(globalThis, "structuredClone");
  const destinations = [
    landmarks.garden, landmarks.ridge, landmarks.fern,
    landmarks.berry, landmarks.lookout, landmarks.board,
  ];
  for (let i = 0; i < 24; i++) session.go(destinations[i % destinations.length]);
  assert.equal(clone.mock.callCount(), 0);
  assert.equal(new Set(publications).size, 24);
  for (const [i, snapshot] of publications.entries()) {
    assert.equal(snapshot.state, before.state);
    const { x, y } = destinations[i % destinations.length];
    assert.deepEqual(snapshot.target, { x, y });
  }

  session.walk();
  assert.equal(clone.mock.callCount(), 1);
  assert.notEqual(session.getSnapshot().state, before.state);
  assert.notDeepEqual(session.getSnapshot().state.player, before.state.player);
  assert.deepEqual(before.state, checkpoint);

  session.go({ x: -1, y: -1 });
  assert.equal(clone.mock.callCount(), 2);
  assert.equal(session.getSnapshot().target, null);
  assert.match(session.getSnapshot().state.last, /No route reaches that tile/);
  assert.deepEqual(before.state, checkpoint);
});
