import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlan, interact, step } from "@/features/forestEdge/sim/commands";
import { advance, canopy, habitat, scentAt, wildlife } from "@/features/forestEdge/sim/ecology";
import { parseForestSave } from "@/features/forestEdge/sim/save";
import { type ForestState, type Plan, balance, belt, fencePosts, freshForest, landmarks } from "@/features/forestEdge/sim/state";
import { distance, homeTrail, passable, route } from "@/features/forestEdge/sim/terrain";

function logging(plan: Plan) {
  const state = freshForest();
  state.player = landmarks.board;
  assert.equal(choosePlan(state, plan), true);
  return state;
}

function dusk(state: ForestState) {
  state.player = landmarks.home;
  assert.equal(interact(state, "dusk"), true);
  assert.ok(state.night);
  return state.night;
}

function dawn(state: ForestState) {
  state.player = landmarks.home;
  assert.equal(interact(state, "sleep"), true);
}

test("Forest Edge shelterbelt protects crops and grows medicinal ferns", () => {
  const state = logging("keep");
  const night = dusk(state);
  assert.equal(night.guard, true);
  assert.ok(night.wolf.length > 20);
  assert.equal(night.deer.some((cell) => distance(cell, landmarks.garden) === 0), false);
  dawn(state);
  assert.equal(state.crops, 6);
  assert.ok(state.tracks.some(({ kind }) => kind === "wolf"));
  dusk(state);
  dawn(state);
  state.player = landmarks.fern;
  assert.equal(interact(state, "fern"), true);
  assert.equal(state.herbs, 1);
  assert.equal(state.plants.berry.age, 0);
});

test("Forest Edge clearing grows berries and exposed crops are bitten once", () => {
  const state = logging("window");
  assert.equal(state.wood, 12);
  assert.ok(belt.every((cell) => passable(state, cell)));
  const night = dusk(state);
  assert.equal(night.guard, false);
  assert.ok(night.deer.some((cell) => distance(cell, landmarks.garden) === 0));
  advance(state, night.biteAt - state.minute);
  assert.equal(state.crops, 1);
  dawn(state);
  assert.equal(state.crops, 3);
  dusk(state);
  dawn(state);
  state.player = landmarks.berry;
  assert.equal(interact(state, "berry"), true);
  assert.equal(state.food, 2);
  assert.equal(state.plants.fern.age, 0);
});

test("Forest Edge side opening supports both plants and wind changes the wolf patrol", () => {
  const state = logging("side");
  assert.deepEqual(habitat(state), { shade: true, opening: true });
  assert.equal(dusk(state).guard, false);
  dawn(state);
  assert.equal(dusk(state).guard, true);
  dawn(state);
  assert.equal(state.plants.fern.ready, 1);
  assert.equal(state.plants.berry.ready, 1);
});

test("Forest Edge fence spends wood and excludes deer without blocking the garden for the player", () => {
  const state = logging("window");
  state.player = landmarks.garden;
  assert.equal(interact(state, "fence"), true);
  assert.equal(state.wood, 8);
  assert.equal(interact(state, "fence"), false);
  assert.ok(fencePosts.every((point) => !passable(state, point)));
  assert.equal(passable(state, landmarks.garden), true);
  assert.equal(passable(state, landmarks.garden, true), false);
  assert.equal(dusk(state).damage, 0);
  dawn(state);
  state.player = landmarks.garden;
  assert.equal(interact(state, "harvest"), true);
  assert.equal(interact(state, "harvest"), false);
  assert.equal(state.food, 8);
});

test("Forest Edge canopy reduces scent and lookout bait changes where wolves go", () => {
  const intact = logging("keep");
  const cleared = logging("window");
  const upwind = { x: 13, y: 9 };
  const downwind = { x: 23, y: 9 };
  assert.ok(scentAt(cleared, upwind, downwind) > scentAt(intact, upwind, downwind));
  assert.ok(scentAt(cleared, upwind, downwind) > scentAt(cleared, downwind, upwind));
  intact.player = landmarks.lookout;
  assert.equal(interact(intact, "far"), true);
  assert.equal(dusk(intact).guard, false);
  dawn(intact);
  assert.equal(intact.bait, "off");
});

test("Forest Edge round-trips mid-patrol and rejects broken saves before they can reach the simulation", () => {
  const state = logging("window");
  assert.equal(interact(state, "replant"), true);
  dusk(state);
  advance(state, 103);
  const restored = parseForestSave(JSON.parse(JSON.stringify(state)));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  assert.deepEqual(wildlife(restored), wildlife(state));
  assert.equal(parseForestSave({ version: 1 }), null);
  assert.equal(parseForestSave({ ...state, night: null }), null);
  assert.equal(parseForestSave({ ...state, tracks: [null] }), null);
  assert.equal(parseForestSave({ ...state, food: "3" }), null);
  dawn(restored);
  assert.equal(canopy(restored), 0);
  dusk(restored);
  dawn(restored);
  assert.equal(canopy(restored), 1);
});

test("Forest Edge delays a mature sapling when the player occupies its tile at dawn", () => {
  const state = logging("window");
  assert.equal(interact(state, "replant"), true);
  dusk(state);
  dawn(state);
  dusk(state);
  state.player = belt[0];
  advance(state, balance.dayEnd - state.minute);
  assert.equal(passable(state, state.player), true);
  assert.ok(parseForestSave(state));
  dusk(state);
  dawn(state);
  assert.equal(passable(state, belt[0]), false);
});

test("Forest Edge returns from a wolf encounter and keeps both continuous trails usable", () => {
  const state = logging("keep");
  const night = dusk(state);
  state.minute = balance.dusk + Math.ceil(12 / night.wolf.length * balance.patrolMinutes);
  const wolf = wildlife(state).find(({ kind }) => kind === "wolf");
  assert.ok(wolf);
  const start = [{ x: wolf.x - 1, y: wolf.y }, { x: wolf.x, y: wolf.y - 1 }]
    .find((point) => passable(state, point));
  assert.ok(start);
  state.player = start;
  state.health = 1;
  assert.equal(step(state, { x: wolf.x - start.x, y: wolf.y - start.y }), "retreated");
  assert.deepEqual(state.player, freshForest().player);
  assert.equal(interact(state, "eat"), true);
  const short = homeTrail(state, "short");
  const long = homeTrail(state, "long");
  assert.ok(short && long && long.length >= short.length + 8);
  for (const path of [short, long]) {
    assert.equal(distance(path.at(-1)!, landmarks.home), 0);
    assert.ok(path.every((cell, i) => !i || distance(cell, path[i - 1]) === 1));
  }
  assert.equal(route(state, state.player, state.player)?.length, 0);
  assert.equal(route(state, state.player, belt[0]), null);
});

test("Forest Edge consumes dawn rations and records changes to a previously cut logging plan", () => {
  const state = logging("window");
  assert.equal(choosePlan(state, "keep"), true);
  assert.equal(state.plan, "keep");
  assert.equal(canopy(state), 0);
  assert.equal(choosePlan(state, "keep"), false);
  for (let i = 0; i < 4; i++) {
    dusk(state);
    dawn(state);
  }
  assert.equal(state.food, 0);
  assert.equal(state.health, 3);
  assert.match(state.last, /ran out of food/);
});
