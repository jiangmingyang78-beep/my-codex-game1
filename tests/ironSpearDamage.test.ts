import assert from "node:assert/strict";
import test from "node:test";
import { currentWeapon } from "@/systems/combat/heroAttack";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Iron Spear sets base attack damage before hero and blade bonuses", () => {
  const sys = getTestSystems();
  const { damage, rangeTiles } = currentWeapon(
    createTestRun({ inventory: { iron_spear: 1 } }),
    sys,
  );
  assert.equal(damage, 2);
  assert.equal(rangeTiles, 1.75);
  for (const [inventory, expected] of [
    [{ iron_spear: 1 }, 3],
    [{ iron_spear: 1, iron_blade: 1 }, 5],
  ] as const) {
    const weapon = currentWeapon(
      createTestRun({ heroId: "gale_smith", inventory }),
      sys,
    );
    assert.equal(weapon.damage, expected);
    assert.equal(weapon.rangeTiles, 1.75);
  }
});
