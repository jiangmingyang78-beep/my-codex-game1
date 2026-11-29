import assert from "node:assert/strict";
import test from "node:test";
import { dataFiles } from "@/core/gameData";
import { validateGameData } from "@/core/dataValidator";
import { insideFireCircle } from "@/systems/campCircle";
import {
  readWinterNeeds,
  tickWinterNeeds,
  useHotProvision,
  winterMovementMultiplier,
} from "@/systems/survival";
import {
  readSurvivalComfort,
  SURVIVAL_PRESETS,
} from "@/systems/survivalTuning";
import {
  CAMPFIRE_EVENT_COOLDOWN_SEC,
  CAMPFIRE_EVENT_MIN_IDLE_SEC,
  readCampfireStoryState,
  tickCampfireEvent,
} from "@/systems/survival/campfireEvents";
import {
  offerNightVisitor,
  peacefulVisitors,
  raidSpawnPoints,
  readPeacefulVisit,
} from "@/systems/survival/raidSpawn";
import { seededValue } from "@/systems/survival/survivalNoise";
import { LightGrid } from "@/systems/world/lightGrid";

const outdoors = {
  cozyMode: true,
  foodRate: 0.3,
  coldRate: 1,
  atHearth: false,
};

test("legacy worlds use standard hunger, while either empty meter causes a nonlethal shiver in Cozy Hearth", () => {
  assert.deepEqual(readSurvivalComfort(), SURVIVAL_PRESETS.standard);
  assert.deepEqual(readSurvivalComfort(SURVIVAL_PRESETS.cozy), {
    cozyMode: true,
    peacefulNight: true,
  });
  const legacy = { hunger: 0.35, ...readWinterNeeds({}) };
  assert.equal(
    tickWinterNeeds(legacy, 1, { ...outdoors, cozyMode: false }),
    true,
  );
  assert.equal(legacy.temperature, 100);
  assert.equal(legacy.shivering, false);
  for (const start of [
    { hunger: 0.1, temperature: 80 },
    { hunger: 80, temperature: 0.1 },
  ]) {
    const vitals = { ...start, ...readWinterNeeds(start) };
    assert.equal(tickWinterNeeds(vitals, 1, outdoors), false);
    assert.equal(vitals.shivering, true);
    assert.equal(winterMovementMultiplier(vitals, true, false), 0.7);
    assert.equal(winterMovementMultiplier(vitals, true, true), 0.7);
    assert.equal(tickWinterNeeds(vitals, 45, outdoors), false);
  }
});

test("a lit hearth clears shivering in two seconds and hot food clears it immediately", () => {
  const vitals = {
    hunger: 0,
    ...readWinterNeeds({ temperature: 0, shivering: true }),
  };
  const shelter = { ...outdoors, atHearth: true, coldRate: 0 };
  tickWinterNeeds(vitals, 1.1, shelter);
  assert.equal(vitals.shivering, true);
  tickWinterNeeds(vitals, 0.9, shelter);
  assert.equal(vitals.shivering, false);
  assert.ok(vitals.temperature >= 35 && vitals.hunger >= 15);
  assert.ok(winterMovementMultiplier(vitals, true, true) > 1);
  Object.assign(vitals, { temperature: 0, hunger: 0, shivering: true });
  useHotProvision(vitals, true);
  assert.equal(vitals.shivering, false);
  assert.ok(vitals.temperature >= 35 && vitals.hunger >= 15);
});

test("peaceful nights suppress hostile spawn and place one or two distinct non-combat guests at the rim", () => {
  const site = { x: 100, y: 120, radius: 52 };
  const tile = 16;
  const sizes = new Set<number>();
  for (let seed = 0; seed < 40; seed++) {
    const guests = peacefulVisitors(seed, 3, site, tile, () => true);
    assert.deepEqual(
      peacefulVisitors(seed, 3, site, tile, () => true),
      guests,
    );
    assert.ok(guests.length >= 1 && guests.length <= 2);
    assert.equal(
      new Set(guests.map((guest) => guest.kind)).size,
      guests.length,
    );
    assert.ok(guests.every((guest) => !insideFireCircle(guest, site)));
    sizes.add(guests.length);
  }
  assert.deepEqual([...sizes].sort(), [1, 2]);
  assert.deepEqual(
    peacefulVisitors(42, 3, { ...site, radius: 0 }, tile, () => true),
    [],
  );
  assert.deepEqual(
    raidSpawnPoints({
      seed: 42,
      day: 3,
      age: 500,
      remaining: 4,
      peacefulNight: true,
      center: site,
      view: { x: 0, y: 0, width: 384, height: 224 },
      tile,
      guarded: false,
      routes: new Map(),
      grid: new LightGrid(tile),
      enemies: [],
      pool: [{ id: "snow_weasel" }],
      tuning: dataFiles.balance.survival,
    }),
    [],
  );
});

