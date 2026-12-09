import assert from "node:assert/strict";
import { test } from "node:test";
import { BEACON_PROTECTION_TILES, SIZE, point } from "@/survival/config.js";
import { createRaidDefense } from "@/survival/raidDefense.js";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("Miniature Beacon details separate light from the real player-centered raid limit", () => {
  const cell = survivalCellKey(6, 16);
  const survival = {
    builds: { [cell]: "miniBeacon" },
    facilityStates: { [cell]: { hp: 80 } },
  };
  const run = { survival, plans: { miniBeacon: { name: "Miniature Beacon" } } };
  const info = survivalBuildingDetails(run, cell, "miniBeacon");
  assert.deepEqual(Object.fromEntries(info.rows), {
    Durability: "80 / 80",
    "Light radius": "8.8 tiles",
    "Raid protection":
      "18 tiles · Stay in range when the raid arrives to limit it to 1 raider.",
  });
  const player = point(6 + BEACON_PROTECTION_TILES, 16);
  const defense = createRaidDefense({
    camp: { x: 6, y: 16 },
    tuning: {},
    getState: () => ({ survival, player }),
    validCell: () => true,
    clearAt: () => true,
    worldCell: (p: { x: number; y: number }) => ({
      x: Math.floor(p.x / SIZE),
      y: Math.floor(p.y / SIZE),
    }),
    presentElements() {},
  });
  assert.equal(defense.inBeaconProtection(), true);
  player.x += 1;
  assert.equal(defense.inBeaconProtection(), false);
});
