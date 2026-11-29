import assert from "node:assert/strict";
import { ElementGrid } from "@/systems/world/elementGrid";
import { LightGrid } from "@/systems/world/lightGrid";
import { WorldContext } from "@/systems/world/worldContext";
import { it } from "./fixtures/it";

it("far lamps do not rebuild a fixed local flow and nearby lamps still do", () => {
  const light = new LightGrid(16);
  const ctx = new WorldContext({
    tileSize: 16,
    light,
    elements: new ElementGrid(16),
    tuning: { brightCost: 3, fireCost: 1, hearingTiles: 2 },
    solid: () => false,
    opaque: () => false,
    terrain: {
      fireproof: () => false,
      flammable: () => true,
      snowy: () => false,
    },
  });
  let builds = 0;
  const raw = ctx.flow.update.bind(ctx.flow);
  ctx.flow.update = (...args) => {
    builds++;
    return raw(...args);
  };
  const lamp = { id: "light", x: 1200, y: 8, radius: 32 };
  const recalc = () =>
    ctx.steer({ x: 88, y: 8 }, -0.5, 0, { x: 0, y: 0 }, true);
  ctx.prepare({ x: 8, y: 8 }, 0);
  light.sync(4, [lamp]);
  recalc();
  assert.equal(builds, 1);
  light.sync(4, [{ ...lamp, x: 1220 }]);
  recalc();
  assert.equal(builds, 1);
  light.sync(4, [{ ...lamp, x: 50 }]);
  recalc();
  assert.equal(builds, 2);
  light.sync(4, []);
  recalc();
  assert.equal(builds, 3);
  ctx.prepare({ x: 8, y: 8 }, 1);
  recalc();
  assert.equal(builds, 4);
});
