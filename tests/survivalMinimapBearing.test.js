import assert from "node:assert/strict";
import { test } from "node:test";
import { createMinimapLandmarks } from "@/survival/minimapLandmarks.js";

test("the minimap skips stable bearing math but still paints pins and handles retargeting", (t) => {
  const records = [];
  const mini = {
    canvas: { width: 96, height: 96 },
    fillRect(...args) {
      records.push(["fill", this.fillStyle, ...args]);
    },
    strokeRect(...args) {
      records.push(["stroke", this.strokeStyle, ...args]);
    },
  };
  const node = { textContent: "" };
  const mark = { kind: "mine", x: 5, y: 16 };
  const survival = {
    landmarkTarget: "camp",
    landmarks: [mark],
    encounterProgress: { discovered: [], spent: [] },
  };
  const { drawLandmarks } = createMinimapLandmarks(
    {
      $: () => node,
      mini,
      getState: () => ({ player: { x: 88, y: 264 }, survival }),
    },
    { kind: "camp", x: 6, y: 16 },
    () => {},
  );
  const hypot = t.mock.method(Math, "hypot");
  const angle = t.mock.method(Math, "atan2");
  for (let frame = 0; frame < 24; frame++) {
    drawLandmarks(0, 0, { x: 5, y: 16 });
  }
  assert.equal(hypot.mock.callCount(), 1);
  assert.equal(angle.mock.callCount(), 1);
  assert.equal(node.textContent, "East · 1 tile");
  assert.ok(records.length > 24);
  const perFrame = records.length / 24;
  for (let frame = 1; frame < 24; frame++) {
    assert.deepEqual(
      records.slice(frame * perFrame, (frame + 1) * perFrame),
      records.slice(0, perFrame),
    );
  }
  node.textContent = "stale";
  drawLandmarks(0, 0, { x: 5, y: 16 });
  assert.equal(node.textContent, "East · 1 tile");
  assert.equal(hypot.mock.callCount(), 1);

  drawLandmarks(0, 0, { x: 4, y: 16 });
  assert.equal(node.textContent, "East · 2 tiles");
  survival.landmarkTarget = "5,16";
  drawLandmarks(0, 0, { x: 5, y: 16 });
  assert.equal(node.textContent, "At Mine");
  mark.kind = "shelter";
  drawLandmarks(0, 0, { x: 5, y: 16 });
  assert.equal(node.textContent, "At Temporary camp");
  survival.landmarkTarget = "camp";
  drawLandmarks(0, 0, { x: 6, y: 16 });
  assert.equal(node.textContent, "At Campfire Camp");
  assert.equal(hypot.mock.callCount(), 5);
  assert.equal(angle.mock.callCount(), 5);
});
