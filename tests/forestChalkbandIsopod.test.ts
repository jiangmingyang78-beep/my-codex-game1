import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/forestChalkbandIsopod.json";
import { makeCavern } from "@/features/forestEdge/view/cavernArt";
import { freshForest } from "@/features/forestEdge/sim/state";

test("Chalkband Isopod shifts a few pixels on the mud floor only", () => {
  const palette = new Set<string>(Object.values(art.palette));
  assert.ok(art.poses.every((rows) => rows.every((row) => row.length === 13)));
  const chamber = freshForest().water.chamber;
  const frame = (layer: "low" | "high", tick: number) => {
    const pixels: [number, number][] = [];
    const draw = makeCavern((color, x, y) => {
      if (palette.has(color) && x >= 354 && x <= 370 && y >= 243 && y <= 248)
        pixels.push([x, y]);
    });
    draw({ layer, at: { x: 10, y: 14 } }, chamber, null, tick);
    return pixels;
  };
  const left = (pixels: [number, number][]) => Math.min(...pixels.map(([x]) => x));
  assert.ok(frame("low", 0).length > 25);
  assert.equal(left(frame("low", 0)), 355);
  assert.equal(left(frame("low", 2.25)), 358);
  assert.deepEqual(frame("low", 5), frame("low", 0));
  assert.deepEqual(frame("high", 2.25), []);
});
