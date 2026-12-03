import assert from "node:assert/strict";
import test from "node:test";
import particleData from "@/data/survivalParticles.json";
import terrainData from "@/data/survivalTerrain.json";
import { PT, createSurvivalParticles, lightOf } from "@/survival/particles.js";
import { createTerrainField } from "@/survival/terrainField.js";
import { SURVIVAL_BIOMES } from "@/systems/survival/survivalBiomes";

test("Batch 3 JSON data invariants hold", () => {
  assert.deepEqual(PT, {
    chip: 0,
    streak: 1,
    smoke: 3,
    leaf: 4,
    puff: 5,
    ember: 6,
    ripple: 7,
    debris: 8,
    flake: 9,
    fly: 10,
    spore: 11,
    star: 12,
    petal: 13,
  });
  for (const preset of Object.values(particleData.sparks)) {
    for (const layer of preset.layers) {
      assert.ok(Object.hasOwn(PT, layer.type), `unknown spark type ${layer.type}`);
    }
  }
  for (const preset of Object.values(particleData.ambient)) {
    assert.ok(Object.hasOwn(PT, preset.type), `unknown ambient type ${preset.type}`);
  }
  assert.equal(terrainData.waterThresholds.length, 4);
  for (let i = 1; i < terrainData.waterThresholds.length; i++) {
    assert.ok(terrainData.waterThresholds[i] > terrainData.waterThresholds[i - 1]);
  }
  assert.equal(terrainData.bayer.length, 4);
  assert.equal(terrainData.treePalettes.length, SURVIVAL_BIOMES.length);
});

test("createSurvivalParticles sparks, ambient, physics, draw, and clear behave cleanly", () => {
  const prevDoc = globalThis.document;
  let rectCalls = 0;
  let drawImageCalls = 0;
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillStyle: "",
        fillRect() {},
      }),
    }),
  };
  try {
    let biomeIdx = 0;
    let ambientLum = 220;
    const api = createSurvivalParticles({
      ctx: {
        save() {},
        restore() {},
        drawImage() {
          drawImageCalls++;
        },
        fillStyle: "",
        globalAlpha: 1,
        imageSmoothingEnabled: true,
        globalCompositeOperation: "source-over",
      },
      rect: () => {
        rectCalls++;
      },
      mode: "survival",
      getState: () => ({ player: { x: 16, y: 16 }, enemies: [], wildlife: [] }),
      getCamera: () => ({ x: 0, y: 0 }),
      getLighting: () => ({ ambient: [ambientLum, ambientLum, ambientLum] }),
      getTick: () => 2.5,
      foliageAround() {},
      containsTile: () => true,
      biomeAt: () => SURVIVAL_BIOMES[biomeIdx] ?? SURVIVAL_BIOMES[0],
    });
    assert.match(lightOf("#367373"), /^#[0-9a-f]{6}$/);
    for (const [kind, color, count] of [
      ["metal", "#e8c47a", 5],
      ["wood", "#d4a776", 14],
      ["stone", "#9daeb0", 5],
      ["water", "#4aa8c8", 4],
      ["dust", "#b59b7c", 4],
      ["ember", "#ff8844", 5],
      ["magic", "#7fe8cf", 5],
      ["unknown", "#aabbcc", 3],
    ]) {
      api.sparks(24, 24, color, count, kind, 1, -0.5);
    }
    api.leafBurst(12, 12, 3);
    api.smokePuff(18, 18);
    for (const bi of [0, 3, 4, 5, 6, 7, 8]) {
      biomeIdx = bi;
      ambientLum = bi === 0 ? 100 : 220;
      api.ambientTick(0.4);
    }
    api.pushParticles(20, 20, 1.5, 48);
    for (let i = 0; i < 10; i++) api.stepParticles(0.05);
    api.drawParticles(false);
    api.drawParticleGlows();
    assert.ok(rectCalls > 0);
    assert.ok(drawImageCalls > 0);
    api.clearParticles();
    const afterClear = rectCalls;
    api.drawParticles(false);
    assert.equal(rectCalls, afterClear);
  } finally {
    globalThis.document = prevDoc;
  }
});

test("createTerrainField handles foliage spring damping and edge autotiling cache", () => {
  const field = createTerrainField({
    texCache: new Map(),
    cached: (map, key, make) => map.get(key) ?? map.set(key, make()).get(key),
    makeCanvas: (w, h) => ({ width: w, height: h, getContext: () => ({ fillRect() {} }) }),
    px() {},
    containsTile: () => true,
    terrainTile: (x, y) => (y === 4 && x === 5 ? 5 : y === 6 && x === 6 ? 5 : 4),
    biomeAt: (x, y) => ({ land: x === 4 && y === 5 ? "#123456" : "#4f8d56" }),
    iceFishingSpotAt: ({ x, y }) => x === 5 && y === 6,
  });
  field.foliageKick(2, 3, 12);
  assert.equal(field.getFoliage(2, 3)?.v, 12);
  for (let i = 0; i < 80; i++) field.stepFoliage(0.04);
  assert.equal(field.getFoliage(2, 3), undefined);
  field.foliageAround(40, 56, 80, 0.05);
  field.shockFoliage(40, 56, 1.2, 24);
  assert.ok(field.getFoliage(2, 3) !== undefined);
  field.clearFoliage();
  assert.equal(field.getFoliage(2, 3), undefined);

  const landEdge = field.edgeInfo(5, 5, "#4f8d56", 0);
  assert.equal(landEdge.open, 15);
  assert.equal(landEdge.water, 1);
  assert.equal(landEdge.dith[3], "#123456");
  assert.equal(landEdge.diagonal, 2);
  assert.equal(field.edgeInfo(5, 5, "#4f8d56", 0), landEdge);
  field.invalidateEdge(5, 5);
  assert.notEqual(field.edgeInfo(5, 5, "#4f8d56", 0), landEdge);

  field.invalidateEdge(5, 5);
  const waterEdge = field.edgeInfo(5, 5, "#4f8d56", 5);
  assert.equal(waterEdge.ice, 4);
});
