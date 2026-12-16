import assert from "node:assert/strict";
import { test } from "node:test";
import { paintToastBackdrop } from "@/game/ui/toastBackdrop";

test("toast backdrop keeps its queued commands and repaints every visible change", () => {
  const paints: unknown[][] = [];
  const graphics = {
    commandBuffer: [],
    clear() {
      this.commandBuffer.length = 0;
      paints.push(["clear"]);
    },
    fillStyle(...args: number[]) {
      this.commandBuffer.push(1);
      paints.push(["fillStyle", ...args]);
    },
    fillRect(...args: number[]) {
      this.commandBuffer.push(1);
      paints.push(["fillRect", ...args]);
    },
    lineStyle(...args: number[]) {
      this.commandBuffer.push(1);
      paints.push(["lineStyle", ...args]);
    },
    strokeRect(...args: number[]) {
      this.commandBuffer.push(1);
      paints.push(["strokeRect", ...args]);
    },
  } as unknown as Parameters<typeof paintToastBackdrop>[0];
  const theme = {
    bgColor: 1,
    bgAlpha: 0.8,
    borderInner: 2,
    borderOuter: 3,
    accentWidth: 4,
  };
  const size = { width: 112, height: 40 };
  const paint = (accent = 4) =>
    paintToastBackdrop(graphics, 0, -20, size, theme, accent);
  paint();
  assert.deepEqual(paints, [
    ["clear"],
    ["fillStyle", 1, 0.8],
    ["fillRect", 0, -20, 112, 40],
    ["lineStyle", 2, 2, 1],
    ["strokeRect", 3, -17, 106, 34],
    ["lineStyle", 2, 3, 1],
    ["strokeRect", 1, -19, 110, 38],
    ["fillStyle", 4, 1],
    ["fillRect", 4, -16, 4, 32],
  ]);
  paints.length = 0;
  for (let i = 0; i < 24; i++) paint();
  assert.deepEqual(paints, []);
  size.width = 128;
  paint();
  assert.deepEqual(paints[2], ["fillRect", 0, -20, 128, 40]);
  paints.length = 0;
  paint(9);
  assert.deepEqual(paints[7], ["fillStyle", 9, 1]);
  paints.length = 0;
  theme.bgAlpha = 1;
  paint(9);
  assert.deepEqual(paints[1], ["fillStyle", 1, 1]);
  graphics.clear();
  paints.length = 0;
  paint(9);
  assert.equal(paints.length, 9);
});
