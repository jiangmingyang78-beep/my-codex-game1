import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { describeInteractionFeedback } from "@/game/session/interactionEventFeedback";
import { craft } from "@/systems/crafting";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("the crafting receipt reports the completed output, not the recipe title or requested batch", () => {
  const sys = getTestSystems();
  const state = createTestRun({
    inventory: { berry: 7, wood: 6, ration: 17 },
  });
  Object.assign(state.hero, sys.world.campfire);
  for (const batch of [false, true]) {
    const result = craft(state, sys, "cook_ration", batch);
    assert.ok(result.ok);
    const event = result.events.find((e) => e.type === EVT.craftDone);
    assert.ok(event);
    const count = batch ? 2 : 1;
    assert.deepEqual(describeInteractionFeedback(event, sys), {
      toast: {
        kind: "gain",
        label: `Crafted Baked Berry Cake ×${count}`,
        key: `craft:cook_ration:${count}`,
      },
      sfx: "craft",
    });
  }
  assert.equal(state.inventory.ration, 20);
  assert.equal(state.inventory.berry, 1);
  assert.equal(state.inventory.wood, 3);
});

test("non-item campfire upgrades keep their existing notice and craft sound", () => {
  const sys = getTestSystems();
  const state = createTestRun({ inventory: { wood: 6, stone: 4 } });
  Object.assign(state.hero, sys.world.campfire);
  const result = craft(state, sys, "raise_camp_2");
  assert.ok(result.ok);
  const event = result.events.find((e) => e.type === EVT.craftDone);
  assert.ok(event);
  assert.deepEqual(describeInteractionFeedback(event, sys), {
    toast: {
      kind: "gain",
      label: "Crafted: Upgrade Campfire to Level 2",
      key: "craft:raise_camp_2",
    },
    sfx: "craft",
  });
});
