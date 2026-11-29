import assert from "node:assert/strict";
import { loadGameData } from "@/core/gameData";
import type { Inventory } from "@/core/types";
import {
  bucklerBlockCooldown,
  heroLightRadiusMultiplier,
  heroMoveSpeedMultiplier,
} from "@/systems/itemEffects";
import { LightGrid } from "@/systems/world/lightGrid";
import { it } from "./fixtures/it";

it("pixel block queries keep negative tile boundaries and do not include sky", () => {
  const grid = new LightGrid(16);
  grid.sync(13, [{ id: "torch", x: -8, y: -8, radius: 1 }]);
  assert.equal(grid.blockAtPixel(-8, -8), 15);
  assert.equal(grid.blockAtPixel(-0.01, -0.01), 15);
  assert.equal(grid.blockAtPixel(0, 0), 0);
  assert.deepEqual(grid.getLightLevel(0, 0), {
    sky: 13,
    block: 0,
    effective: 13,
  });
  grid.sync(13, []);
  assert.equal(grid.blockAtPixel(-8, -8), 0);
});

it("equipment stats use current own keys and ignore nonpositive counts", () => {
  const data = loadGameData();
  const stock = Object.create({ iron_boots: 1, iron_buckler: 1 }) as Inventory;
  assert.equal(heroMoveSpeedMultiplier(data, stock), 1);
  assert.equal(bucklerBlockCooldown(data, stock), null);
  stock.iron_buckler = 1;
  stock.iron_boots = 2;
  assert.equal(heroMoveSpeedMultiplier(data, stock), 1.1);
  assert.equal(bucklerBlockCooldown(data, stock), 14);
  const startingRadius = heroLightRadiusMultiplier(data, stock);
  stock.iron_buckler = -1;
  Reflect.deleteProperty(stock, "iron_boots");
  assert.equal(bucklerBlockCooldown(data, stock), null);
  assert.equal(heroMoveSpeedMultiplier(data, stock), 1);
  assert.equal(heroLightRadiusMultiplier(data, stock), startingRadius);
});

it("catalogs with more than one lantern or shield still combine owned effects", () => {
  const data = loadGameData();
  const items = new Map(data.items);
  const lantern = items.get("ember_lantern");
  const shield = items.get("iron_buckler");
  assert.ok(lantern && shield);
  items.set("extra_lantern", {
    ...lantern,
    id: "extra_lantern",
    effects: [
      { trigger: "owned", type: "light_radius_multiplier", multiplier: 1.1 },
    ],
  });
  items.set("extra_shield", {
    ...shield,
    id: "extra_shield",
    effects: [{ trigger: "owned", type: "periodic_block", cooldownSec: 6 }],
  });
  const modded = { ...data, items };
  const base = heroLightRadiusMultiplier(modded, {});
  const stock = {
    extra_lantern: 1,
    extra_shield: 1,
    ember_lantern: 1,
    iron_buckler: 1,
  };
  assert.equal(heroLightRadiusMultiplier(modded, stock), base * 1.1 * 1.35);
  assert.equal(bucklerBlockCooldown(modded, stock), 6);
  Reflect.deleteProperty(stock, "extra_shield");
  assert.equal(bucklerBlockCooldown(modded, stock), 14);
});
