import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

const server = await createServer({
  configFile: false,
  appType: "custom",
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { LocalCellularAutomata } = await server.ssrLoadModule("/src/frontend/src/core/localCellularAutomata.ts");
  const { encodeRle, decodeRle } = await server.ssrLoadModule("/src/frontend/src/core/rleSaveCodec.ts");
  const size = 256;
  const cells = size * size;
  const ticks = 280;
  const warmup = 40;
  const points = [[24, 24], [112, 104], [216, 200], [84, 232]];
  const terrain = {
    flowHeight: (x, y) => x >= 0 && y >= 0 && x < size && y < size ? 0 : -1,
    waterSource: (x, y) => points.some(([sx, sy]) => x === sx && y === sy),
  };
  const dirty = new LocalCellularAutomata();
  let current = new Uint8Array(cells);
  let next = new Uint8Array(cells);
  for (const [x, y] of points) {
    dirty.observe(x, y, terrain);
    current[y * size + x] = 255;
  }

  function fullScan() {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const depth = current[i];
        next[i] = depth === 255 ? depth : Math.max(
          0, depth - 9,
          y > 0 ? current[i - size] - 38 : 0,
          y + 1 < size ? current[i + size] - 38 : 0,
          x > 0 ? current[i - 1] - 38 : 0,
          x + 1 < size ? current[i + 1] - 38 : 0,
        );
      }
    }
    [current, next] = [next, current];
  }

  const fullMs = [];
  const dirtyMs = [];
  let maxActive = 0;
  for (let i = 0; i < ticks; i++) {
    if (i % 8 === 0) {
      const x = 32 + (i % 3) * 7;
      const y = 55 + (i % 5) * 4;
      current[y * size + x] = Math.max(current[y * size + x], 196);
      dirty.melt(x, y);
    }
    const before = performance.now();
    fullScan();
    const between = performance.now();
    dirty.step(terrain);
    const end = performance.now();
    if (i >= warmup) {
      fullMs.push(between - before);
      dirtyMs.push(end - between);
      maxActive = Math.max(maxActive, dirty.activeChunks);
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++)
      assert.equal(dirty.depthAt(x, y), current[y * size + x], `fluid mismatch at ${x},${y}`);
  }
  for (let i = 0; i < 100; i++) dirty.step(terrain);
  assert.equal(dirty.activeChunks, 0);

  const terrainIds = Uint8Array.from({ length: cells }, (_, i) =>
    i % size < 48 ? 5 : Math.floor(i / (32 * size)) + 1);
  const fog = Uint8Array.from({ length: cells }, (_, i) =>
    i % size > 24 && i % size < 154 && i >= 30 * size && i < 120 * size ? 1 : 0);
  const percentile = (samples, q) => samples.slice().sort((a, b) => a - b)[Math.floor((samples.length - 1) * q)];
  const compare = (grid) => {
    const encoded = encodeRle(grid);
    assert.deepEqual(decodeRle(encoded, grid.length), grid);
    const raw = Buffer.byteLength(JSON.stringify([...grid]));
    const rle = Buffer.byteLength(JSON.stringify(encoded));
    return { raw, rle, savedPercent: Number(((1 - rle / raw) * 100).toFixed(2)) };
  };
  console.log(JSON.stringify({
    map: "256×256", samples: ticks - warmup, parity: "65536/65536 fluid cells", maxActive,
    parkedActive: dirty.activeChunks,
    msPerTick: {
      full: { p50: percentile(fullMs, 0.5), p95: percentile(fullMs, 0.95) },
      dirty: { p50: percentile(dirtyMs, 0.5), p95: percentile(dirtyMs, 0.95) },
    },
    rle: { terrain: compare(terrainIds), water: compare(current), fog: compare(fog) },
  }, null, 2));
} finally {
  await server.close();
}
