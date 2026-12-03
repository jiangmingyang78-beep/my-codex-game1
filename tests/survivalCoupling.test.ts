import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceCycleWeather } from "@/core/advanceCycleWeather";
import {
  advancePressure, climateForDay, nextRaidDay, pressureForDay, thunderStrikes,
} from "@/core/cyclePressureSystem";
import { EVT } from "@/core/events";
import { dataFiles } from "@/core/gameData";
import { validateGameData } from "@/core/dataValidator";
import { createSimulation } from "@/core/simulation";
import { sanitizeRunState } from "@/core/snapshot";
import {
  advanceSurvivalCondition, combatFocus, readSurvivalCondition, restoreFoodSanity,
  thermalItems, wetWorkMultiplier,
} from "@/core/survivalCouplingSystem";
import { heatAt, isPitchDark } from "@/core/survivalExposure";
import type { GameEvent } from "@/core/types";
import { createWeatherState } from "@/systems/survival/weatherSystem";
import { TILE } from "@/systems/world/worldTypes";

const open = { x: 0, y: 0 };
const exposed = { air: -4, groundMoisture: 0.7, rain: 1, heat: 0, dark: false, elite: false };

test("the fixed-step simulation takes on rain, loses heat and recovers next to the campfire", () => {
  const sim = createSimulation({ seed: 42 });
  const sys = sim.state.systems;
  const camp = sys.world.campfire;
  const bog = sys.world.tiles.indexOf(TILE.bog);
  assert.ok(bog >= 0);
  const tile = sys.world.tileSize;
  const wet = {
    x: (bog % sys.world.widthTiles + 0.5) * tile,
    y: (Math.floor(bog / sys.world.widthTiles) + 0.5) * tile,
  };
  assert.ok(Math.hypot(wet.x - camp.x, wet.y - camp.y) > tile * 12);
  sim.state.apply((state) => {
    Object.assign(state.hero, { ...wet, invulnerableSec: 90 });
    state.elapsedSec = 4 * (sys.data.balance.clock.daySec + sys.data.balance.clock.nightSec);
    state.day = 5;
    state.weather = { ...state.weather, weatherId: "heavy_rain", previousWeatherId: "heavy_rain", remainingSec: 60 };
    state.enemiesById = {};
    return [];
  });
  const start = sim.state.view.survivalCondition!.temperature;
  sim.stepTicks(18 * 60);
  const soaked = { ...sim.state.view.survivalCondition! };
  assert.ok(soaked.wetness >= 80);
  assert.ok(soaked.temperature < start - 24);
  assert.ok(wetWorkMultiplier(soaked) > 1.3);

  sim.state.apply((state) => {
    Object.assign(state.hero, camp);
    state.inventory[thermalItems.warm] = 1;
    return [];
  });
  sim.stepTicks(16 * 60);
  const dry = sim.state.view.survivalCondition!;
  assert.ok(dry.wetness < 4);
  assert.ok(dry.temperature >= soaked.temperature + 30);
  assert.ok(dry.warmCharge > 0);
  assert.deepEqual(sanitizeRunState(JSON.parse(JSON.stringify(sim.state.view)), sys).survivalCondition, dry);
});

test("clamped wetness, warm stone and frost crystal release in the matching climate", () => {
  const condition = readSurvivalCondition();
  const events: GameEvent[] = [];
  const inv = { [thermalItems.warm]: 1, [thermalItems.cold]: 1 };
  const sources = [{ x: 0, y: 0, radius: 20 }];
  assert.equal(heatAt({ x: 10, y: 0 }, sources), 0.5);
  assert.equal(heatAt({ x: 20, y: 0 }, sources), 0);
  advanceSurvivalCondition(condition, exposed, inv, 80, open, events);
  assert.equal(condition.wetness, 100);
  assert.equal(condition.coldCharge, 100);
  advanceSurvivalCondition(condition, { ...exposed, heat: 1, shelter: true }, inv, 30, open, events);
  assert.equal(condition.wetness, 0);
  assert.equal(condition.warmCharge, 100);
  const outsideWith = { ...condition, temperature: 45 };
  const outsideWithout = { ...outsideWith };
  advanceSurvivalCondition(outsideWith, { ...exposed, rain: 0 }, inv, 5, open, events);
  advanceSurvivalCondition(outsideWithout, { ...exposed, rain: 0 }, {}, 5, open, events);
  assert.ok(outsideWith.temperature > outsideWithout.temperature);
  assert.ok(outsideWith.warmCharge < 100);
  const hot = { ...condition, temperature: 88 };
  advanceSurvivalCondition(hot, { ...exposed, air: 34 }, inv, 5, open, events);
  assert.ok(hot.temperature < 88 && hot.coldCharge < 100);
  const loaded = readSurvivalCondition({ wetness: 200, sanity: -20, temperature: NaN, warmCharge: 500, tier: 100 });
  assert.deepEqual(loaded, { wetness: 100, sanity: 0, temperature: 66, warmCharge: 100, coldCharge: 0, tier: 3 });
});

