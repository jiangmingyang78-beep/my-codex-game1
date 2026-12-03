import assert from "node:assert/strict";
import { it } from "node:test";
import type { RunState, Systems } from "@/core/types";
import { nearestInteractable } from "@/systems/world/interact";
import { LightGrid } from "@/systems/world/lightGrid";
import type { WorldObject } from "@/systems/world/worldTypes";

it("memoizes two chunk rectangles without missing light changes or a camera crossing", () => {
  const grid = new LightGrid(16);
  const chunk = (grid as unknown as {
    versions: { versions: Map<number, number> };
  }).versions.versions;
  const get = chunk.get.bind(chunk);
  let reads = 0;
  chunk.get = (key) => {
    reads++;
    return get(key);
  };
  const left = () => grid.viewRevision(-16, 0, 240, 128);
  const right = () => grid.viewRevision(256, 0, 128, 128);
  assert.equal(left(), 0);
  assert.equal(right(), 0);
  assert.equal(reads, 3);
  for (let i = 0; i < 10; i++) {
    assert.equal(grid.viewRevision(-15, 1, 240, 128), 0);
    assert.equal(right(), 0);
  }
  assert.equal(reads, 3);
  grid.sync(11, [{ id: "torch", x: 312, y: 48, radius: 16 }]);
  assert.equal(left(), 0);
  assert.ok(right() > 0);
  const changed = right();
  grid.invalidate(5);
  assert.ok(left() > 0);
  assert.ok(right() > changed);
  const stable = reads;
  right();
  left();
  assert.equal(reads, stable);
});

it("skips distant interactable distances and preserves gathered, opened, circle and tie rules", () => {
  const objectList: WorldObject[] = [
    { id: "gathered", regionId: "test", kind: "node", x: 0, y: 0 },
    { id: "oil", kind: "oil_barrel", regionId: "test", x: 0, y: 0 },
    { id: "opened", regionId: "test", kind: "explosive_barrel", x: 0, y: 0 },
    { id: "diagonal", regionId: "test", kind: "node", x: 12, y: 12 },
    { id: "left", regionId: "test", kind: "node", x: -16, y: 0 },
    { id: "right", regionId: "test", kind: "node", x: 16, y: 0 },
    ...Array.from({ length: 1000 }, (_, i): WorldObject => ({
      id: "remote-" + i,
      regionId: "test",
      kind: "node",
      x: 100 + i,
      y: 100,
    })),
  ];
  const state = {
    hero: { x: 0, y: 0 },
    changesByObjectId: { gathered: { gathered: true }, opened: { opened: true } },
  } as unknown as RunState;
  const sys = {
    data: { balance: { hero: { interactRangeTiles: 1 } }, tileSize: 16 },
    world: { objectList },
  } as unknown as Systems;
  const hypot = Math.hypot;
  let hypotCalls = 0;
  Math.hypot = (...args) => {
    hypotCalls++;
    return hypot(...args);
  };
  try {
    assert.equal(nearestInteractable(state, sys)?.id, "right");
    assert.equal(hypotCalls, 3);
  } finally {
    Math.hypot = hypot;
  }
  state.hero.x = 16;
  assert.equal(nearestInteractable(state, sys)?.id, "right");
  state.changesByObjectId.right = { gathered: true };
  assert.equal(nearestInteractable(state, sys)?.id, "diagonal");
  state.hero.x = 2000;
  assert.equal(nearestInteractable(state, sys), null);
});
