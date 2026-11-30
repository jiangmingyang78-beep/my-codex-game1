import assert from "node:assert/strict";
import test from "node:test";
import { getSharedSurvivalEnemies } from "@/shared/monsterCatalog.js";
import { point } from "@/survival/config.js";
import { createEncounters } from "@/survival/encounters.js";
import { createIceFishingActivity } from "@/survival/iceFishingActivity.js";
import { createNightVisitors } from "@/survival/nightVisitors.js";
import { MAX_RAID_ICE, createRaidDefense } from "@/survival/raidDefense.js";
import { winterDay } from "@/systems/survival/rhythm.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("createRaidDefense enforces beacon protection radius and layRaidIce guards", () => {
  const player = point(10, 16);
  let peacefulNight = true;
  const raidIce = [];
  const defense = createRaidDefense({
    camp: { x: 6, y: 16 },
    tuning: { minSpawnRadius: 8, maxSpawnRadius: 14 },
    getState: () => ({
      survival: {
        seed: 42,
        peacefulNight,
        raidIce,
        raid: {},
        builds: { [survivalCellKey(6, 16)]: "miniBeacon" },
      },
      dailyClock: { day: 1, minute: 720 },
      dayTime: 12,
      elementTerrain: { fireproof: () => false },
      elementGrid: { at: () => null },
      navigation: { freeze() {} },
      player,
    }),
    validCell: () => true,
    clearAt: () => true,
    worldCell: (p) => ({ x: Math.floor(p.x / 16), y: Math.floor(p.y / 16) }),
    presentElements() {},
  });
  assert.equal(defense.inBeaconProtection(), true);
  player.x = 1600;
  assert.equal(defense.inBeaconProtection(), false);
  assert.equal(defense.layRaidIce({ x: 8, y: 16 }), false);
  peacefulNight = false;
  while (raidIce.length < MAX_RAID_ICE) raidIce.push({ x: raidIce.length, y: 1 });
  assert.equal(defense.layRaidIce({ x: 8, y: 16 }), false);
});

test("createEncounters examines empty world cleanly and restores live encounter enemy snapshots", () => {
  const enemies = [];
  let serial = 0;
  const enemyId = getSharedSurvivalEnemies(1)[0].id;
  const encounters = createEncounters({
    getState: () => ({
      survival: { seed: 42, encounterProgress: { discovered: [], resolved: [] } },
      player: point(5, 5),
      seededWorld: { encounters: [] },
      plantRegistry: new Map(),
      enemies,
    }),
    nextNightSerial: () => ++serial,
    incrementObstacleVersion() {},
    clearAt: () => true,
    worldCell: (p) => ({ x: Math.floor(p.x / 16), y: Math.floor(p.y / 16) }),
    sameTile: (a, b) => a.x === b.x && a.y === b.y,
    say() {},
    showEncounterToast() {},
    paintLandmarkControls() {},
    dropGroundItems() {},
    maxHealth: () => 6,
    renderHud() {},
    finish() {},
    canReachCell: () => true,
    writeSave() {},
  });
  encounters.resetEncounterTracking();
  assert.equal(encounters.examineSite({ x: 1, y: 1 }), false);
  encounters.spawnEncounterEnemies(
    {
      id: "site1",
      entities: [
        { kind: "enemy", ref: enemyId, x: 10, y: 10 },
        { kind: "enemy", ref: enemyId, x: 12, y: 12 },
      ],
    },
    { "site1:0": { hp: 1, x: 170, y: 170 }, "site1:1": { hp: 0, x: 190, y: 190 } },
  );
  assert.equal(enemies.length, 1);
  assert.equal(enemies[0].hp, 1);
  assert.equal(enemies[0].x, 170);
  assert.equal(enemies[0].encounterEnemyKey, "site1:0");
});

test("createNightVisitors gates guests on peaceful night phase and picks offerings", () => {
  const survival = {
    peacefulNight: true,
    peacefulVisit: { day: 2, visitors: [{ id: "v1", kind: "fox", ...point(6, 16) }] },
    stock: { berry: 2, wood: 3 },
  };
  const dailyClock = winterDay(2, 60, 40, 0);
  let dayTime = 90;
  let held = "wood";
  const visitors = createNightVisitors({
    $: () => ({ hidden: false, textContent: "" }),
    stockLabels: { berry: "Berry", wood: "Wood" },
    getState: () => ({
      survival,
      dailyClock,
      dayTime,
      player: point(6, 16),
    }),
    validCell: () => true,
    clearAt: () => true,
    worldCell: () => ({ x: 6, y: 16 }),
    sparks() {},
    writeSave() {},
    setMessage() {},
    actionAt() {},
    updatePickupBar() {},
    survivalHud() {},
    heldQuickItem: () => (held ? { key: held } : null),
    clearCombatPath: () => true,
  });
  assert.equal(visitors.nightGuests().length, 1);
  assert.equal(visitors.guestOffering(), "wood");
  held = null;
  assert.equal(visitors.guestOffering(), "berry");
  survival.stock.berry = 0;
  assert.equal(visitors.guestOffering(), "wood");
  dayTime = 10;
  assert.equal(visitors.nightGuests().length, 0);
});

test("createIceFishingActivity resolves spots and reach checks", () => {
  const player = point(8, 8);
  const world = Array.from({ length: 32 }, () => Array(50).fill(0));
  const activity = createIceFishingActivity({
    $: () => ({ hidden: false, dataset: {}, textContent: "" }),
    camp: { x: 6, y: 16 },
    world,
    removedResources: new Set(),
    getSurvivalRoads: () => new Set(),
    getSurvivalCamp: () => ({ x: 6, y: 16 }),
    stockLabels: {},
    iceFishingLoot: { catches: [], exchanges: {} },
    lore: { bottleNotes: [] },
    getState: () => ({
      survival: {
        seed: 7,
        plots: {},
        builds: {},
        groundItems: {},
        iceFishingLayout: { spots: [{ x: 8, y: 8, dx: 0, dy: 1 }] },
      },
      plantRegistry: new Map(),
      player,
    }),
    worldCell: () => ({ x: 6, y: 16 }),
    sameTile: (a, b) => a.x === b.x && a.y === b.y,
    featureAt: () => null,
    buildingBlocks: () => false,
    writeSave() {},
    setMessage() {},
    actionAt() {},
    updatePickupBar() {},
    survivalHud() {},
    campfireToast: { show() {} },
    survivalViews: { queueHarvest() {} },
    survivalJuice: { emitFishingBite() {}, emitFishingCatch() {} },
    canReachCell: () => true,
    costLabel: () => "",
    sound() {},
    paintPack() {},
    clearCombatPath: () => true,
  });
  activity.initIceFishing();
  assert.ok(activity.iceFishingSpotAt({ x: 8, y: 8 }));
  assert.equal(activity.fishingSpotInReach({ x: 8, y: 8 }), true);
  player.x = 400;
  assert.equal(activity.fishingSpotInReach({ x: 8, y: 8 }), false);
});
