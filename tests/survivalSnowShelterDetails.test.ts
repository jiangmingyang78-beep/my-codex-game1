import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";
import { snowShelterAt } from "@/systems/myth/ritualFacilities";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("shelter warmth shows the remaining game time until the real warmth cutoff", () => {
  const kind = "kamakura_dome";
  const shelter = { id: kind, embersUntilAgeSec: 120, offeredDay: 0 };
  const myth = { facilitiesByTile: { "6,17": shelter } };
  const survival = {
    age: 110.75,
    myth,
    stock: { bread: 0, roastSweetPotato: 0, driedHerb: 0 },
    facilityStates: {},
  };
  const run = {
    survival,
    dailyClock: { day: 4 },
    weatherMods: { blizzard: false },
    stockLabels: {
      bread: "Bread",
      roastSweetPotato: "Roasted Sweet Potato",
      driedHerb: "Warming Herb Pouch",
    },
    plans: { [kind]: { name: "Kamakura Snow Shelter" } },
  };
  const inspect = () =>
    Object.fromEntries(
      survivalBuildingDetails(run, survivalCellKey(6, 17), kind).rows,
    );

  assert.equal(inspect()["Warmth left"], "10 s");
  survival.age = 119.875;
  assert.equal(inspect()["Warmth left"], "1 s");
  assert.ok(snowShelterAt(myth, 6, 17, survival.age).heat > 0);

  survival.age = 120;
  const expired = inspect();
  assert.equal(expired.Embers, "Out · No warmth");
  assert.equal(expired["Warmth left"], undefined);
  assert.equal(expired["Shelter radius"], "1.5 tiles");
  assert.deepEqual(snowShelterAt(myth, 6, 17, survival.age), {
    heat: 0,
    sheltered: true,
  });
  assert.equal(shelter.embersUntilAgeSec, 120);
  assert.equal(
    expired["Daily offering"],
    "Bring 1 of: Bread / Roasted Sweet Potato / Warming Herb Pouch",
  );
  survival.stock.roastSweetPotato = 1;
  survival.stock.driedHerb = 1;
  assert.equal(
    inspect()["Daily offering"],
    "Offer 1 Roasted Sweet Potato for warmth and resolve",
  );
  survival.stock.bread = 2;
  assert.equal(
    inspect()["Daily offering"],
    "Offer 1 Bread for warmth and resolve",
  );
  shelter.offeredDay = 4;
  assert.equal(inspect()["Daily offering"], "Already offered today");
  run.dailyClock.day++;
  assert.equal(
    inspect()["Daily offering"],
    "Offer 1 Bread for warmth and resolve",
  );
  assert.deepEqual(survival.stock, {
    bread: 2,
    roastSweetPotato: 1,
    driedHerb: 1,
  });
  run.dailyClock.day = 4;
  assert.equal(inspect().Thaw, "Earliest Day 7 · Blizzards delay thaw");
  run.dailyClock.day = 7;
  run.weatherMods.blizzard = true;
  assert.equal(inspect().Thaw, "Thaws when the blizzard ends");
  run.weatherMods.blizzard = false;
  assert.equal(inspect().Thaw, "Melting in warm weather");
  run.dailyClock.day = 10;
  assert.equal(inspect().Thaw, "Earliest Day 12 · Blizzards delay thaw");
});

test("shelter thaw reuses the date calculation but reads live blizzard state", (t) => {
  const kind = "kamakura_dome";
  const run = {
    survival: { age: 100, myth: { facilitiesByTile: {} }, facilityStates: {} },
    dailyClock: { day: 4 },
    weatherMods: { blizzard: false },
    plans: { [kind]: { name: "Kamakura Snow Shelter" } },
  };
  const inspect = () =>
    Object.fromEntries(
      survivalBuildingDetails(run, survivalCellKey(6, 17), kind).rows,
    ).Thaw;
  const ceil = t.mock.method(Math, "ceil");
  for (let i = 0; i < 24; i++) {
    assert.equal(inspect(), "Earliest Day 7 · Blizzards delay thaw");
  }
  assert.equal(
    ceil.mock.callCount(),
    process.env.EMBERWOOD_THAW_BASELINE === "1" ? 96 : 4,
  );
  run.dailyClock.day = 7;
  run.weatherMods.blizzard = true;
  assert.equal(inspect(), "Thaws when the blizzard ends");
  run.weatherMods.blizzard = false;
  assert.equal(inspect(), "Melting in warm weather");
  run.dailyClock.day = 10;
  assert.equal(inspect(), "Earliest Day 12 · Blizzards delay thaw");
});
