import assert from "node:assert/strict";
import test from "node:test";
import {
  type ContentFlags,
  createContentFixture,
  createWorldContent,
} from "@/core/features/flags";
import {
  commitDescent,
  dispatch,
  newWorld,
  restoreJournal,
} from "@/timeline/events";
import { knowledgeGraph } from "@/timeline/projections/knowledgeGraph";

const off = {
  graph: false,
  ancientTree: false,
  lighthouse: false,
  bird: false,
  wolf: false,
  mechWeapon: false,
} as const;
const camp = { era: "present", kind: "survivor" } as const;
const hero = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const deer = { era: "future", kind: "deer" } as const;
const device = { unlockedHeroes: [], metaUnlocks: ["graph", "wolf"] };

test("production flags ignore ambient options and stay frozen", () => {
  const world = newWorld("camp");
  const options = { worldId: world.worldId, device, url: "?wolf=1", debug: true };
  const flags = createWorldContent(options)(world);
  assert.deepEqual(flags, off);
  assert.ok(Object.isFrozen(flags));
  assert.equal(Reflect.set(flags, "wolf", true), false);
  assert.deepEqual(createWorldContent(world)(world), off);
});

test("interleaved worlds and same-ID fixtures cannot change each other", () => {
  const a = newWorld("cedar");
  const b = newWorld("pine");
  const enabled: (keyof ContentFlags)[] = ["graph", "wolf"];
  const readA = createContentFixture(a, enabled);
  enabled.push("bird");
  const readB = createContentFixture(b, ["bird"]);
  const separate = createContentFixture(newWorld("cedar"), ["ancientTree"]);
  assert.deepEqual(readA(a), { ...off, graph: true, wolf: true });
  assert.deepEqual(readB(b), { ...off, bird: true });
  assert.deepEqual(separate(a), { ...off, ancientTree: true });
  assert.throws(() => readA(b), /wrong content world/);
  assert.throws(() => readB(a), /wrong content world/);
  assert.equal(Reflect.set(readA(a), "bird", true), false);
  assert.deepEqual(readA(a), { ...off, graph: true, wolf: true });
  assert.deepEqual(createWorldContent(a)(a), off);
  assert.deepEqual(createWorldContent(b)(b), off);
});

test("one snapshot follows the journal across eras and replay", () => {
  const world = newWorld("journey");
  const read = createContentFixture(world, ["lighthouse", "mechWeapon"]);
  const snapshot = read(world);
  assert.deepEqual(snapshot, { ...off, lighthouse: true, mechWeapon: true });
  assert.ok(Object.isFrozen(snapshot));
  const past = commitDescent(world, {
    txId: "away", route: { activeForm: camp, targetForm: hero },
  }, device);
  const present = commitDescent(past, {
    txId: "home", route: { activeForm: hero, targetForm: camp },
  }, device);
  const future = commitDescent(present, {
    txId: "visit", route: { activeForm: camp, targetForm: deer },
  }, device);
  const saved = JSON.stringify(future.events);
  const restored = restoreJournal(world.worldId, JSON.parse(saved));
  for (const journal of [past, present, future, restored]) {
    assert.strictEqual(read(journal), snapshot);
  }
  assert.equal(JSON.stringify(restored.events), saved);
  assert.deepEqual(createWorldContent(restored)(restored), off);
});

test("graph off preserves the sluice blueprint and its event history", () => {
  const world = newWorld("valley");
  const read = createWorldContent(world);
  const past = commitDescent(world, {
    txId: "travel", route: { activeForm: camp, targetForm: hero },
  }, device);
  const found = dispatch(past, [{
    worldId: world.worldId,
    commandId: "find",
    presentDay: 1,
    zone: "valley",
    kind: "past.knowledge_discovered",
    knowledgeId: "sluice",
    visualEcho: { canal: "damaged" },
  }]);
  assert.equal(read(found).graph, false);
  const nodes = knowledgeGraph(found, { water: true, seeds: false });
  assert.deepEqual(nodes.find((node) => node.landmark === "canal"), {
    worldId: "valley",
    landmark: "canal",
    history: ["e:2"],
    available: false,
    blueprint: "sluice",
    completedBy: "e:2",
  });
});