test("feeding consumes one berry or twig and pays one seeded rare gift across save/reload", () => {
  for (const offering of ["berry", "wood"] as const) {
    const visitors = peacefulVisitors(
      22,
      3,
      { x: 80, y: 80, radius: 42 },
      16,
      () => true,
    );
    const visit = readPeacefulVisit({ day: 3, visitors });
    const guest = visitors[0];
    const stock: Record<string, number> = { berry: 2, wood: 2 };
    assert.equal(
      offerNightVisitor(
        visit,
        guest.id,
        22,
        { x: guest.x + 40, y: guest.y },
        20,
        stock,
        offering,
      ),
      undefined,
    );
    assert.equal(stock[offering], 2);
    const gift = offerNightVisitor(
      visit,
      guest.id,
      22,
      guest,
      20,
      stock,
      offering,
    );
    assert.ok(
      gift && ["ember_dust", "frostOre", "quartz", "antler"].includes(gift),
    );
    assert.equal(stock[offering], 1);
    assert.equal(stock[gift], 1);
    const reloaded = readPeacefulVisit(JSON.parse(JSON.stringify(visit)));
    assert.equal(
      offerNightVisitor(reloaded, guest.id, 22, guest, 20, stock, offering),
      undefined,
    );
    assert.equal(stock[offering], 1);
    assert.equal(stock[gift], 1);
  }
});

test("campfire stories need over five continuous safe seconds and preserve the cooldown on load", () => {
  const seed = Array.from({ length: 50 }, (_, i) => i).find(
    (n) => seededValue(n, 0, 5, 81) < 0.45,
  )!;
  const state = readCampfireStoryState();
  const ctx = {
    seed,
    age: 5,
    fire: { x: 10, y: 20, radius: 16 },
    player: { x: 10, y: 20 },
    safe: true,
    still: true,
    night: false,
  };
  assert.equal(
    tickCampfireEvent(state, CAMPFIRE_EVENT_MIN_IDLE_SEC, ctx),
    undefined,
  );
  assert.equal(state.rolls, 0);
  assert.equal(
    tickCampfireEvent(state, 0.05, { ...ctx, safe: false }),
    undefined,
  );
  assert.equal(state.idleSec, 0);
  assert.equal(
    tickCampfireEvent(state, 8, { ...ctx, fire: { ...ctx.fire, radius: 0 } }),
    undefined,
  );
  const first = tickCampfireEvent(state, 5.05, { ...ctx, age: 13 });
  assert.ok(first?.id);
  assert.ok(state.readyAt >= 13 + CAMPFIRE_EVENT_COOLDOWN_SEC);
  const reloaded = readCampfireStoryState(JSON.parse(JSON.stringify(state)));
  assert.equal(reloaded.idleSec, 0);
  assert.equal(
    tickCampfireEvent(reloaded, 6, { ...ctx, age: state.readyAt - 0.05 }),
    undefined,
  );
  assert.equal(reloaded.rolls, 1);
  let next;
  for (let i = 0; i < 32 && !next; i++)
    next = tickCampfireEvent(reloaded, 0.05, { ...ctx, age: reloaded.readyAt });
  assert.ok(next);
  assert.notEqual(next.id, first.id);
});

test("the three hot recipes and nine event nodes pass data validation with duplicate detection", () => {
  const files = structuredClone(dataFiles);
  validateGameData(files);
  for (const id of ["pineTea", "roastSweetPotato", "hotBerrySoup"] as const)
    assert.ok(
      files.survivalRecipes[id].camp &&
        files.survivalRecipes[id].provision.warmth > 0,
    );
  assert.equal(files.campfireEvents.nodes.length, 9);
  files.campfireEvents.nodes[1].id = files.campfireEvents.nodes[0].id;
  assert.throws(
    () => validateGameData(files),
    /campfireEvents\.json\.nodes.*duplicate/,
  );
});
