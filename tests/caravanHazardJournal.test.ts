import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { interact } from "@/systems/world/interact";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

test("The wreck journal reports the authored resin barrel radius and ground hazard", () => {
  const sys = getTestSystems();
  const barrel = sys.world.objects.get("burnt_caravan_barrel_1");
  assert.ok(barrel);
  const run = createTestRun({
    systems: sys,
    regionId: barrel.regionId,
    hero: { x: barrel.x, y: barrel.y - sys.world.tileSize },
  });
  const rule = sys.data.regions.get(barrel.regionId)?.environmentRule;
  assert.ok(rule?.type === "explosive_barrels");
  const radius = rule.blastRadiusTiles * sys.world.tileSize;
  const edge = addTestEnemy(run, sys, "ash_wolf", {
    x: barrel.x + radius,
    y: barrel.y,
  });
  const outside = addTestEnemy(run, sys, "ash_wolf", {
    x: barrel.x - radius - 1,
    y: barrel.y,
  });
  assert.equal(
    buildFieldJournal(run, sys, []).location.hazard,
    `Resin barrels hit enemies within ${rule.blastRadiusTiles} tiles. Watch for burning ground.`,
  );
  assert.equal(interact(run, sys, barrel.id).ok, true);
  assert.equal(run.enemiesById[edge.id], undefined);
  assert.equal(outside.hp, 4);
  assert.equal(run.changesByObjectId[barrel.id]?.opened, true);
  assert.equal(
    run.elements.surfaceAt(
      Math.floor(barrel.x / sys.world.tileSize),
      Math.floor(barrel.y / sys.world.tileSize),
      false,
    ),
    "burning",
  );
});
