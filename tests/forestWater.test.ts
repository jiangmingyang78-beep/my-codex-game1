import assert from "node:assert/strict";
import { test } from "node:test";
import { bayActions, bayBirds, bayTrail, driftAmount } from "@/features/forestEdge/sim/backbay";
import { interact, primaryAction, step } from "@/features/forestEdge/sim/commands";
import { advance } from "@/features/forestEdge/sim/ecology";
import { entranceForecast } from "@/features/forestEdge/sim/guidance";
import { legacyOptions, startWithLegacy } from "@/features/forestEdge/sim/legacy";
import { parseForestSave } from "@/features/forestEdge/sim/save";
import { type ForestState, type Point, balance, freshForest, landmarks } from "@/features/forestEdge/sim/state";
import { distance, passable, position, walkingRoute } from "@/features/forestEdge/sim/terrain";
import { geography } from "@/features/forestEdge/sim/waterState";

function nextDay(state: ForestState, day: number) {
  while (state.day < day) {
    if (!state.night) advance(state, balance.dusk - state.minute);
    advance(state, balance.dayEnd - state.minute);
  }
}

function go(state: ForestState, destination: Point) {
  const path = walkingRoute(state, destination);
  assert.ok(path);
  for (const tile of path) {
    const at = position(state);
    assert.equal(step(state, { x: tile.x - at.x, y: tile.y - at.y }), "moved");
  }
  assert.equal(distance(position(state), destination), 0);
}

function roundTrip(state: ForestState) {
  const restored = parseForestSave(JSON.parse(JSON.stringify(state)));
  assert.ok(restored);
  assert.deepEqual(restored, state);
  return restored;
}

test("keeping the island allows a rope route through both levels of the same cavern", () => {
  let state = freshForest();
  const { chamber } = geography;
  nextDay(state, 4);
  go(state, chamber.low.bank);
  assert.equal(primaryAction(state)?.id, "water-enter-low");
  assert.ok(interact(state, "water-enter-low"));
  assert.equal(walkingRoute(state, chamber.shelf), null);
  go(state, chamber.wood);
  const wood = state.wood;
  assert.ok(interact(state, "water-take-wood"));
  assert.equal(state.wood, wood + 2);
  assert.equal(state.last, "You recovered 2 wood from the exposed mud.");
  assert.equal(interact(state, "water-take-wood"), false);
  go(state, chamber.shaft);
  assert.ok(interact(state, "water-read-shaft"));
  assert.match(state.last, /You can fasten the old rope/);
  assert.ok(interact(state, "water-tie-shaft"));
  state = roundTrip(state);
  assert.ok(interact(state, "water-read-shaft"));
  assert.match(state.last, /already tied.*High-bank Well/);
  assert.equal(interact(state, "water-tie-shaft"), false);
  nextDay(state, 7);
  assert.equal(state.water.chamber.visit, null);
  assert.equal(distance(state.player, chamber.low.bank), 0);
  assert.match(state.last, /safety line/);
  assert.equal(state.water.nest.berth, "north");
  assert.equal(entranceForecast(state, "high")?.reason, "Well accessible");
  go(state, chamber.high.bank);
  assert.ok(interact(state, "water-enter-high"));
  go(state, chamber.shelf);
  assert.ok(interact(state, "water-take-seeds"));
  assert.equal(state.herbs, 1);
  go(state, chamber.high.entry);
  assert.ok(interact(state, "water-exit"));
  go(state, geography.habitat.south);
  assert.ok(interact(state, "water-plant-seeds"));
  nextDay(state, 10);
  assert.equal(state.water.habitat.patches.south?.stage, "fruit");
});

test("a loose island docks at noon, reveals willow roots, and can drift back north", () => {
  let state = freshForest();
  go(state, geography.shore.north.bank);
  assert.ok(interact(state, "water-toggle-mooring"));
  nextDay(state, 7);
  assert.equal(state.water.nest.voyage?.side, "south");
  state = roundTrip(state);
  go(state, geography.shore.south.bank);
  assert.ok(interact(state, "water-wait-island"));
  assert.equal(state.minute, geography.nest.landing);
  assert.equal(state.water.nest.berth, "south");
  nextDay(state, 8);
  assert.ok(interact(state, "water-wait-nestbirds"));
  assert.equal(primaryAction(state)?.id, "water-watch-nestbirds");
  assert.ok(interact(state, "water-watch-nestbirds"));
  assert.equal(state.water.chamber.rope, false);
  assert.equal(state.water.chamber.roots, true);
  advance(state, geography.nest.seed - state.minute);
  assert.equal(state.water.habitat.patches.south?.stage, "seed");
  go(state, geography.chamber.high.bank);
  assert.ok(interact(state, "water-enter-high"));
  nextDay(state, 9);
  assert.equal(state.water.chamber.visit, null);
  go(state, geography.shore.south.bank);
  assert.ok(interact(state, "water-toggle-mooring"));
  nextDay(state, 15);
  assert.equal(state.water.nest.voyage?.side, "north");
  advance(state, geography.nest.landing - state.minute);
  assert.equal(state.water.nest.berth, "north");
});

