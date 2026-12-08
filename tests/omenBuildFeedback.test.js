import assert from "node:assert/strict";
import test from "node:test";
import {
  construct,
  journal,
} from "../src/frontend/src/systems/omens/almanac.js";
import { camp, fresh } from "./fixtures/omenSurvey.js";

test("An Omen stand distinguishes blocked ground from the hearth distance limit", () => {
  const run = fresh(52);
  const outer = { x: camp.x + 13, y: camp.y };
  const edge = { x: camp.x + 12, y: camp.y };
  journal(run);
  const before = structuredClone(run);

  assert.equal(
    construct(run, "LeyLine", camp, false, camp),
    "This tile is blocked. Move to clear ground.",
  );
  assert.equal(
    construct(run, "LeyLine", outer, true, camp),
    "Build within 12 tiles of the hearth.",
  );
  assert.deepEqual(run, before);

  assert.equal(
    construct(run, "LeyLine", edge, true, camp),
    "Dragon Seismoscope · tier 1",
  );
  assert.deepEqual(run.omens.facilities.LeyLine, { ...edge, level: 1 });
  assert.equal(run.stock.wood, before.stock.wood - 2);
  assert.equal(run.stock.stone, before.stock.stone - 1);
});
