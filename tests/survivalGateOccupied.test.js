import assert from "node:assert/strict";
import test from "node:test";
import { createFarmHandActions } from "@/survival/farmHandActions.js";

function gateFixture({ player = false, pets = [], enemies = [] } = {}) {
  const open = { gate: true };
  const messages = [];
  const actions = [];
  const { interactWithHand } = createFarmHandActions(
    {
      getState: () => ({
        player: { overlapping: player },
        enemies,
        survival: { open, animals: pets },
      }),
      cultivatedAt: () => undefined,
      getSurvivalCamp: () => ({}),
      actionAt: (...args) => actions.push(args),
      clearRaidPaths: () => actions.push("clear"),
      incrementObstacleVersion: () => actions.push("obstacle"),
    },
    {
      sameTile: () => false,
      cellOverlaps: (actor) => actor.overlapping,
      say: (...args) => messages.push(args),
    },
  );
  const run = () =>
    interactWithHand({ x: 7, y: 16 }, "gate", { x: 120, y: 264 }, null, "gate");
  return { run, open, messages, actions };
}

test("a blocked gate distinguishes the player from creatures without toggling", () => {
  const pet = { overlapping: true };
  const enemy = { hp: 2, overlapping: true };
  const cases = [
    [{ player: true, pets: [pet] }, "Step out of the gate, then close it."],
    [
      { pets: [pet] },
      "Wait for the creature to clear the gate, then close it.",
    ],
    [
      { enemies: [enemy] },
      "Wait for the creature to clear the gate, then close it.",
    ],
  ];
  for (const [actors, message] of cases) {
    const result = gateFixture(actors);
    assert.equal(result.run(), false);
    assert.equal(result.open.gate, true);
    assert.deepEqual(result.messages, [[message, "denied"]]);
    assert.deepEqual(result.actions, []);
  }
});

test("a dead enemy does not keep the gate open or change successful side effects", () => {
  const result = gateFixture({ enemies: [{ hp: 0, overlapping: true }] });
  assert.equal(result.run(), true);
  assert.equal(result.open.gate, false);
  assert.deepEqual(result.actions, [
    ["reach", { x: 120, y: 264 }, "hand"],
    "clear",
    "obstacle",
  ]);
  assert.deepEqual(result.messages, [["The gate is closed.", "stone"]]);
});
