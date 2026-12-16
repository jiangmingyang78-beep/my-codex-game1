import assert from "node:assert/strict";
import { test } from "node:test";
import { drawEncounterProp } from "@/game/textures/encounterProps";

function render(
  kind: string,
  spent: boolean,
  interactive = true,
  body = "#608f77",
) {
  const ops: (string | number)[][] = [];
  const ctx = {
    fillStyle: "",
    fillRect(...args: number[]) {
      ops.push([this.fillStyle, ...args]);
    },
  };
  drawEncounterProp(
    ctx as unknown as CanvasRenderingContext2D,
    -20.5,
    32.25,
    kind,
    body,
    interactive,
    spent,
  );
  return ops;
}

test("encounter silhouettes keep row order, signed offsets and excavated colors", () => {
  const fresh = render("buried_waymarker", false);
  const excavated = render("buried_waymarker", true);
  assert.deepEqual(fresh.slice(0, 3), [
    ["#f4e3bc", -22.5, 22.25, 2, 2],
    ["#f4e3bc", -20.5, 22.25, 2, 2],
    ["#f4e3bc", -18.5, 22.25, 2, 2],
  ]);
  assert.deepEqual(excavated[0], ["#96918d", -24.5, 26.25, 2, 2]);
  assert(fresh.some(([color]) => color === "#608f77"));
  assert(excavated.some(([color]) => color === "#686265"));
  assert.deepEqual(render("unknown", false), []);
  assert(
    render("buried_waymarker", false, false, "").every(
      ([color]) => color !== "",
    ),
  );
});

test("an unavailable ice chest image still paints the sled fallback", () => {
  assert.deepEqual(
    render("ice_chest", false, false),
    render("sled", false, false),
  );
  assert.deepEqual(render("ice_chest", true), render("sled", true));
});
