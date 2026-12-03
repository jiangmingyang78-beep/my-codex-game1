import assert from "node:assert/strict";
import test from "node:test";
import { createWeatherRenderer } from "@/game/atmosphere/weatherRenderer";
import { SurvivalEntityViews } from "@/game/world/SurvivalEntityViews";
import { createSurvivalLighting } from "@/survival/lighting.js";
import { createPlantRegistry, spawnPlant } from "@/systems/survival/plantSystem";

test("Shelter view and gradient reuse keep current opacity, camera, and canvas", () => {
  const weather = createWeatherRenderer();
  const views = new SurvivalEntityViews({}, () => false);
  const createContext = () => ({
    gradients: [],
    draws: [],
    save() {},
    restore() {},
    createRadialGradient(...geometry) {
      const gradient = { geometry, addColorStop() {} };
      this.gradients.push(gradient);
      return gradient;
    },
    fillRect() {
      this.draws.push([this.fillStyle, this.globalAlpha]);
    },
  });
  const ctx = createContext();
  const camera = { x: 0, y: 0 };
  const circle = { x: 60, y: 40, radius: 30 };
  const mods = { particleKind: "none", tintAlpha: 0, fogAlpha: 0 };
  const draw = (context = ctx, width = 384) => {
    const shelter = views.screenShelter(camera);
    weather.updateAndDraw(context, width, 224, 0, mods, false, undefined, shelter);
    return shelter;
  };
  views.syncShelter(circle, circle, true, 1, 0.1);
  const firstView = draw();
  views.syncShelter(circle, circle, true, 2, 0.3);
  assert.equal(draw(), firstView);
  assert.equal(ctx.gradients.length, 1);
  assert.equal(ctx.draws[0][0], ctx.draws[1][0]);
  assert.ok(ctx.draws[1][1] > ctx.draws[0][1]);
  camera.x = 4;
  draw();
  assert.deepEqual(ctx.gradients[1].geometry, [56, 40, 30 * 0.24, 56, 40, 30]);
  circle.radius = 32;
  draw();
  assert.equal(ctx.gradients[2].geometry[5], 32);
  draw(ctx, 320);
  weather.resetFog();
  draw(ctx, 320);
  assert.equal(ctx.gradients.length, 5);
  const other = createContext();
  draw(other, 320);
  assert.equal(other.gradients.length, 1);
  views.reset();
  assert.equal(draw(other, 320), undefined);
  assert.equal(other.draws.length, 1);
});

test("Element light entries refresh on revision or world change while plants can mature in place", (t) => {
  const ctx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => ctx }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const plantRegistry = createPlantRegistry();
  const plant = spawnPlant(plantRegistry, "glow_cap", 1, 1, { stage: 0 });
  const fire = { id: "element:0,0", x: 8, y: 8, radius: 32 };
  const state = {
    survival: { age: 0, stock: {}, myth: {} },
    player: { x: 8, y: 8 },
    plantRegistry,
    weatherMods: { lightRadiusMult: 1, fogAlpha: 0 },
    dailyClock: { day: 1, duskStart: 100, nightStart: 120 },
    elementGrid: { lightRevision: 1, lights: [fire], size: 1 },
    obstacleVersion: 0,
  };
  let lamps;
  const heat = [];
  const { syncSurvivalLight } = createSurvivalLighting({
    canvas: { width: 384, height: 224 },
    ctx,
    DAY_SECONDS: 192,
    getState: () => state,
    lightAt: () => ({ ambient: [200] }),
    survivalHeatSources: () => heat,
    survivalGrid: {
      invalidate() {},
      sync(_sky, sources) { lamps = sources; },
      syncElements() {},
    },
  });
  syncSurvivalLight();
  const first = lamps[0];
  assert.deepEqual(first, { ...fire, color: [238, 161, 85] });
  plant.stage = 2;
  state.survival.age++;
  syncSurvivalLight();
  assert.equal(lamps[0].plantId, "glow_cap");
  assert.equal(lamps[1], first);
  state.elementGrid.lightRevision++;
  state.elementGrid.lights = [];
  syncSurvivalLight();
  assert.deepEqual(lamps.map(({ id }) => id), ["plant:24,24"]);
  state.elementGrid = { lightRevision: 2, lights: [{ ...fire, radius: 48 }], size: 1 };
  syncSurvivalLight();
  assert.equal(lamps[1].radius, 48);
});
