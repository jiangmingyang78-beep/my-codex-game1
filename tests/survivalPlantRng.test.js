import assert from "node:assert/strict";
import test from "node:test";
import { createRng, nextRandom } from "@/core/rng";
import { makeRngStream } from "@/core/rngStreams";
import { createParticleEmitters } from "@/survival/particleEmitters.js";
import { createSurvivalParticles, lightOf } from "@/survival/particles.js";
import { deserializePlants } from "@/systems/survival/plantSystem";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";
import { cell, farm, saveApi } from "./fixtures/survivalFarm.js";

const noop = () => {};
function withRandom(seed, work) {
  const original = Math.random;
  try {
    Math.random = createRng(seed);
    return work();
  } finally {
    Math.random = original;
  }
}

test("100 frost pine seeds give identical drops with or without three leaves", (t) => {
  function fell(seed, effects) {
    const f = farm(seed);
    f.plant("frost_pine").hp = 1;
    return withRandom(seed, () => {
      effects?.leafBurst(50, 50, 3);
      f.act("chopPlant");
      assert.equal(f.drops.length, 1);
      return JSON.stringify(f.drops);
    });
  }
  const emitter = createParticleEmitters({ lightOf, spawn: noop });
  const particles = createSurvivalParticles({});
  const outcomes = new Set();
  let emitterDiff = 0;
  let particleDiff = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const direct = fell(seed);
    outcomes.add(direct);
    if (direct !== fell(seed, emitter)) emitterDiff++;
    if (direct !== fell(seed, particles)) particleDiff++;
  }
  t.diagnostic(
    `Emitter only ${emitterDiff}/100, full particles ${particleDiff}/100 different`,
  );
  assert.ok(outcomes.size > 1);
  assert.deepEqual([emitterDiff, particleDiff], [0, 0]);
});

function advance(cursor, count) {
  for (let i = 0; i < count; i++) cursor = nextRandom(cursor).state;
  return cursor;
}

test("successive felling, digging and gathering ignore mixed particle bursts", () => {
  function sequence(bursts) {
    const { run, plant, act, drops } = farm(42);
    const cursor = () => run.survival.plantLoot.rng;
    const effects = createParticleEmitters({ spawn: noop, lightOf });
    const history = [];
    function action(tool, draws) {
      const before = cursor();
      for (let i = 0; i < bursts; i++) {
        effects.leafBurst(50, 50, i + 1);
        effects.sparks(50, 50, "#ff8844", i + 3, "ember");
        effects.smokePuff(50, 50);
      }
      assert.equal(cursor(), before);
      act(tool);
      assert.equal(cursor(), advance(before, draws));
      history.push(cursor());
    }
    for (let i = 0; i < 2; i++) {
      const pine = plant("frost_pine");
      for (let hits = pine.hp - 1; hits > 0; hits--) action("chopPlant", 0);
      // Wood count, resin and pine cone chances, plus counts for successes.
      const random = createRng(cursor());
      random();
      const resin = random() < 0.55;
      if (resin) random();
      const cone = random() < 0.85;
      action("chopPlant", 3 + Number(resin) + Number(cone));
      assert.ok(pine.stump);
      for (let hits = pine.hp; hits > 0; hits--) action("chopPlant", 0);
      assert.equal(run.plantRegistry.size, 0);
      assert.deepEqual(drops.at(-1), { wood: 1 });
    }
    plant("frost_pine", cell.x, 0);
    action("chopPlant", 0);
    assert.deepEqual(drops.at(-1), { pine_cone: 1 });
    plant("snow_berry_bush");
    action("chopPlant", 3);
    assert.ok(drops.at(-1).berry_cutting);
    const bush = plant("snow_berry_bush");
    for (const tool of ["hand", "gather", "gather"]) {
      bush.stage = 2;
      action(tool, 2);
      assert.equal(bush.stage, 0);
    }
    return { history, drops };
  }
  const plain = withRandom(7, () => sequence(0));
  for (const bursts of [0, 1, 5]) {
    assert.deepEqual(
      withRandom(33, () => sequence(bursts)),
      plain,
    );
  }
});

