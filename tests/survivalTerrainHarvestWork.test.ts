import assert from "node:assert/strict";
import { test } from "node:test";
import { terrainHarvestWork } from "@/survival/terrainHarvestWork.js";

test("frost vein harvest preview shares the actual held-Vajra and owned-Copper rules", () => {
  const pick = { tool: "pick" };
  const noQuickItem = () => undefined;
  const stock = { vajra_rod: 1, copperPick: 0 };
  const bare = terrainHarvestWork(pick, 6, "frostOre", stock, noQuickItem);
  assert.equal(bare.allowed, false);
  const vajra = terrainHarvestWork(pick, 6, "frostOre", stock, () => ({
    key: "vajra_rod",
  }));
  assert.equal(vajra.allowed, true);
  assert.equal(vajra.workPerStrike, 2);
  const copper = terrainHarvestWork(
    pick,
    6,
    "frostOre",
    { vajra_rod: 0, copperPick: 1 },
    noQuickItem,
  );
  assert.deepEqual(copper, vajra);
});

test("ordinary stone uses one work per basic strike; tree strikes ignore mining upgrades", () => {
  const stock = { vajra_rod: 1, copperPick: 0 };
  const stone = terrainHarvestWork(
    { tool: "pick" },
    6,
    "stone",
    stock,
    () => undefined,
  );
  assert.equal(stone.allowed, true);
  assert.equal(stone.workPerStrike, 1);
  const tree = terrainHarvestWork(
    { tool: "axe" },
    0,
    null,
    { ...stock, copperPick: 1 },
    () => {
      assert.fail("A tree harvest should not look up a mining quick item");
    },
  );
  assert.equal(tree.tool, "axe");
  assert.equal(tree.workPerStrike, 1);
});
