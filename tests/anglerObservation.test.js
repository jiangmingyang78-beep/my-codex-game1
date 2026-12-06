import assert from "node:assert/strict";
import test from "node:test";
import { commission } from "../src/frontend/src/systems/omens/observations.js";
import { fresh } from "./fixtures/omenSurvey.js";

test("the angler checks assignment, time, reach and fishing state before awarding Wheat", () => {
  const s = fresh();
  const board = { x: 5, y: 15 };
  const near = { x: 3, y: 18 };
  const far = { x: 1, y: 18 };
  const hole = { x: 4, y: 17 };
  const day = { night: false, hour: "noon" };
  const night = { night: true, hour: "night" };
  const wheat = s.stock.wheat;
  assert.match(
    commission(s, near, board, night),
    /request at the hearth board/,
  );
  commission(s, board, board, day);
  assert.match(commission(s, near, board, day, hole, "waiting"), /after dark/);
  assert.match(commission(s, near, board, night, hole, "idle"), /Cast a line/);
  assert.match(
    commission(s, far, board, night, hole, "waiting"),
    /Cast a line/,
  );
  assert.equal(s.omens.assignment.result, undefined);
  assert.match(
    commission(s, near, board, night, hole, "waiting"),
    /^Observation recorded/,
  );
  assert.equal(s.omens.assignment.result, "quiet water");
  assert.match(
    commission(s, near, board, night, hole, "bite"),
    /already recorded/,
  );
  assert.equal(s.omens.assignment.result, "quiet water");
  assert.equal(s.stock.wheat, wheat);
  assert.match(commission(s, board, board, night), /survey received/);
  assert.match(commission(s, board, board, night), /Last time: quiet water/);
  assert.equal(s.stock.wheat, wheat + 1);
});
