import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

// Load the real renderers without initializing Phaser's DOM or texture registry.
const server = await createServer({
  configFile: false,
  ssr: { noExternal: ["phaser"] },
  resolve: { alias: { "@": resolve("src/frontend/src") } },
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [
    {
      name: "footprint-scene",
      enforce: "pre",
      resolveId(id) {
        if (id === "phaser" || id.endsWith("/terrainTextures"))
          return "\0" + id;
      },
      load(id) {
        if (id === "\0phaser")
          return 'export default { Scenes: { Events: { SHUTDOWN: "shutdown", DESTROY: "destroy" } } }';
        if (id.startsWith("\0") && id.endsWith("/terrainTextures"))
          return "export const TERRAIN_TEXTURE = {}";
      },
    },
  ],
});
const [{ SnowFootprintLayer }, { ElementSurfaceView }] = await Promise.all([
  server.ssrLoadModule(
    "/src/frontend/src/game/atmosphere/SnowFootprintLayer.ts",
  ),
  server.ssrLoadModule("/src/frontend/src/game/world/ElementSurfaceView.ts"),
]).finally(() => server.close());

function createBlankLayer() {
  const cells = new Map();
  return {
    setScale() {
      return this;
    },
    setDepth() {
      return this;
    },
    getTileAt(x, y) {
      return cells.get(y * 5 + x);
    },
    putTileAt(index, x, y) {
      cells.set(y * 5 + x, { index });
    },
    removeTileAt(x, y) {
      cells.delete(y * 5 + x);
    },
  };
}

function route(tileSize = 16) {
  const graphics = {
    setDepth() {
      return this;
    },
    destroy() {
      this.disposals = (this.disposals ?? 0) + 1;
    },
    clear() {
      this.pixels = 0;
    },
    fillStyle(_, alpha) {
      this.alpha = alpha;
    },
    fillRect(x, y, w, h) {
      this.origin = [x, y];
      this.pixels += w * h;
    },
  };
  const listeners = new Map();
  const scene = {
    events: {
      once(name, handler) {
        listeners.set(name, handler);
      },
      off(name, handler) {
        assert.equal(listeners.get(name), handler);
        listeners.delete(name);
      },
    },
    add: { graphics: () => graphics },
    make: {
      tilemap: () => ({ addTilesetImage: () => ({}), createBlankLayer }),
    },
  };
  const world = {
    tileSize,
    widthTiles: 4,
    heightTiles: 4,
    tiles: new Uint8Array(16),
  };
  const terrain = new ElementSurfaceView(scene, world, false);
  const tracks = new SnowFootprintLayer(scene);
  const center = tileSize * 1.5;
  const hero = { x: center - 14, y: center - 3 };
  const state = {
    runId: "snow",
    hero,
    elements: new Map(),
    weather: { weatherId: "clear" },
  };
  const advance = (dt) => tracks.sample(state, { world }, dt);
  advance(0);
  hero.x = center;
  advance(0);
  const change = (surface) =>
    terrain.apply({
      type: "element.changed",
      x: center,
      y: center,
      payload: { surface },
    });
  const isWaterPixel = terrain.isWaterPixel.bind(terrain);
  const draw = () => tracks.draw(isWaterPixel);
  return { tracks, terrain, graphics, advance, change, state, draw, listeners };
}

test("each of the six original pixels can keep the whole print visible", () => {
  const { tracks, graphics } = route();
  for (let y = 23; y <= 24; y++) {
    for (let x = 23; x <= 25; x++) {
      tracks.draw((px, py) => px !== x || py !== y);
      assert.deepEqual(graphics.origin, [23, 23]);
      assert.equal(graphics.pixels, 6);
    }
  }
  tracks.draw(() => true);
  assert.equal(graphics.pixels, 0);
});

for (const size of [16, 32]) {
  test(`only flushed water hides a print across four dual cells at tile size ${size}`, () => {
    const { draw, terrain, graphics, advance, change } = route(size);
    change("melted");
    draw();
    assert.equal(graphics.pixels, 6);
    const original = graphics.alpha;
    terrain.flush();
    draw();
    assert.equal(graphics.pixels, 0);
    assert.equal(terrain.isWaterPixel(size, size), false);
    advance(3);
    change("frost");
    draw();
    assert.equal(graphics.pixels, 0);
    terrain.flush();
    draw();
    assert.equal(graphics.pixels, 6);
    assert.ok(graphics.alpha > 0 && graphics.alpha < original);
    advance(0.81);
    draw();
    assert.equal(graphics.pixels, 0);
  });
}

test("snow continues to fill submerged prints and expired prints stay gone", () => {
  const { draw, terrain, graphics, advance, change, state } = route();
  state.weather.weatherId = "light_snow";
  for (const [dt, pixels] of [
    [0.91, 4],
    [3, 0],
  ]) {
    change("melted");
    terrain.flush();
    advance(dt);
    draw();
    assert.equal(graphics.pixels, 0);
    change("clear");
    terrain.flush();
    draw();
    assert.equal(graphics.pixels, pixels);
  }
});

test("ice hides only its own pixels in a mixed water and ice cell", () => {
  const { terrain, change } = route();
  change("melted");
  terrain.apply({
    type: "element.changed",
    x: 40,
    y: 24,
    payload: { surface: "frost" },
  });
  terrain.flush();
  assert.equal(terrain.isWaterPixel(28, 24), true);
  assert.equal(terrain.isWaterPixel(36, 24), false);
});

test("a print that expires underwater cannot return on frost in clear weather", () => {
  const { terrain, graphics, advance, change, draw } = route();
  draw();
  assert.equal(graphics.pixels, 6);
  change("melted");
  terrain.flush();
  advance(3.81);
  draw();
  change("frost");
  terrain.flush();
  draw();
  assert.equal(graphics.pixels, 0);
});

test("clear removes submerged prints and destroy detaches both scene listeners once", () => {
  const { terrain, tracks, graphics, change, draw, listeners, advance } =
    route();
  change("melted");
  terrain.flush();
  draw();
  tracks.clear();
  change("frost");
  terrain.flush();
  draw();
  assert.equal(graphics.pixels, 0);
  assert.equal(listeners.size, 2);
  tracks.destroy();
  tracks.destroy();
  advance(1);
  draw();
  assert.equal(listeners.size, 0);
  assert.equal(graphics.disposals, 1);
  assert.equal(graphics.pixels, 0);
});
