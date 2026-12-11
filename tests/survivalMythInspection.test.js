import assert from "node:assert/strict";
import { test } from "node:test";
import { altarAuraAt, offerTorii } from "@/systems/myth/mythAutomation";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";

const id = "804";

function runFor(kind, site, day = 1) {
  return {
    survival: {
      facilityStates: { [id]: { hp: 100, progress: 0, job: "working", stock: {} } },
      myth: { facilitiesByTile: { "4,16": site } },
    },
    plans: { [kind]: { name: kind } },
    recipes: { sacred_ash: { count: 1 } },
    stockLabels: { ofuda: "Ofuda Talisman", sacred_ash: "Sacred Ash" },
    dailyClock: { day },
  };
}

test("Torii inspection reports last active day, not the first unprotected day", () => {
  const ward = { id: "torii_ward", wardExpiresDay: 0 };
  const run = runFor("torii_ward", ward);
  const stock = { ofuda: 1 };
  const status = () =>
    Object.fromEntries(survivalBuildingDetails(run, id, ward.id).rows)
      .Protection;
  assert.equal(status(), "Inactive · Offer Ofuda Talisman ×1");
  assert.equal(offerTorii(run.survival.myth, stock, 4, 16, 1), true);
  assert.equal(stock.ofuda, 0);
  assert.equal(status(), "Active through Day 11 · 3-tile radius");
  run.dailyClock.day = 11;
  assert.match(status(), /^Active through Day 11/);
  run.dailyClock.day = 12;
  assert.equal(status(), "Inactive · Offer Ofuda Talisman ×1");
});

test("Agni inspection shares the aura's actual working state", () => {
  const kind = "agni_altar";
  const run = runFor(kind, { id: kind });
  const read = () =>
    Object.fromEntries(survivalBuildingDetails(run, id, kind).rows)[
      "Heat and resolve"
    ];
  const { myth, facilityStates } = run.survival;
  assert.equal(read(), "Active within 6 tiles");
  assert.equal(altarAuraAt(myth, facilityStates, 10, 16), true);
  assert.equal(altarAuraAt(myth, facilityStates, 11, 16), false);
  facilityStates[id].job = "ready";
  assert.equal(read(), "Inactive · Only while processing");
  assert.equal(altarAuraAt(myth, facilityStates, 4, 16), false);
  facilityStates[id].job = "working";
  facilityStates[id].hp = 0;
  assert.equal(read(), "Inactive · Only while processing");
  assert.equal(altarAuraAt(myth, facilityStates, 4, 16), false);
});
