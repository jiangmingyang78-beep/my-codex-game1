import assert from "node:assert/strict";
import { test } from "node:test";
import { freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";
import { makeCavern } from "@/features/forestEdge/view/cavernArt";
import { tileSize } from "@/features/forestEdge/view/pixelArt";

test("low and high water retain the same stone arch above dynamic cavern tiles", (t) => {
  const calls: (number | string)[][] = [];
  const paint = makeCavern((color, x, y, width, height = 1) => {
    if (color === "#46594d" || color === "#86917a")
      calls.push([color, x, y, width, height]);
  });
  const expected = [];
  for (let x = 9; x <= 25; x++) {
    const y =
      (9 - Math.round(Math.sin(((x - 9) / 16) * Math.PI) * 3)) * tileSize;
    expected.push(["#46594d", x * tileSize, y - 12, tileSize, 5]);
    expected.push(["#86917a", x * tileSize, y - 8, tileSize - 1, 3]);
  }
  const { chamber } = freshForest().water;
  const sin = Math.sin;
  let archCalls = 0;
  t.mock.method(Math, "sin", (radians: number) => {
    if (radians >= 0 && radians <= Math.PI) archCalls++;
    return sin(radians);
  });
  for (const layer of ["low", "high"] as const) {
    for (let i = 0; i < 12; i++) {
      calls.length = 0;
      paint(
        { layer, at: geography.chamber[layer].entry },
        chamber,
        null,
        10 + i / 12,
      );
      assert.deepEqual(calls, expected);
    }
  }
  assert.equal(
    archCalls,
    process.env.EMBERWOOD_ARCH_BASELINE === "1" ? 408 : 0,
  );
});
