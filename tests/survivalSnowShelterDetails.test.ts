import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";
import { snowShelterAt } from "@/systems/myth/ritualFacilities";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("shelter warmth shows the remaining game time until the real warmth cutoff", () => {
  const kind = "kamakura_dome";
  const shelter = { id: kind, embersUntilAgeSec: 120 } as const;
  const myth = { facilitiesByTile: { "6,17": shelter } };
  const survival = { age: 110.75, myth, facilityStates: {} };
  const run = {
    survival,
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
});
