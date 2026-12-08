import assert from "node:assert/strict";
import test from "node:test";
import { survivalWellDetails } from "@/survival/survivalWellDetails.js";
import { campProjectEffects } from "@/systems/survival/campProjects";

test("basic well details keep manual refill separate from the automatic upgrade", () => {
  const well = { name: "Camp Well" };
  const basic = survivalWellDetails({ well, campProjectDone: () => false });
  const restored = survivalWellDetails({
    well,
    campProjectDone: (id: string) => id === "wellhead",
  });
  assert.equal(basic.title, well.name);
  assert.deepEqual(basic.rows[0], restored.rows[0]);
  assert.match(basic.rows[0][1], /Watering Can/);
  assert.match(basic.rows[1][1], /Restore the Well/);
  assert.ok(
    restored.rows[1][1].includes(
      `Within ${campProjectEffects.wellAutoRefillTiles} tiles`,
    ),
  );
});
