import assert from "node:assert/strict";
import test from "node:test";
import { playtestSaveGeneration } from "@/core/playtestSaveScope";
import configData from "@/data/survivalConfig.json";
import {
  LEGACY_STAGE_SECONDS,
  STAGE_SECONDS,
  dayStages,
  easeInOut,
  easeOut,
  hash,
  point,
  rgb,
} from "@/survival/config.js";
import { createLightingPostFx, radialInView } from "@/survival/lightingPostFx.js";
import { createSaveCodec } from "@/survival/saveCodec.js";

test("survivalConfig.json and config math helpers preserve contract", () => {
  assert.equal(configData.dayStages.length, 8);
  assert.equal(dayStages, configData.dayStages);
  const h1 = hash(12, 34, 5);
  assert.equal(h1, hash(12, 34, 5));
  assert.ok(h1 >= 0 && h1 < 1);
  assert.equal(rgb([10.4, 20.6, 30]), "rgba(10,21,30,1)");
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.equal(easeInOut(0.5), 0.5);
  assert.deepEqual(point(2, 3), { x: 40, y: 56 });
});

test("lightingPostFx handles viewport bounds, halo cache eviction, and postProcess", () => {
  assert.equal(radialInView(0, 0, 10), true);
  assert.equal(radialInView(-20, 0, 10), false);
  assert.equal(radialInView(400, 0, 10), false);
  assert.equal(radialInView(0, 240, 10), false);

  const prevDoc = globalThis.document;
  let drawCalls = 0;
  const makeCtx = () => ({
    createRadialGradient: () => ({ addColorStop() {} }),
    fillStyle: "",
    fillRect() {},
    drawImage() {
      drawCalls++;
    },
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    filter: "none",
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    imageSmoothingEnabled: true,
  });
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: makeCtx }),
  };
  try {
    const mainCtx = makeCtx();
    const postFx = createLightingPostFx({
      canvas: { width: 384, height: 224 },
      ctx: mainCtx,
      getLighting: () => ({ ambient: [120, 130, 160], sky: [100, 150, 200], sx: 4, sy: 6, shade: 0.3 }),
    });
    const h1 = postFx.haloSprite([12, 18, 24]);
    assert.equal(postFx.haloSprite([13, 18, 24]), h1);
    for (let i = 1; i <= 95; i++) postFx.haloSprite([i * 6, 0, 0]);
    assert.notEqual(postFx.haloSprite([12, 18, 24]), h1);
    postFx.castShadow(20, 30, 10, 12);
    postFx.radial(mainCtx, 100, 100, 32, [255, 200, 120], 0.8);
    postFx.postProcess();
    assert.ok(drawCalls >= 3);
  } finally {
    globalThis.document = prevDoc;
  }
});

test("saveCodec normalizes quickbar, round-trips save IDs, and hydrates legacy v1 saves", () => {
  const catalog = [
    ["stock", "wood", "s:wood"],
    ["stock", "stone", "s:stone"],
    ["stock", "seed", "s:seed"],
    ["tool", "can", "t:can"],
    ["build", "fence", "b:fence"],
    ["creature", "hen", "c:hen"],
  ];
  const contentById = new Map(catalog.map(([group, key, id]) => [id, { group, key, id }]));
  const contentId = (group, key) => catalog.find((e) => e[0] === group && e[1] === key)[2];
  const codec = createSaveCodec({
    contentById,
    contentId,
    initialStock: { wood: 3, stone: 1, seed: 4 },
    stockLabels: { wood: "Wood", stone: "Stone", seed: "Seed" },
    defaultQuickbar: [null, "s:seed", "t:can", "s:wood", "s:stone", null, null, null],
    wateringCanId: "t:can",
    plotId: "s:plot",
    wheatCropId: "cr:wheat",
    henId: "c:hen",
    sheepId: "c:sheep",
    tuning: { resourceDensity: 1, startingSupplyMultiplier: 1 },
    SAVE_VERSION: 8,
  });

  assert.deepEqual(
    codec.normalizeQuickbar(["bad", "s:wood", "s:wood", "t:can", null, "s:stone"]),
    [null, "s:wood", null, "t:can", null, "s:stone", null, null],
  );
  const sample = {
    seed: "abc",
    encounterProgress: null,
    stock: { wood: 5, stone: 2 },
    builds: { "1,2": "fence" },
    groundItems: { "3,4": { items: { wood: 1 } } },
  };
  const decoded = codec.convertSurvivalSave(codec.convertSurvivalSave(sample, true), false);
  assert.deepEqual(decoded.stock, sample.stock);
  assert.deepEqual(decoded.builds, sample.builds);
  assert.deepEqual(decoded.groundItems, sample.groundItems);

  if (playtestSaveGeneration === null) {
    const legacy = {
      version: 1,
      hero: { x: 100, y: 100, hp: 6, dx: 0, dy: 0 },
      survival: {
        age: 10,
        stock: { wood: 2 },
        animals: [{ kind: "hen" }],
        plots: { "2,2": { planted: true } },
        landmarks: [],
        campProjects: {},
      },
    };
    const hydrated = codec.hydrateLoadedSave(legacy);
    assert.equal(hydrated.version, 8);
    assert.equal(hydrated.survival.age, 10 * (STAGE_SECONDS / LEGACY_STAGE_SECONDS));
    assert.equal(hydrated.survival.animals[0].kind, "c:hen");
    assert.equal(hydrated.survival.plots["2,2"].crop, "cr:wheat");
    assert.equal("planted" in hydrated.survival.plots["2,2"], false);
  }
});