test("hand chains adjacent plants once, leaving fixed wheat and wild yields off the stream", () => {
  const { run, plant, drops, act } = farm(23);
  const plot = { crop: "wheat", water: 1, growth: 24 };
  run.survival.plots[survivalCellKey(cell.x, cell.y)] = plot;
  const initial = run.survival.plantLoot.rng;
  act("hand");
  assert.deepEqual(drops, [{ wheat: 2 }, { seed: 2 }]);
  act("gather");
  assert.deepEqual(drops.pop(), { berry: 2 });
  assert.equal(run.survival.plantLoot.rng, initial);
  Object.assign(plot, { crop: "wheat", growth: 24 });
  const adjacent = plant("tundra_grass", cell.x + 1);
  const outside = plant("tundra_grass", cell.x + 2);
  act("hand");
  assert.equal(plot.crop, null);
  assert.equal(adjacent.stage, 0);
  assert.equal(outside.stage, 2);
  assert.deepEqual(drops.slice(2), [
    { wheat: 2 },
    { seed: 2 },
    { fiber: 2 + Math.floor(createRng(initial)() * 2) },
  ]);
  assert.equal(run.survival.plantLoot.rng, advance(initial, 1));
});

test("a saved cursor resumes mid-tree even when reusing the farm actions across worlds", (t) => {
  const { run, plant, act, drops } = farm(42);
  const api = saveApi(t, run);
  plant("snow_berry_bush");
  act("chopPlant");
  plant("frost_pine").hp = 2;
  act("chopPlant");
  const saved = api.serializeSave();
  const initial = makeRngStream(42, "survival/plantLoot");
  const checkpoint = run.survival.plantLoot.rng;
  assert.notEqual(checkpoint, initial);
  function finish() {
    drops.length = 0;
    act("chopPlant");
    assert.ok(drops[0].wood);
    return { drops: [...drops], cursor: run.survival.plantLoot.rng };
  }
  const uninterrupted = finish();
  const previous = run.survival;
  const fresh = api.makeSurvival(42);
  const loaded = api.hydrateLoadedSave(JSON.parse(saved));
  run.survival = loaded.survival;
  run.plantRegistry = deserializePlants(run.survival.plants);
  assert.equal(run.survival.plantLoot.rng, checkpoint);
  assert.notEqual(run.survival.plantLoot, fresh.plantLoot);
  assert.notEqual(run.survival.plantLoot, previous.plantLoot);
  assert.deepEqual(withRandom(99, finish), uninterrupted);
  assert.equal(fresh.plantLoot.rng, initial);
  assert.equal(previous.plantLoot.rng, uninterrupted.cursor);
  assert.equal(run.survival.iceFishingRng, 17);
  assert.equal(run.survival.weather.rngState, 25);
});

test("new worlds derive a stream but current saves require a uint32 cursor", (t) => {
  const api = saveApi(t, farm(0).run);
  const raw = JSON.parse(api.serializeSave());
  assert.equal(raw.version, 8);
  const initial = makeRngStream(0, "survival/plantLoot");
  const read = () => api.hydrateLoadedSave(structuredClone(raw));
  assert.equal(read().survival.plantLoot.rng, initial);
  for (const rng of [0, 0xffffffff]) {
    raw.survival.plantLoot = { rng };
    assert.equal(read().survival.plantLoot.rng, rng);
  }
  delete raw.survival.plantLoot;
  assert.equal(read(), null);
  for (const rng of [-1, 2 ** 32, 1.2, "1", null, false, NaN, Infinity]) {
    raw.survival.plantLoot = { rng };
    assert.equal(read(), null);
  }
  const classic = api.hydrateLoadedSave({
    version: 1,
    hero: { hp: 5 },
    survival: { age: 10, stock: {}, plots: {}, animals: [], builds: {} },
  });
  assert.equal(classic.survival.plantLoot.rng, initial);
  assert.equal(classic.survival.age, 20);
});

test("blank seed allocation skips catalogued and occupied slots without visual draws", (t) => {
  const api = saveApi(t, farm(1).run, {
    "emberwood-worlds:g6": '["51"]',
    "emberwood-survival-1:g6-52": "damaged",
    "emberwood-survival-1-53": "legacy",
  });
  let candidate = 51;
  const draws = t.mock.method(crypto, "getRandomValues", (values) =>
    values.fill(candidate++),
  );
  const visual = t.mock.method(Math, "random", createRng(7));
  assert.equal(api.seedFromText("42"), "42");
  assert.equal(draws.mock.callCount(), 0);
  const id = api.seedFromText("");
  assert.ok(api.validWorldId(id));
  assert.equal(id, "54");
  assert.equal(draws.mock.callCount(), 4);
  assert.equal(visual.mock.callCount(), 0);
});

test("32 occupied world IDs stop allocation and preserve the original bytes", (t) => {
  const slot = "emberwood-survival-1:g6-52";
  const api = saveApi(t, farm(1).run, { [slot]: "occupied" });
  const draws = t.mock.method(crypto, "getRandomValues", (values) =>
    values.fill(52),
  );
  assert.throws(
    () => api.randomWorldId(),
    /Could not select an unused world seed/,
  );
  assert.equal(draws.mock.callCount(), 32);
  assert.equal(localStorage.getItem(slot), "occupied");
});
