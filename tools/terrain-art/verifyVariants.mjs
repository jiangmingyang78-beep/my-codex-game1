import assert from "node:assert/strict";

export async function attachPreviewScene(page) {
  await page.locator('[data-ocid="title.adventure_button"]').waitFor();
  await page.evaluate(async () => {
    const scenePath = performance.getEntriesByType("resource").findLast(
      (entry) => new URL(entry.name).pathname === "/src/game/scenes/GameScene.ts",
    )?.name ?? "/src/game/scenes/GameScene.ts";
    const { GameScene } = await import(scenePath);
    const create = GameScene.prototype.create;
    GameScene.prototype.create = function (...args) {
      const result = create.apply(this, args);
      window.terrainPreviewScene = this;
      this.screen = "paused";
      this.game.loop.sleep();
      return result;
    };
  });
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.getByRole("button", { name: "Continue Game", exact: true }).click();
  await page.waitForFunction(() => window.terrainPreviewScene?.view != null);
}

export async function verifySnowVariants(page, mode, stage) {
  const inspect = () => page.evaluate(async () => {
    const variantsPath = "/src/game/textures/snowVariants.ts";
    const normalPath = "/src/game/textures/terrainNormalMath.mjs";
    const worldArtPath = "/src/game/textures/worldTexture.ts";
    const { makeSnowVariants, snowVariantAt } = await import(variantsPath);
    const { bakeTerrainBaseNormals } = await import(normalPath);
    const { tileHash } = await import(worldArtPath);
    const scene = window.terrainPreviewScene;
    const { world } = scene.session.sys;
    const original = scene.textures.get("terrain-snow").getSourceImage();
    const base = original.getContext("2d").getImageData(0, 0, 16, 16).data;
    const texture = scene.textures.get("terrain-snow-variants");
    const source = texture.getSourceImage();
    const normal = texture.dataSource[0]?.source;
    const frames = makeSnowVariants(base);
    for (let frame = 0; frame < frames.length; frame++) {
      const actual = source.getContext("2d").getImageData(frame * 16, 0, 16, 16).data;
      if (actual.some((channel, i) => channel !== frames[frame][i])) throw new Error(`Diffuse mismatch in snow frame ${frame}`);
      if (normal) {
        const expected = bakeTerrainBaseNormals(frames[frame], 16, 16, "snow");
        const actual = normal.getContext("2d").getImageData(frame * 16, 0, 16, 16).data;
        if (actual.some((channel, i) => channel !== expected[i])) throw new Error(`Normal mismatch in snow frame ${frame}`);
      }
    }
    const view = scene.view.scenery.view;
    const snowLayer = view.terrain.map.layers.find(({ name }) => name === "snow");
    const ground = view.ground.texture.getSourceImage();
    const groundCtx = ground.getContext("2d");
    const placements = [];
    let checked = 0;
    for (let i = 0; i < world.tiles.length; i++) {
      if (![0, 2, 6].includes(world.tiles[i])) continue;
      const x = i % world.widthTiles, y = Math.floor(i / world.widthTiles);
      const expected = snowVariantAt(x, y, world.arena?.seed);
      if (snowLayer) {
        const actual = snowLayer.data[y][x].index - 48;
        if (actual !== expected) throw new Error(`Wrong snow frame at ${x},${y}: ${actual} != ${expected}`);
      } else if (world.tiles[i] === 0 && x > 0 && y > 0 && x < world.widthTiles - 1 && y < world.heightTiles - 1
        && tileHash(x, y, 7) >= 0.025
        && [-1, 1, -world.widthTiles, world.widthTiles].every((d) => ![3, 5].includes(world.tiles[i + d]))) {
        const actual = groundCtx.getImageData(x * 16, y * 16, 16, 16).data;
        if (actual.some((channel, p) => channel !== frames[expected][p])) throw new Error(`Canvas snow crop mismatch at ${x},${y}`);
        checked++;
      }
      placements.push(expected);
    }
    return { width: source.width, height: source.height, placements, canvasChecks: checked, lit: Boolean(normal) };
  });
  const first = await inspect();
  assert.equal(first.width, 64);
  assert.equal(first.height, 16);
  assert.equal(new Set(first.placements).size, stage === "single" ? 1 : 4);
  if (!first.lit) assert.ok(first.canvasChecks > 100);
  await page.reload();
  await attachPreviewScene(page);
  const reloaded = await inspect();
  assert.deepEqual(reloaded, first, "Save/reload must preserve every snow variant placement");
  return {
    frames: 4, dimensions: [first.width, first.height], canvasChecks: first.canvasChecks,
    placementSample: first.placements.slice(0, 128), reloadStable: true,
    distribution: [0, 1, 2, 3].map((frame) => first.placements.filter((value) => value === frame).length),
  };
}
