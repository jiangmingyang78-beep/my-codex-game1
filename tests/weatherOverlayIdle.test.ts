import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeatherRenderer } from "@/game/atmosphere/weatherRenderer";
import {
  deserializeWeather,
  getWeatherModifiers,
} from "@/systems/survival/weatherSystem";

const weather = (weatherId: string) =>
  getWeatherModifiers(deserializeWeather({ weatherId, remainingSec: 120 }, 52));

function drawing() {
  const calls: unknown[][] = [];
  const ctx = {
    save: () => calls.push(["save"]),
    restore: () => calls.push(["restore"]),
    fillRect: (...args: number[]) => calls.push(["rect", ...args]),
    createRadialGradient: (...args: number[]) => {
      calls.push(["gradient", ...args]);
      return { addColorStop: (...args: unknown[]) => calls.push(["stop", ...args]) };
    },
  } as unknown as CanvasRenderingContext2D;
  return { calls, ctx };
}

test("clear weather without visible shelter does no Canvas state work", () => {
  const { calls, ctx } = drawing();
  const renderer = createWeatherRenderer();
  const clear = weather("clear");
  for (let frame = 0; frame < 24; frame++)
    renderer.updateAndDraw(ctx, 100, 80, 1 / 60, clear, false, undefined, {
      x: 130,
      y: 40,
      radius: 20,
      strength: 1,
    });
  assert.deepEqual(calls, []);
  renderer.updateAndDraw(ctx, 100, 80, 0, clear, false, undefined, {
    x: 120,
    y: 40,
    radius: 20,
    strength: 1,
  });
  assert.deepEqual(calls, [
    ["save"],
    ["gradient", 120, 40, 4.8, 120, 40, 20],
    ["stop", 0, "rgba(255, 161, 90, 1)"],
    ["stop", 1, "rgba(255, 161, 90, 0)"],
    ["rect", 100, 20, 40, 40],
    ["restore"],
  ]);
});

test("clear frames establish the zero baseline for blizzard fog without suppressing the storm", () => {
  const { calls, ctx } = drawing();
  const renderer = createWeatherRenderer();
  const clear = weather("clear");
  const storm = { ...weather("blizzard"), tintAlpha: 0, particleKind: "none" };
  renderer.updateAndDraw(ctx, 100, 80, 1 / 60, clear, false);
  renderer.updateAndDraw(ctx, 100, 80, 0, storm, false);
  assert.deepEqual(calls, []);
  renderer.updateAndDraw(ctx, 100, 80, 1, storm, false);
  assert.equal(ctx.globalAlpha, 0.13);
  assert.deepEqual(calls[0], ["save"]);
  assert.deepEqual(calls.slice(-2), [["rect", 0, 0, 100, 80], ["restore"]]);
  calls.length = 0;
  renderer.updateAndDraw(ctx, 100, 80, 0, clear, false);
  assert.deepEqual(calls, []);
});
