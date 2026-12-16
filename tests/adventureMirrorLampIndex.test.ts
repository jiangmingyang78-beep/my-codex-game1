import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Outpost light rules stop scanning static world objects but track live lamps", () => {
  const original = getTestSystems();
  const list = original.world.objectList;
  let reads = 0;
  const counted = new Proxy(list, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^\d+$/.test(key)) reads++;
      return Reflect.get(target, key, receiver);
    },
  });
  const sys = {
    ...original,
    world: { ...original.world, objectList: counted },
  };
  const state = createTestRun({ systems: sys, regionId: "blackened_outpost" });
  const lamps = list.filter(
    ({ kind, regionId }) =>
      kind === "mirror_lamp" && regionId === state.regionId,
  );
  assert.equal(lamps.length, 3);
  const radius = () => evaluateRegionModifiers(state, sys).lightRadiusMult;
  reads = 0;
  assert.equal(radius(), 0.7);
  assert.equal(reads, list.length);

  reads = 0;
  for (let frame = 0; frame < 24; frame++) assert.equal(radius(), 0.7);
  assert.equal(reads, 0, `Static list length: ${list.length}`);

  for (const lamp of lamps.slice(0, 2))
    state.changesByObjectId[lamp.id] = { lit: true };
  assert.equal(radius(), 0.7);
  const last = lamps[2];
  state.changesByObjectId[last.id] = { lit: true };
  assert.equal(radius(), 1.15);
  assert.equal(reads, 0);

  const variant = {
    ...sys,
    world: {
      ...sys.world,
      objectList: list.filter(({ id }) => id !== last.id),
    },
  };
  assert.equal(evaluateRegionModifiers(state, variant).lightRadiusMult, 0.7);
  assert.equal(radius(), 1.15);
  state.changesByObjectId[last.id] = { lit: false };
  assert.equal(radius(), 0.7);
  state.regionId = "camp_edge";
  assert.equal(radius(), 1);
});