test("weir changes affect the next flow, gathered drift is single use, and actual deer visits bring wolves", () => {
  const gathered = freshForest();
  const split = freshForest();
  go(split, geography.bay.fork);
  const label = () => bayActions(split).find(({ id }) => id === "water-set-weir")?.label;
  assert.match(label() ?? "", /Next flow to the side channels/);
  assert.ok(interact(split, "water-set-weir"));
  assert.match(label() ?? "", /Next flow to the Backbay/);
  for (const state of [gathered, split]) nextDay(state, 8);
  advance(gathered, 60);
  advance(split, 60);
  assert.deepEqual(bayBirds(gathered), ["main"]);
  assert.deepEqual(bayBirds(split), ["west", "east"]);
  assert.equal(driftAmount(gathered, "main"), driftAmount(split, "west") + driftAmount(split, "east"));
  go(gathered, geography.bay.fork);
  assert.ok(interact(gathered, "water-set-weir"));
  assert.equal(gathered.water.bay.shape, "gather");
  for (const state of [gathered, split]) nextDay(state, 10);
  assert.equal(gathered.water.bay.lastDeer, 9);
  advance(gathered, balance.dusk - gathered.minute);
  advance(split, balance.dusk - split.minute);
  assert.ok(gathered.night?.wolf.some((tile) => distance(tile, geography.bay.narrows) === 0));
  assert.ok(!split.night?.wolf.some((tile) => distance(tile, geography.bay.sites.main) === 0));
  nextDay(split, 11);
  for (const side of ["west", "east"] as const) {
    go(split, geography.bay.sites[side]);
    const food = split.food;
    assert.ok(interact(split, "water-gather-drift"));
    assert.equal(split.food, food + driftAmount(split, side));
    assert.equal(interact(split, "water-gather-drift"), false);
  }
  nextDay(gathered, 11);
  go(gathered, geography.bay.sites.main);
  const shortcut = bayTrail(gathered, "shortcut");
  const detour = bayTrail(gathered, "detour");
  assert.ok(shortcut && detour && detour.length > shortcut.length);
  assert.ok(shortcut.some((tile) => distance(tile, geography.bay.narrows) === 0));
  assert.ok(detour.every((tile) => distance(tile, geography.bay.narrows) > 0));
  nextDay(split, 13);
  assert.equal(driftAmount(split, "west"), 0);
});

test("shoal flooding returns the player to shore and a legacy carries only one landmark and map", () => {
  const state = freshForest();
  nextDay(state, 3);
  const { bed, bank } = geography.shore.north;
  go(state, bed);
  assert.ok(interact(state, "water-build-nursery"));
  nextDay(state, 5);
  assert.equal(distance(state.player, bank), 0);
  assert.ok(!passable(state, bed));
  assert.deepEqual(legacyOptions(state), []);
  nextDay(state, 15);
  state.food = 20;
  const next = startWithLegacy(state, "nursery-north", "shoal-north");
  assert.ok(next);
  assert.equal(state.day, 15);
  assert.equal(next.day, 1);
  assert.deepEqual(next.player, freshForest().player);
  assert.equal(next.food, balance.initial.food);
  assert.equal(next.water.legacy?.note.day, 3);
  assert.deepEqual(next.water.notes, {});
  assert.ok(next.water.pools.north.nursery);
  assert.ok(!next.water.pools.south.nursery);
  assert.equal(next.water.habitat.growth, 0);
  roundTrip(next);
  nextDay(next, 7);
  assert.equal(next.water.pools.north.drift, 7);
});

test("entrance guidance follows movement across night and old Forest Edge saves gain water state", () => {
  const state = freshForest();
  nextDay(state, 3);
  advance(state, balance.dayEnd - 30 - state.minute);
  state.player = { x: landmarks.home.x, y: landmarks.home.y };
  const forecast = entranceForecast(state, "low");
  assert.equal(forecast?.day, 4);
  assert.equal(forecast?.night, true);
  assert.equal(forecast.reason, "Gate exposed");
  const { water, ...old } = state;
  assert.deepEqual(parseForestSave(old), { ...old, water: freshForest().water });
  assert.equal(parseForestSave({ ...state, water: { ...water, nest: { ...water.nest, berth: "west" } } }), null);
});


test("reed weir forecasts absolute dawns and leaves the current deposit unchanged", () => {
  let state = freshForest();
  for (const [day, expected] of [[1, 7], [6, 7], [7, 14], [8, 14], [13, 14], [14, 21]]) {
    nextDay(state, day);
    go(state, geography.bay.fork);
    const before = { ...state.water.bay };
    const minute = state.minute;
    assert.ok(interact(state, "water-read-weir"));
    assert.match(state.last, new RegExp(`^Day ${expected} at dawn:`));
    assert.deepEqual(state.water.bay, before);
    assert.equal(state.minute, minute);
  }
  assert.equal(state.water.bay.laid, 14);
  assert.ok(interact(state, "water-set-weir"));
  assert.match(state.last, /feed both side channels.*dawn on Day 21/);
  assert.equal(state.water.bay.valve, "split");
  assert.equal(state.water.bay.shape, "gather");
  state = roundTrip(state);
  nextDay(state, 21);
  go(state, geography.bay.fork);
  assert.equal(state.water.bay.laid, 21);
  assert.equal(state.water.bay.shape, "split");
  assert.ok(interact(state, "water-set-weir"));
  assert.match(state.last, /concentrate drift in the Backbay.*dawn on Day 28/);
  assert.equal(state.water.bay.shape, "split");
  state = roundTrip(state);
  nextDay(state, 28);
  assert.equal(state.water.bay.laid, 28);
  assert.equal(state.water.bay.shape, "gather");
});
