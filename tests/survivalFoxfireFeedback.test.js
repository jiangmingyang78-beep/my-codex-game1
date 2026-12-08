import assert from "node:assert/strict";
import { test } from "node:test";
import { SIZE } from "../src/frontend/src/survival/config.js";
import {
  activateMythTool,
  mythGearLights,
} from "../src/frontend/src/survival/mythGearRuntime.js";

test("foxfire reports its light radius without fuel and keeps the previous render settings", () => {
  const survival = { stock: { kitsunebi_lantern: 1 }, myth: {} };
  const player = { x: 8, y: 24 };
  const receipts = [];
  let writes = 0;
  const run = {
    survival,
    player,
    survivalHud() {},
    writeSave() {
      writes++;
      return true;
    },
    say(message) {
      receipts.push(message);
    },
  };
  assert.equal(activateMythTool(run, "kitsunebi_lantern"), true);
  const lights = [];
  mythGearLights(survival, player, lights);
  assert.deepEqual(lights, [
    {
      id: "ghost-lantern",
      x: 8,
      y: 24,
      radius: 3 * SIZE,
      color: [91, 224, 190],
    },
  ]);
  assert.equal(activateMythTool(run, "kitsunebi_lantern"), true);
  const off = [];
  mythGearLights(survival, player, off);
  assert.deepEqual(off, []);
  assert.deepEqual(survival.stock, { kitsunebi_lantern: 1 });
  assert.equal(writes, 2);
  assert.deepEqual(receipts, [
    "Kitsunebi Lantern lit. 3-tile light radius; no fuel needed.",
    "Kitsunebi Lantern off.",
  ]);
});
