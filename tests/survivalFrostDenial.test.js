import assert from "node:assert/strict";
import test from "node:test";
import { createFarmPointer } from "@/survival/farmPointer.js";
import { createFarmTerrainTools } from "@/survival/farmTerrainTools.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("Frost denial repeats text but sounds once per continuous target and reason", () => {
  const press = () => ({ start: 0, button: 0, tool: "axe", position: { x: 0, y: 0 } });
  const state = { pointerPress: press(), nextWork: 0 };
  const messages = [];
  const sounds = [];
  const ore = { name: "Frost" };
  let reachable = true;
  let inside = true;
  const deps = {
    getState: () => ({ tick: 1000, enemies: [], survival: { builds: {} } }),
    iceFishingSpotAt: () => null,
    cultivatedAt: () => null,
    harvestResource: () => ({ tool: "pick" }),
    rockMaterial: () => "frostOre",
    oreTypes: { frostOre: ore },
    stockLabels: { copperPick: "Copper Pick", vajra_rod: "Vajra Rod" },
    setMessage: (message) => messages.push(message),
  };
  const links = {
    canvasWorldPoint: (x, y) => inside ? { x, y } : null,
    worldCell: (at) => at,
    canReachCell: () => reachable,
    say(message, cue) {
      deps.setMessage(message);
      sounds.push(cue);
    },
    actSurvival({ x, y }, action) {
      assert.equal(action, "axe");
      terrain.actAxe({}, 1000, x, y, survivalCellKey(x, y), {}, 6, {});
    },
  };
  const terrain = createFarmTerrainTools(deps, state, links);
  const { holdPointer } = createFarmPointer(deps, state, links);
  holdPointer();
  holdPointer();
  assert.deepEqual(messages, Array(2).fill("Frost: carry a Copper Pick or hold a Vajra Rod."));
  assert.deepEqual(sounds, ["denied"]);
  state.pointerPress.position.x = 1;
  holdPointer();
  state.pointerPress.position.x = 0;
  holdPointer();
  assert.equal(sounds.length, 3);
  reachable = false;
  holdPointer();
  reachable = true;
  holdPointer();
  inside = false;
  holdPointer();
  inside = true;
  holdPointer();
  assert.equal(sounds.length, 5);
  ore.name = "Deep Frost";
  holdPointer();
  holdPointer();
  assert.equal(sounds.length, 6);
  state.pointerPress = press();
  holdPointer();
  assert.deepEqual(sounds, Array(7).fill("denied"));
  assert.equal(messages.length, 9);
});
