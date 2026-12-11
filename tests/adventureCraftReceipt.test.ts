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

test("campfire upgrades use the specific level receipt without a duplicate while keeping the craft sound", () => {
  const sys = getTestSystems();
  const state = createTestRun({ inventory: { wood: 12, stone: 8, ingot: 1 } });
  Object.assign(state.hero, sys.world.campfire);
  for (const level of [2, 3]) {
    const result = craft(state, sys, `raise_camp_${level}`);
    assert.ok(result.ok);
    const upgrade = result.events.find((e) => e.type === EVT.campUpgraded);
    const finished = result.events.find((e) => e.type === EVT.craftDone);
    assert.ok(upgrade && finished);
    assert.deepEqual(describeInteractionFeedback(upgrade, sys), {
      toast: {
        kind: "gain",
        label: `Campfire upgraded to Level ${level}. The light reaches farther.`,
        key: `camp:upgrade:${level}`,
      },
    });
    assert.deepEqual(describeInteractionFeedback(finished, sys), {
      sfx: "craft",
    });
  }
  assert.equal(state.campLevel, 3);
});
