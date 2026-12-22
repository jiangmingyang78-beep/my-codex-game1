import assert from "node:assert/strict";
import test from "node:test";
import { SURVIVAL_BIOMES } from "@/systems/survival/survivalBiomes";
import { createSurvivalWorld } from "@/systems/survival/survivalWorldGen";
import { createWorldMap } from "@/survival/worldMap.js";
import { createBasinFogArt } from "@/survival/basinFogArt.js";

test("basin fog prefers center, upper, then lower mud and reuses its strip", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  let textures = 0;
  const texture = {
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      scale() {},
      fillRect() {},
    }),
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        textures++;
        return texture;
      },
    },
  });
  try {
    const mud = new Set([
      "-2,0",
      "-2,-1",
      "-2,1",
      "-1,-1",
      "-1,1",
      "0,0",
      "1,1",
    ]);
    const probes = [];
    const seededWorld = {
      chunkRevision: () => 0,
      peekTileMeta(x, y) {
        const key = [x, y].join(",");
        probes.push(key);
        return { biomeId: 2, material: mud.has(key) ? "mud" : "water" };
      },
    };
    const draws = [];
    const draw = createBasinFogArt(
      { drawImage: (...args) => draws.push(args) },
      (x, y) => (x === 0 && y === 1 ? 5 : 4),
      () => ({ floor: 4 }),
    );
    const state = {
      seededWorld,
      player: { x: 8, y: 8 },
      camera: { x: 1_000, y: 0 },
    };
    draw(state);
    assert.deepEqual(probes.slice(-10), [
      "-2,0",
      "-1,0",
      "-1,-1",
      "0,0",
      "1,0",
      "1,-1",
      "1,1",
      "2,0",
      "2,-1",
      "2,1",
    ]);
    assert.equal(textures, 0);
    assert.deepEqual(draws, []);
    const probeCount = probes.length;
    state.camera.x = -100;
    draw(state);
    assert.deepEqual(draws, [
      [texture, 0, 0, 16, 12, -32, 4, 16, 12],
      [texture, 16, 0, 16, 12, -16, -12, 16, 12],
      [texture, 32, 0, 16, 12, 0, 4, 16, 12],
      [texture, 48, 0, 16, 12, 16, 20, 16, 12],
    ]);
    assert.equal(probes.length, probeCount);
    const otherWorld = { ...seededWorld };
    draw({ ...state, seededWorld: otherWorld });
    assert.equal(probes.length, probeCount * 2);
    assert.equal(textures, 1);
    assert.deepEqual(draws.slice(4), draws.slice(0, 4));

    // A stationary miss retries on arrival. Eviction must hide stale art.
    let revision = 0;
    let resident = false;
    let reads = 0;
    const streamed = {
      chunkRevision: () => revision,
      peekTileMeta(x, y) {
        reads++;
        if (!resident) return;
        return { biomeId: 2, material: y === -10 && Math.abs(x % 100) <= 2 ? "mud" : "grass" };
      },
    };
    const render = createBasinFogArt(
      { drawImage: (...args) => draws.push(args) },
      (x, y) => x % 100 === 0 && y === -9 ? 5 : 4,
      () => assert.fail("generated biome must not trigger demand reads"),
    );
    const view = {
      seededWorld: streamed,
      player: { x: 1608, y: -152 },
      camera: { x: 1480, y: -240 },
    };
    draws.length = 0;
    render(view);
    const missed = reads;
    render(view);
    assert.equal(reads, missed);
    assert.equal(draws.length, 0);
    resident = true;
    revision++;
    render(view);
    assert.deepEqual(draws.map(d => d[5]), [1600, 1616, 1632]);
    draws.length = 0;
    view.player.x += 1600;
    view.camera.x += 1600;
    render(view);
    assert.deepEqual(draws.map(d => d[5]), [3200, 3216, 3232]);
    resident = false;
    revision++;
    draws.length = 0;
    render(view);
    assert.equal(draws.length, 0);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("fog probes neither generate nor promote chunks and honor terrain edits", () => {
  const seededWorld = createSurvivalWorld(42);
  const removedResources = new Set();
  const map = createWorldMap({
    mode: "survival",
    world: [],
    removedResources,
    getState: () => ({ seededWorld, survival: { seed: 42 } }),
  });
  const x = 135, y = -96;
  const revision = seededWorld.chunkRevision();
  assert.equal(seededWorld.peekTileMeta(x, y), undefined);
  assert.equal(map.peekTerrainTile(x, y), undefined);
  assert.equal(seededWorld.chunkRevision(), revision);
  const expected = seededWorld.getTileMeta(x, y);
  assert.ok(expected);
  const first = seededWorld.peekChunk(8, -6);
  for (let i = 0; i < 63; i++) seededWorld.getChunk(i, 2);
  assert.deepEqual(seededWorld.peekTileMeta(x, y), expected);
  assert.equal(map.peekTerrainTile(x, y), expected.tile);
  removedResources.add(String([x, y]));
  assert.equal(map.peekTerrainTile(x, y), SURVIVAL_BIOMES[expected.biomeId].floor);
  assert.equal(seededWorld.peekChunk(8, -6), first);
  seededWorld.getChunk(64, 2);
  assert.equal(seededWorld.peekChunk(8, -6), undefined);
});
