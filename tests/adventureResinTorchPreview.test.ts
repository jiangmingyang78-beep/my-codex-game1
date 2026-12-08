import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCraftView } from "@/game/session/craftView";
import { consumeItem } from "@/systems/inventory";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Resin Torch recipe states the existing fuel limit and independent ignition", () => {
  const sys = getTestSystems();
  const item = sys.data.items.get("resin_torch");
  const gain = item?.effects.find(
    (effect) => effect.type === "restore_stat" && effect.stat === "light",
  );
  assert.ok(gain?.type === "restore_stat");
  const state = createTestRun({ systems: sys });
  const row = buildCraftView(state, sys).rows.find(
    (r) => r.id === "craft_resin_torch",
  );
  assert.match(
    row?.description ?? "",
    new RegExp(`up to ${gain.amount} Torch fuel`),
  );
  assert.match(row?.description ?? "", /even when fuel is full/);
});

test("Resin Torch fuel caps and ground ignition are independent", () => {
  const sys = getTestSystems();
  for (const { x, light, expected, ignites } of [
    { x: 472, light: 20, expected: 65, ignites: true },
    { x: 472, light: 90, expected: 100, ignites: true },
    { x: 472, light: 100, expected: 100, ignites: true },
    { x: 264, light: 100, expected: 100, ignites: false },
  ]) {
    const state = createTestRun({
      systems: sys,
      hero: { x, y: 408, light, facingX: 1, facingY: 0 },
      inventory: { resin_torch: 1 },
    });
    const used = consumeItem(state, sys, "resin_torch");
    assert.equal(used.ok, true);
    assert.equal(state.hero.light, expected);
    assert.equal(state.inventory.resin_torch ?? 0, 0);
    assert.equal(
      Boolean(state.elements.at(Math.floor(x / 16) + 1, 25)?.burning),
      ignites,
    );
  }
});
