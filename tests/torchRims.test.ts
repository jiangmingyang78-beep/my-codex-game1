import assert from "node:assert/strict";
import test from "node:test";
import { TorchRims } from "@/game/atmosphere/TorchRims";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { LightGrid } from "@/systems/world/lightGrid";
import { heldTorchRadius, syncRunLight } from "@/systems/world/runLight";
import { TILE } from "@/systems/world/worldTypes";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";
import { field } from "./fixtures/torchField";

function capture() {
  const rects: number[][] = [];
  const paint = {
    clears: 0,
    destroyed: false,
    color: 0,
    clear() {
      this.clears++;
      rects.length = 0;
    },
    fillStyle(color: number, alpha: number) {
      assert.ok(alpha > 0 && alpha <= 1);
      this.color = color;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push([x, y, w, h]);
    },
    destroy() {
      this.destroyed = true;
    },
  };
  return { paint, rects, rims: new TorchRims(paint) };
}

const flame = 16751421;

test("only the torch-facing wall receives a rim, never a camp-lit tile in its shadow", () => {
  const { sys, tx, ty, size, setTile } = field();
  const { world } = sys;
  const { rects, rims } = capture();
  setTile(tx + 1, ty, TILE.wall);
  setTile(tx + 2, ty, TILE.snow);
  setTile(tx + 3, ty, TILE.wall);
  const grid = new LightGrid(
    size,
    (x, y) => world.tiles[y * world.widthTiles + x] === TILE.wall,
  );
  const radius = size * 4;
  const torch = {
    id: "held-torch",
    x: (tx + 0.5) * size,
    y: (ty + 0.5) * size,
    radius,
  };
  const camp = { ...torch, id: "camp", x: torch.x + 2 * size };
  grid.sync(15, [camp]);
  rims.sync(world, grid, tx, ty, radius, flame);
  assert.deepEqual(rects, []);
  grid.sync(15, [torch, camp]);
  assert.ok(grid.blockAt(tx + 2, ty) > 2);
  rims.sync(world, grid, tx, ty, radius, flame);
  assert.deepEqual(rects, [[(tx + 1) * size, ty * size, 1, size]]);
  grid.sync(15, [camp]);
  rims.sync(world, grid, tx, ty, radius, flame);
  assert.deepEqual(rects, []);
});

test("fuel bounds override a lingering visual grid and zero fuel clears once", () => {
  const { state, sys, tx, ty, size, setTile } = field();
  const { rects, paint, rims } = capture();
  setTile(tx + 2, ty, TILE.wall);
  const grid = syncRunLight(state, sys, 4 * size);
  const sync = (radius: number) =>
    rims.sync(sys.world, grid, tx, ty, radius, flame);
  sync(3 * size);
  assert.equal(rects.length, 1);
  sync(size);
  assert.equal(rects.length, 0);
  sync(3 * size);
  state.hero.light = 0;
  sync(heldTorchRadius(state, sys));
  assert.deepEqual(rects, []);
  sync(0);
  assert.equal(paint.clears, 4);
  sync(3 * size);
  assert.equal(rects.length, 1);
  rims.destroy();
  assert.equal(paint.destroyed, true);
});

test("unchanged lighting skips visibility work, geometry changes invalidate even with the same radius", () => {
  const { sys, tx, ty, size, setTile } = field();
  const { paint, rects, rims } = capture();
  setTile(tx + 2, ty, TILE.wall);
  let closed = false;
  let reads = 0;
  class CountingGrid extends LightGrid {
    override sourceVisible(id: string, x: number, y: number) {
      reads++;
      return super.sourceVisible(id, x, y);
    }
  }
  const grid = new CountingGrid(
    size,
    (x, y) => closed && x === tx + 1 && y === ty,
  );
  const radius = 3 * size;
  const torch = {
    id: "held-torch",
    x: (tx + 0.5) * size,
    y: (ty + 0.5) * size,
    radius,
  };
  const sync = () => rims.sync(sys.world, grid, tx, ty, radius, flame);
  grid.sync(0, [torch]);
  sync();
  assert.equal(rects.length, 1);
  const initial = reads;
  assert.ok(initial > 0);
  grid.sync(15, [torch]);
  sync();
  assert.equal(reads, initial);
  assert.equal(paint.clears, 1);
  closed = true;
  grid.invalidate(1);
  sync();
  assert.ok(reads > initial);
  assert.deepEqual(rects, []);
  closed = false;
  grid.invalidate(2);
  sync();
  assert.equal(rects.length, 1);
});

test("equal revision numbers do not alias another grid, world or palette", () => {
  const { sys, tx, ty, size, setTile } = field();
  const { rims, paint, rects } = capture();
  const { world } = sys;
  setTile(tx - 1, ty, TILE.wall);
  const a = new LightGrid(size);
  const b = new LightGrid(size);
  const torch = {
    id: "held-torch",
    x: (tx + 0.5) * size,
    y: (ty + 0.5) * size,
    radius: 40,
  };
  a.sync(0, [torch]);
  b.sync(0, [torch]);
  assert.equal(a.revision, b.revision);
  rims.sync(world, a, tx, ty, 40, flame);
  assert.deepEqual(rects, [[tx * size - 1, ty * size, 1, size]]);
  rims.sync(world, b, tx, ty, 40, flame);
  assert.equal(paint.clears, 2);
  rims.sync(world, b, tx, ty, 40, 1);
  assert.equal(paint.color, 1);
  const paths = new Uint8Array(world.tiles.length).fill(TILE.path);
  rims.sync({ ...world, tiles: paths }, b, tx, ty, 40, 1);
  assert.deepEqual(rects, []);
});

test("Eternal cross lane lights only snow borders inside the held radius", () => {
  const sys = getTestEternalSystems();
  const state = createTestRun({ systems: sys });
  createEternalRuntime(state);
  const { world } = sys;
  const { rects, rims } = capture();
  const size = world.tileSize;
  const tx = 16;
  const ty = 19;
  Object.assign(state.hero, world.heroStart, {
    light: sys.data.balance.stats.light.max,
  });
  const radius = Math.floor(heldTorchRadius(state, sys));
  const grid = syncRunLight(state, sys);
  rims.sync(world, grid, tx, ty, radius, flame);
  assert.ok(
    rects.some(
      ([x, y, w]) => x === tx * size - 1 && y === ty * size && w === 1,
    ),
  );
  assert.ok(
    rects.some(
      ([x, y, w]) => x === (tx + 1) * size && y === ty * size && w === 1,
    ),
  );
  for (const [x, y, w, h] of rects) {
    const index =
      Math.floor(y / size) * world.widthTiles + Math.floor(x / size);
    assert.equal(world.tiles[index], TILE.snow);
    for (const px of [x + 0.5, x + w - 0.5]) {
      for (const py of [y + 0.5, y + h - 0.5]) {
        assert.ok(Math.hypot(px - state.hero.x, py - state.hero.y) <= radius);
      }
    }
  }
});
