import assert from "node:assert/strict";
import test from "node:test";
import { GroundResponseLayer } from "@/game/atmosphere/GroundResponseLayer";
import { RENDER_DEPTH } from "@/game/renderDepth";
import { tileHash } from "@/game/textures/winterTrailArt";
import { TILE } from "@/systems/world/worldTypes";
import {
  createTestRun,
  getTestEternalSystems,
  getTestSystems,
} from "./fixtures/testFactories";

class Paint {
  roots: number[] = [];
  clears = 0;
  destroyed = 0;
  pixels = 0;
  constructor(readonly depth: number) {}
  fillStyle() {}
  clear() {
    this.roots = [];
    this.pixels = 0;
    this.clears++;
  }
  fillRect(x: number, y: number) {
    if (this.pixels++ % 15 === 0)
      this.roots.push(Math.floor(y / 16) * 100 + Math.floor(x / 16));
  }
  destroy() {
    this.destroyed++;
  }
}

test("117 visible grass cells split in row order below water, tracks, actors and prompts", () => {
  const state = createTestRun();
  const tiles = new Uint8Array(10000).fill(TILE.path);
  const expected: number[] = [];
  for (let i = 0; i < tiles.length && expected.length < 117; i++) {
    if (tileHash(i % 100, Math.floor(i / 100), 7) >= 0.025) continue;
    tiles[i] = TILE.snow;
    expected.push(i);
  }
  assert.equal(expected.length, 117);
  const world = {
    ...getTestSystems().world,
    widthTiles: 100,
    heightTiles: 100,
    tiles,
  };
  const paints: Paint[] = [];
  const layer = new GroundResponseLayer((d) => {
    const g = new Paint(d);
    paints.push(g);
    return g;
  }, false);
  const view = { x: 0, y: 0, width: 1600, height: 1600 };
  const sync = () => layer.sync(state, world, view, () => false, true);
  sync();
  assert.deepEqual(
    paints.map((p) => p.roots.length),
    [24, 24, 24, 24, 21],
  );
  assert.deepEqual(
    paints.flatMap((p) => p.roots),
    expected,
  );
  for (const g of paints) {
    assert.ok(g.depth > RENDER_DEPTH.ground);
    for (const depth of [
      RENDER_DEPTH.terrain.water,
      RENDER_DEPTH.terrain.ice,
      RENDER_DEPTH.footprints,
      RENDER_DEPTH.entityMin,
      RENDER_DEPTH.interact,
    ])
      assert.ok(g.depth < depth);
  }
  view.x = 1;
  sync();
  assert.ok(paints.every((p) => p.clears === 1));
  view.x = 860;
  sync();
  assert.deepEqual(
    paints.filter((p) => !p.destroyed).flatMap((p) => p.roots),
    expected.filter((i) => i % 100 >= 48),
  );
  view.x = 0;
  sync();
  assert.deepEqual(
    paints.filter((p) => !p.destroyed).flatMap((p) => p.roots),
    expected,
  );
  layer.destroy();
  layer.destroy();
  sync();
  assert.ok(paints.every((p) => p.destroyed === 1));
});

test("Eternal matches baked snow roots, skips roads and ice, and releases all batches on world change", () => {
  const sys = getTestEternalSystems();
  const { world } = sys;
  const state = createTestRun({ systems: sys });
  const paints: Paint[] = [];
  const layer = new GroundResponseLayer((d) => {
    const g = new Paint(d);
    paints.push(g);
    return g;
  }, true);
  const view = { x: 0, y: 0, width: 512, height: 512 };
  layer.sync(state, world, view, () => false, true);
  const count = world.tiles.filter(
    (type, i) =>
      type === TILE.snow && tileHash(i % 32, Math.floor(i / 32), 7) < 0.06,
  ).length;
  assert.ok(count > 0);
  assert.equal(
    paints.reduce((n, p) => n + p.roots.length, 0),
    count,
  );
  const ice = {
    ...world,
    tiles: new Uint8Array(world.tiles.length).fill(TILE.ice),
  };
  layer.sync(state, ice, view, () => false, true);
  assert.ok(paints.every((p) => p.destroyed === 1));
});