test("darkness, elite pressure and food cross recoverable sanity thresholds once", () => {
  assert.equal(isPitchDark(true, 2, 0), true);
  assert.equal(isPitchDark(true, 2, 1), false);
  const condition = readSurvivalCondition();
  const events: GameEvent[] = [];
  const strain = { ...exposed, dark: true, elite: true, hunger: 0 };
  for (let i = 0; i < 60; i++) advanceSurvivalCondition(condition, strain, {}, 1, open, events);
  assert.deepEqual(events.map((event) => event.payload.tier), [1, 2, 3]);
  assert.ok(events.every((event) => event.type === EVT.survivalStress && event.payload.cue));
  assert.ok(combatFocus(condition, () => 0.1) < 1);
  assert.ok(combatFocus(condition, () => 0.9) > 1);
  assert.ok(restoreFoodSanity(condition, "warm_stew", open, events) > 0);
  advanceSurvivalCondition(condition, { ...exposed, heat: 1, shelter: true }, {}, 90, open, events);
  assert.equal(condition.tier, 0);
  assert.equal(condition.sanity, 100);
});

test("forecast crosses authored days once and repeats deterministic lightning only in its strike window", () => {
  assert.equal(nextRaidDay(1), 3);
  assert.equal(nextRaidDay(4), 6);
  assert.equal(nextRaidDay(1, 0), 0);
  const forecast = pressureForDay(2);
  assert.deepEqual(forecast.map(({ day, name }) => [day, name]), [[3, "Camp raid"], [4, "Cold wave"]]);
  const events: GameEvent[] = [];
  advancePressure(1, 2, events);
  advancePressure(2, 2, events);
  assert.deepEqual(events.map((event) => event.type), [EVT.pressureWarning]);
  assert.match(String(events[0].payload.message), /In 2 days.*Cold wave/);
  assert.ok(climateForDay(5).season.growth < climateForDay(8).season.growth);
  assert.ok(climateForDay(10).season.rain > climateForDay(8).season.rain);
  const weather = createWeatherState(12);
  advanceCycleWeather(weather, 1, 3 * 100 + 40, 100);
  assert.equal(weather.weatherId, "blizzard");
  advanceCycleWeather(weather, 1, 7 * 100 + 40, 100);
  assert.equal(weather.weatherId, "dry_thunder");
  const strikes = (day: number, from: number, to: number) => {
    const hits: number[][] = [];
    thunderStrikes(42, day, from, to, { x: 20, y: 20 }, (x, y) => {
      assert.ok((x - 20) ** 2 + (y - 20) ** 2 <= 9 ** 2);
      hits.push([x, y]);
      return true;
    });
    return hits;
  };
  assert.deepEqual(strikes(7, 0, 1), []);
  assert.equal(strikes(8, 0, 1).length, 3);
  assert.deepEqual(strikes(8, 0, 1), [...strikes(8, 0, 0.4), ...strikes(8, 0.4, 1)]);
});

test("balance validation refuses an unrecoverable schedule", () => {
  const data = structuredClone(dataFiles);
  data.survival_balance.cycle.raid.intervalDays = 1;
  assert.throws(() => validateGameData(data), /each track needs time for a full warning/);
});
