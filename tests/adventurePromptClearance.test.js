import assert from "node:assert/strict";
import test from "node:test";
import { placePrompt } from "../src/frontend/src/game/ui/promptClearance.ts";

const view = { width: 180, height: 44, areaWidth: 360, areaHeight: 320 };
const hotbar = { left: 56, right: 304, top: 254, bottom: 316 };
const pause = { left: 256, right: 352, top: 8, bottom: 52 };

test("Adventure prompt keeps a clear projection and clears upper actions", () => {
  const layout = { ...view, controls: [pause, hotbar] };
  assert.deepEqual(placePrompt(180, 156, layout), { x: 180, y: 156 });
  assert.deepEqual(placePrompt(360, 0, layout), { x: 262, y: 100 });
  assert.deepEqual(placePrompt(180, 400, layout), { x: 180, y: 250 });
});

test("Adventure prompt clears both movement sides and stacked controls", () => {
  for (const mirrored of [false, true]) {
    const left = mirrored ? 216 : 8;
    const action = mirrored ? 8 : 212;
    const controls = [
      { left, right: left + 136, top: 160, bottom: 250 },
      { left: action, right: action + 140, top: 206, bottom: 250 },
      hotbar, pause,
    ];
    const layout = { ...view, controls };
    assert.deepEqual(placePrompt(180, 300, layout), { x: mirrored ? 122 : 238, y: 202 });
    assert.deepEqual(placePrompt(180, 300, { ...layout, height: 64 }), { x: mirrored ? 122 : 238, y: 202 });
  }
});

test("Adventure prompt slides sideways and minimizes unavoidable overlap", () => {
  const controls = [{ left: 0, right: 108, top: 0, bottom: 320 }];
  assert.deepEqual(placePrompt(100, 150, { ...view, controls }), { x: 202, y: 150 });
  assert.deepEqual(placePrompt(100, 150, { ...view, width: 300, controls }), { x: 202, y: 150 });
});
