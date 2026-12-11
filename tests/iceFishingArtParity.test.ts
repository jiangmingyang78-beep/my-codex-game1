import assert from "node:assert/strict";
import { test } from "node:test";
import { drawIceFishingHole } from "@/game/textures/iceFishingArt";

test("ice fishing paint order, colors and pixel positions stay fixed by phase", () => {
  let fills: ([string, number, number, number, number])[] = [];
  const ctx = {
    fillStyle: "",
    fillRect(x: number, y: number, w: number, h: number) {
      fills.push([this.fillStyle, x, y, w, h]);
    },
  };
  const common = [
    ["#c6e2eb", 66, 260, 12, 8],
    ["#7bacc3", 65, 262, 14, 5],
    ["#13344c", 67, 261, 10, 6],
    ["#205b73", 68, 263, 8, 3],
    ["#85c5d7", 68, 266, 3, 1],
  ];
  const frames = [
    ["idle", 0, false, [["#5e9cb5", 73, 263, 3, 1]]],
    ["waiting", Math.PI / 12, true, [
      ["#f9deb4", 71, 260, 2, 1],
      ["#ef927c", 71, 261, 2, 2],
      ["#91d2e1", 74, 264, 3, 1],
    ]],
    ["waiting", Math.PI / 12, false, [
      ["#f9deb4", 71, 261, 2, 1],
      ["#ef927c", 71, 262, 2, 2],
      ["#91d2e1", 74, 265, 3, 1],
    ]],
    ["bite", 0, false, [
      ["#f69882", 71, 264, 2, 1],
      ["#c1eef3", 66, 262, 3, 1],
      ["#c1eef3", 75, 265, 3, 1],
      ["#182636", 69, 247, 6, 11],
      ["#fff0b5", 71, 248, 2, 5],
      ["#fff0b5", 71, 255, 2, 2],
    ]],
  ] as const;
  for (const [phase, time, reduced, detail] of frames) {
    fills = [];
    drawIceFishingHole(ctx as unknown as CanvasRenderingContext2D, 72, 264, phase, time, reduced);
    assert.deepEqual(fills, [...common, ...detail]);
  }
});
