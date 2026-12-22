import assert from "node:assert/strict";
import test from "node:test";
import { GroundResponseLayer } from "@/game/atmosphere/GroundResponseLayer";
import { tileHash } from "@/game/textures/winterTrailArt";
import { TILE } from "@/systems/world/worldTypes";
import { field } from "./fixtures/torchField";

function setup() {
  const { state, sys, setTile, size } = field();
  const world = sys.world;
  const index = world.tiles.findIndex(
    (_, i) =>
      i % world.widthTiles > 3 &&
      tileHash(i % world.widthTiles, Math.floor(i / world.widthTiles), 7) <
        0.025,
  );
  assert.ok(index > 0);
  const tx = index % world.widthTiles;
  const ty = Math.floor(index / world.widthTiles);
  const x = tx * size + 7;
  const y = ty * size + 13;
  setTile(tx, ty, TILE.snow);
  const view = { x: x - 40, y: y - 40, width: 80, height: 80 };
  const points: number[][] = [];
  const paint = {
    clears: 0,
    clear() {
      this.clears++;
      points.length = 0;
    },
    fillStyle() {},
    fillRect(a: number, b: number) {
      points.push([a, b]);
    },
    destroy() {},
  };
  const layer = new GroundResponseLayer(() => paint, false);
  state.hero.x = x - 10;
  state.hero.y = y;
  const dry = () => false;
  function draw(
    sec: number,
    reduced = false,
    water: (a: number, b: number) => boolean = dry,
  ) {
    state.elapsedSec = sec;
    layer.sync(state, world, view, water, reduced);
    return points.map((p) => p.slice());
  }
  return { draw, state, setTile, x, y, tx, ty, paint };
}

const sumX = (p: number[][]) => p.reduce((s, [x]) => s + x, 0);

test("20 Hz samples interpolate between ticks, hold on pause, and settle after contact", () => {
  const { draw, state, x, paint } = setup();
  const rest = draw(0);
  assert.equal(rest.length, 15);
  const half = draw(0.025);
  assert.ok(sumX(half) > sumX(rest));
  const clears = paint.clears;
  state.hero.x = x + 10;
  assert.deepEqual(draw(0.025), half);
  assert.equal(paint.clears, clears);
  assert.ok(sumX(draw(0.05)) > sumX(rest));
  for (let i = 2; i <= 7; i++) draw(i / 20);
  assert.ok(sumX(draw(0.36)) < sumX(rest));
  state.hero.x = x + 80;
  for (let i = 8; i <= 16; i++) draw(i / 20);
  assert.deepEqual(draw(0.81), rest);
});

test("flushed meltwater clips blade pixels and submerging the root hides the whole tuft", () => {
  const { draw, x, y } = setup();
  const rest = draw(0, true);
  const [px, py] = rest[0];
  const clipped = draw(0.05, true, (a, b) => a === px && b === py);
  assert.equal(clipped.length, 14);
  assert.ok(clipped.every(([a, b]) => a !== px || b !== py));
  assert.deepEqual(
    draw(0.1, true, (a, b) => a === x && b === y),
    [],
  );
  assert.deepEqual(draw(0.15, true), rest);
});

test("ice and wet feet suppress pressure while the adjacent dry tuft stays visible", () => {
  const { draw, x, y, tx, ty, setTile, state } = setup();
  const rest = draw(0);
  assert.notDeepEqual(draw(0.05), rest);
  setTile(tx - 1, ty, TILE.ice);
  assert.deepEqual(draw(0.1), rest);
  setTile(tx - 1, ty, TILE.path);
  assert.deepEqual(
    draw(0.15, false, (a, b) => a === x - 10 && b === y),
    rest,
  );
  const original = state.elements.surfaceAt.bind(state.elements);
  state.elements.surfaceAt = (a, b, ice) =>
    a === tx && b === ty ? "ice" : original(a, b, ice);
  assert.deepEqual(draw(0.2), []);
});

test("rewind, new run and reduced motion discard old bend even on a frozen clock", () => {
  const { draw, state, paint } = setup();
  const rest = draw(0);
  assert.notDeepEqual(draw(0.05), rest);
  assert.deepEqual(draw(0), rest);
  assert.notDeepEqual(draw(0.05), rest);
  state.runId = "other";
  assert.deepEqual(draw(0.05), rest);
  assert.notDeepEqual(draw(0.1), rest);
  assert.deepEqual(draw(0.1, true), rest);
  const clears = paint.clears;
  for (let i = 3; i <= 12; i++) assert.deepEqual(draw(i / 20, true), rest);
  assert.equal(paint.clears, clears);
  draw(0.6, false);
  assert.notDeepEqual(draw(0.65, false), rest);
});

test("10 fps still advances contact when each render spans two simulation ticks", () => {
  const { draw, state, x } = setup();
  const rest = draw(0);
  const first = draw(0.1);
  assert.ok(sumX(first) > sumX(rest));
  assert.ok(sumX(draw(0.2)) >= sumX(first));
  state.hero.x = x + 100;
  for (let i = 3; i <= 8; i++) draw(i / 10);
  assert.deepEqual(draw(0.9), rest);
});
