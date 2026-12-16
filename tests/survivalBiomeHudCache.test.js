import assert from "node:assert/strict";
import test from "node:test";
import { createCombatInteract } from "@/survival/combatInteract.js";
import { SIZE } from "@/survival/config.js";

test("Biome label reuses only the occupied cell in the current world", () => {
  const state = {
    mode: "survival",
    player: { x: -2, y: 17 * SIZE + 4 },
    seededWorld: {},
    biomeGrid: [],
  };
  const lookups = [];
  const { zoneAt } = createCombatInteract({
    altars: [],
    actionTiles: [],
    landmarks: [],
    getState: () => state,
    biomeAt(x, y) {
      lookups.push([x, y]);
      return {
        name:
          state.biomeGrid[0] ??
          (x < 0 ? "Glasswind Ridge" : "Lamploom Hollows"),
      };
    },
  });
  for (let i = 0; i < 24; i++) {
    state.player.x = -1 - (i % 12);
    assert.equal(zoneAt(), "Glasswind Ridge");
  }
  assert.deepEqual(lookups, [[-1, 17]]);
  state.player.x = 1;
  assert.equal(zoneAt(), "Lamploom Hollows");
  state.seededWorld = {};
  state.biomeGrid = ["Willowbraid Delta"];
  assert.equal(zoneAt(), "Willowbraid Delta");
  assert.deepEqual(lookups, [
    [-1, 17],
    [0, 17],
    [0, 17],
  ]);
  state.mode = "adventure";
  assert.equal(zoneAt(), "Campfire Camp");
  assert.equal(lookups.length, 3);
});

test("Classic fallback follows fractional boundaries rather than a cached grid label", () => {
  const state = { mode: "survival", player: { x: 10 * SIZE, y: 8 * SIZE } };
  const { zoneAt } = createCombatInteract({
    altars: [],
    actionTiles: [],
    landmarks: [],
    getState: () => state,
    biomeAt: () => undefined,
  });
  assert.equal(zoneAt(), "Northern Woods");
  state.player.y += 0.25;
  assert.equal(zoneAt(), "Woodland Camp");
});
