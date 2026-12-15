import assert from "node:assert/strict";
import { test } from "node:test";
import { createRendererCursor } from "../src/frontend/src/survival/rendererCursor.js";

test("A blocked fence preview keeps its original X and caller opacity in one canvas state", () => {
  const stack = [];
  const commands = [];
  let saved = 0;
  let restored = 0;
  let allowed = false;
  const ctx = {
    globalAlpha: 0.42,
    strokeStyle: "#123456",
    save() {
      saved++;
      stack.push([this.globalAlpha, this.strokeStyle]);
    },
    restore() {
      restored++;
      [this.globalAlpha, this.strokeStyle] = stack.pop();
    },
    drawImage(_art, ...coordinates) {
      commands.push(["fence", this.globalAlpha, ...coordinates]);
    },
    beginPath() {
      commands.push(["begin"]);
    },
    moveTo(...coordinates) {
      commands.push(["move", ...coordinates]);
    },
    lineTo(...coordinates) {
      commands.push(["line", ...coordinates]);
    },
    stroke() {
      commands.push(["stroke", this.globalAlpha, this.strokeStyle]);
    },
  };
  const { drawFencePreview } = createRendererCursor(
    {
      ctx,
      getTerrainHelpers: () => ({ fenceTexture: () => ({}) }),
      getChosenPlan: () => "fence",
      heldMaterial: () => "wood",
      getCraftJob: () => null,
      fenceNeighbors: () => 0,
      checkBuildPlacement: () => ({ cost: allowed ? { wood: 2 } : null }),
    },
    {},
    {},
  );
  const frame = () => drawFencePreview({ x: 4, y: 16 }, 1, true, 100, 80);
  const blocked = [
    ["fence", 0.36, 100, 80],
    ["begin"],
    ["move", 105.5, 85.5],
    ["line", 110.5, 90.5],
    ["move", 110.5, 85.5],
    ["line", 105.5, 90.5],
    ["stroke", 0.42, "#ff9c91"],
  ];
  for (let i = 0; i < 24; i++) {
    frame();
    assert.deepEqual(commands.splice(0), blocked);
    assert.equal(ctx.globalAlpha, 0.42);
    assert.equal(ctx.strokeStyle, "#123456");
  }
  assert.deepEqual([saved, restored, stack.length], [24, 24, 0]);
  allowed = true;
  frame();
  assert.deepEqual(commands, [["fence", 0.65, 100, 80]]);
  assert.deepEqual([saved, restored, stack.length], [25, 25, 0]);
});
