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

test("Only eligible moving rain emits impacts, with unchanged particle geometry", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const renderer = createWeatherRenderer();
  const strokes: number[][] = [];
  const impacts: number[][] = [];
  const ctx = {
    save() {},
    restore() {},
    fillRect(...rect: number[]) {
      strokes.push(rect);
    },
  } as unknown as CanvasRenderingContext2D;
  const rain = { particleKind: "rain", weatherId: "rain", particleCount: 7, tintAlpha: 0, fogAlpha: 0, windX: 0, fallSpeed: 0 } as Parameters<typeof renderer.updateAndDraw>[4];
  const impact = (x: number, y: number) => { impacts.push([x, y]); };

  renderer.updateAndDraw(ctx, 384, 8, 0, rain, false, impact);
  assert.deepEqual(impacts, []);
  assert.deepEqual(strokes, Array.from({ length: 7 }, () => [[192, 4, 1, 7], [191, 9, 1, 3]]).flat());

  strokes.length = 0;
  renderer.updateAndDraw(ctx, 384, 8, 1, rain, false, impact);
  assert.deepEqual(impacts, [[192, 6], [192, 6], [192, 6]]);
  assert.deepEqual(strokes, [-8, 4, 4, -8, 4, 4, -8].flatMap((y) => [[192, y, 1, 7], [191, y + 5, 1, 3]]));

  strokes.length = 0;
  renderer.updateAndDraw(ctx, 384, 8, 1, { ...rain, particleKind: "snow" }, false, impact);
  assert.equal(impacts.length, 3);
  assert.deepEqual(strokes, Array.from({ length: 7 }, () => [192, 4, 1, 1]));
});

test("Screen weather tint reuses stable RGB and honors channel and opacity changes", () => {
  const {ctx,calls}=drawing();
  const renderer=createWeatherRenderer();
  const rgb=[163,196,233];
  const mods={...weather("light_snow"), particleKind: "none" as const, fogAlpha: 0,
    tintColor: rgb,tintAlpha: 0.07};
  for(let n=0; n<24;n++){
    renderer.updateAndDraw(ctx, 100, 80, 0, mods, false);
    assert.equal(ctx.fillStyle,"rgb(163, 196, 233)");
    assert.equal(ctx.globalAlpha,0.07);
  }
  rgb[1]=193;
  renderer.updateAndDraw(ctx,100,80,0,{...mods,tintAlpha:0.12},false);
  assert.equal(ctx.fillStyle,"rgb(163, 193, 233)");
  assert.equal(ctx.globalAlpha,0.12);
  assert.deepEqual(calls,Array.from({length:25},()=>[
    ["save"],["rect",0,0,100,80],["restore"],
  ]).flat());
});
