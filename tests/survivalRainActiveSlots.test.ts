import assert from "node:assert/strict";
import { test } from "node:test";
import { createSurvivalRainArt } from "@/game/textures/survivalRainArt";

test("rain impacts preserve 32-slot paint order across overwrite, pause and expiry", () => {
  const impacts = createSurvivalRainArt();
  const clips: number[] = [];
  const ctx = {
    save() {},
    beginPath() {},
    rect(x: number) {
      clips.push(x);
    },
    clip() {},
    fillRect() {},
    restore() {},
  } as unknown as CanvasRenderingContext2D;
  const draw = (dt: number) => {
    clips.length = 0;
    impacts.updateAndDraw(ctx, dt);
    return [...clips];
  };
  assert.deepEqual(draw(0.02), []);
  const roles = ["water", "rock", "grass", "ice"] as const;
  for (let i = 0; i < 32; i++) impacts.land(i * 16, 0, roles[i % 4]);
  impacts.land(32 * 16, 0, "water");
  const ordered = [512, ...Array.from({ length: 31 }, (_, i) => (i + 1) * 16)];
  assert.deepEqual(draw(0), ordered);
  assert.deepEqual(
    draw(0.2),
    ordered.filter((_, i) => i % 4 !== 1),
  );
  assert.deepEqual(
    draw(0),
    ordered.filter((_, i) => i % 4 !== 1),
  );
  assert.deepEqual(draw(1), []);
  impacts.land(100, 3, "ice");
  assert.deepEqual(draw(0), [96]);
  impacts.clear();
  assert.deepEqual(draw(0), []);
  impacts.land(-10, 3, "grass");
  assert.deepEqual(draw(0), [-16]);
});
