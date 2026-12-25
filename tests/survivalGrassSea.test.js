import assert from "node:assert/strict";
import test from "node:test";
import { createActorFoliageUpdate } from "@/survival/actorFoliageUpdate.js";
import { createGrassSea, meadowBand } from "@/survival/grassSea.js";
import { createTerrainField } from "@/survival/terrainField.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes.ts";

test("livestock leave pressure without adding render history to their save", () => {
  const field = createTerrainField({});
  const animal = Object.seal({ x: 39, y: 58 });
  const state = { player: { x: 10, y: 10 }, survival: { animals: [animal] } };
  const update = createActorFoliageUpdate({
    getState: () => state,
    mode: "survival",
    foliageAround: field.foliageAround,
  });
  update(1 / 60);
  assert.equal(field.getFoliage(2, 3), undefined);
  for (let i = 0; i < 20; i++) {
    animal.x += 7 / 60;
    update(1 / 60);
    field.stepFoliage(1 / 60);
  }
  assert.ok(field.getFoliage(2, 3).press > 1 / 6);
  assert.equal(field.getFoliage(2, 3).v, 0);
  assert.equal(field.getFoliage(2, 3).x, 0);
  field.foliageAround(39, 58, 80, 0.05);
  assert.notEqual(field.getFoliage(2, 3).v, 0);
  assert.deepEqual(Object.keys(animal), ["x", "y"]);
});

test("opposing footsteps leave pressure even when lateral impulses cancel", () => {
  const field = createTerrainField({});
  field.foliageAround(39, 58, 80, 0.05);
  field.foliageAround(41, 58, 80, 0.05);
  const patch = field.getFoliage(2, 3);
  assert.equal(patch.v, 0);
  assert.equal(patch.press, 1);
  field.stepFoliage(0.1);
  assert.ok(patch.press < 1 && patch.press > 0.5);
  for (let i = 0; i < 120; i++) field.stepFoliage(1 / 60);
  assert.equal(field.getFoliage(2, 3), undefined);
  field.foliageKick(2, 3, 12);
  field.clearFoliage();
  assert.equal(field.getFoliage(2, 3), undefined);
});

test("meadow heights vary across the map and repeat at negative coordinates", () => {
  const sample = () => Array.from({ length: 50 }, (_, i) => meadowBand(i - 25, -4));
  assert.deepEqual(sample(), sample());
  assert.deepEqual(new Set(sample()), new Set([0, 1, 2]));
});

test("strips share a bounded atlas, track pressure and only cover feet behind roots", (t) => {
  let fills = 0;
  const g = { fillRect() { fills++; } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => g }) },
  });
  const calls = [];
  const grass = createGrassSea({ drawImage: (...args) => calls.push(args) }, () => 0);
  const tile = Object.freeze({ x: 0, y: 0, tx: 0, ty: 0, type: 1, biomeId: 0 });
  const survival = { plots: {}, builds: {}, groundItems: {} };
  const state = { survival, player: { x: 8, y: 8 } };
  const camp = { x: 3, y: 0 };
  const render = (source = tile, impulse = null) => {
    grass.begin();
    grass.add(source, state, camp, () => impulse);
    grass.draw();
    return calls.splice(0);
  };
  const initial = render();
  assert.equal(initial.length, 2);
  state.camera = { x: 19, y: 0 };
  assert.deepEqual(render(), initial);
  state.camera.x = 20;
  assert.deepEqual(render(), []);
  state.camera = { x: 0, y: -235 };
  assert.deepEqual(render(), initial);
  state.camera.y = -236;
  assert.deepEqual(render(), []);
  state.camera = { x: 0, y: 0 };
  assert.ok(fills > 0);
  const before = fills;
  assert.deepEqual(render(), initial);
  assert.equal(fills, before);
  grass.drawGrassFront({ x: 8, y: 16 });
  grass.drawGrassFront({ x: 27, y: 8 });
  assert.equal(calls.length, 0);
  grass.drawGrassFront(state.player);
  assert.equal(calls.length, 1);
  const [atlas, sx, sy, w, h, x, y] = calls.pop();
  assert.equal(atlas, initial[1][0]);
  assert.equal(sx - x, initial[1][1] - initial[1][5]);
  assert.equal(sy - y, initial[1][2] - initial[1][6]);
  assert.ok(y >= 5 && y + h <= 14 && x >= 1 && x + w <= 15);
  const step = { x: 2, press: 1 };
  const pressed = render(tile, step);
  assert.notEqual(pressed[0][2], initial[0][2]);
  assert.deepEqual(pressed[0].slice(5), initial[0].slice(5));
  state.reducedMotion = true;
  assert.deepEqual(render(tile, step), initial);
  for (const type of [0, 2, 4, 5, 6, 9]) assert.deepEqual(render({ ...tile, type }), []);
  assert.deepEqual(render({ ...tile, biomeId: 1 }), []);
  assert.deepEqual(render({ ...tile, tx: camp.x, ty: camp.y }), []);
  for (const cells of Object.values(survival)) {
    cells[survivalCellKey(0, 0)] = true;
    assert.deepEqual(render(), []);
    delete cells[survivalCellKey(0, 0)];
  }
  state.elementGrid = { at: () => ({ burning: true }) };
  assert.deepEqual(render(), []);
  grass.drawGrassFront(state.player);
  assert.deepEqual(calls, []);
});
