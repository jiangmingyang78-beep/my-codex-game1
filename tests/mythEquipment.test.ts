import assert from "node:assert/strict";
import test from "node:test";
import { advanceCycleWeather } from "@/core/advanceCycleWeather";
import { advanceSurvivalCondition, readSurvivalCondition } from "@/core/survivalCouplingSystem";
import { readMythState } from "@/systems/myth/mythState";
import {
  beginTenguGust, burnDiya, chargeVajra, diyaLit, gearEffect, ghostLanternLit,
  hangTeruTeru, isMythTool, rainWeightForDay, toggleDiya, toggleFoxLantern, spendVajraCharge,
} from "@/systems/myth/mythEquipment";
import { createWeatherState } from "@/systems/survival/weatherSystem";

const carrier = (stock: Record<string, number>) =>
  ({ stock, age: 9, hunger: 60, myth: readMythState() });

test("myth passives retain their authored roles and distinct survival multipliers", () => {
  assert.equal(gearEffect("peachwood_charm")?.shadowDamageMultiplier, 1.35);
  assert.equal(gearEffect("peachwood_charm")?.spawnMultiplier, 0.5);
  assert.equal(gearEffect("yubu_sandals")?.dryingMultiplier, 1.3);
  assert.equal(gearEffect("rudraksha_mala")?.drainMultiplier, 0.6);
  assert.equal(isMythTool("firewash_cloak"), false);
  assert.equal(isMythTool("tengu_uchiwa"), true);
  const a = readSurvivalCondition();
  const b = readSurvivalCondition();
  const exposure = { groundMoisture: 0, rain: 1, heat: 0, air: 5, dark: true, elite: false };
  advanceSurvivalCondition(a, exposure, {}, 1, { x: 0, y: 0 }, []);
  advanceSurvivalCondition(b, {
    ...exposure, wetGainMultiplier: gearEffect("firewash_cloak")?.wetnessMultiplier,
    dryingMultiplier: gearEffect("yubu_sandals")?.dryingMultiplier,
    sanityStrainMultiplier: gearEffect("rudraksha_mala")?.drainMultiplier,
  }, {}, 1, { x: 0, y: 0 }, []);
  assert.ok(b.wetness < a.wetness);
  assert.ok(b.sanity > a.sanity);
});

test("storm charges apply outdoors and Indra fills the Vajra once per day", () => {
  const world = carrier({ vajra_rod: 1 });
  chargeVajra(world, 7, 1, false, true);
  assert.equal(spendVajraCharge(world), false);
  chargeVajra(world, 7, 1, true, false);
  assert.equal(world.myth.equipment?.vajra_rod?.charges, 1);
  chargeVajra(world, 8, 1, true, true);
  assert.equal(world.myth.equipment?.vajra_rod?.charges, 3);
  assert.equal(spendVajraCharge(world), true);
  chargeVajra(world, 8, 1, true, true);
  assert.equal(world.myth.equipment?.vajra_rod?.charges, 2);
  assert.deepEqual(readMythState(JSON.parse(JSON.stringify(world.myth))), world.myth);
});

test("oil and foxfire toggle independently; fan costs fullness and is cooldown-gated", () => {
  const world = carrier({ agni_diya: 1, homa_ghee: 1, kitsunebi_lantern: 1, tengu_uchiwa: 1 });
  assert.equal(toggleDiya(world), true);
  assert.equal(world.stock.homa_ghee, 0);
  assert.equal(toggleFoxLantern(world), "ghost");
  assert.equal(ghostLanternLit(world), true);
  burnDiya(world, 87);
  assert.equal(diyaLit(world), true);
  burnDiya(world, 3);
  assert.equal(diyaLit(world), false);
  assert.equal(toggleDiya(world), null);
  assert.equal(beginTenguGust(world), true);
  assert.equal(world.hunger, 56);
  assert.equal(beginTenguGust(world), false);
  assert.equal(world.myth.equipment?.tengu_uchiwa?.fogUntilAgeSec, 24);
  world.age += 6;
  assert.equal(beginTenguGust(world), true);
  assert.deepEqual(readMythState(JSON.parse(JSON.stringify(world.myth))), world.myth);
});

test("weather doll changes next-day rain weighting while forced weather still wins", () => {
  const myth = readMythState();
  assert.equal(hangTeruTeru(myth, 2), 1);
  assert.equal(rainWeightForDay(myth, 2), 1);
  assert.equal(rainWeightForDay(myth, 3), 0.45);
  assert.equal(hangTeruTeru(myth, 3), -1);
  const multiplier = rainWeightForDay(myth, 4);
  assert.equal(multiplier, 2.2);
  const weather = createWeatherState(52);
  advanceCycleWeather(weather, 1, 180, 60, multiplier);
  assert.equal(weather.weatherId, "blizzard");
  assert.equal(hangTeruTeru(myth, 4), 0);
  assert.equal(rainWeightForDay(myth, 5), 1);
});
