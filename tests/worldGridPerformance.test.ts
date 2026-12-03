import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkCell, chunkCoordinate, DirtyChunkManager } from "@/core/dirtyChunkManager";
import { ElementGrid } from "@/core/elementGrid";
import { LocalCellularAutomata } from "@/core/localCellularAutomata";
import { decodeRle, deserializeWorld, encodeRle, serializeWorld } from "@/core/rleSaveCodec";
import { exportRunSave, importRunSave, loadRun, saveRun } from "@/core/save";
import { exportSurvivalFile, parseSurvivalFile } from "@/core/survivalSaveTransfer";
import { LightGrid } from "@/systems/world/lightGrid";
import { createMemoryStorage, createTestRun, getTestSystems } from "./fixtures/testFactories";

test("negative positions map to adjacent chunks and only woken chunks consume a tick", () => {
  assert.equal(chunkCoordinate(-1), -1);
  assert.equal(chunkCell(-1, -1), 255);
  const manager = new DirtyChunkManager(2, () => new Uint8Array(256));
  const remote = manager.ensure(20, 20);
  const neighbor = manager.ensure(0, 0);
  const changed = manager.markCell(-1, 3);
  assert.deepEqual(new Set(manager.begin()), new Set([changed, neighbor]));
  for (let tick = 0; tick < 2; tick++)
    for (const chunk of manager.begin()) manager.settled(chunk, false);
  assert.equal(manager.activeCount, 0);
  assert.equal(manager.at(20, 20), remote);
});

test("runoff crosses a chunk seam in one step, follows height and settles", () => {
  const water = new LocalCellularAutomata();
  const terrain = {
    flowHeight: (x: number, y: number) => y === 5 && x >= 12 && x <= 18
      ? x < 15 ? 2 : x === 17 ? -1 : 0 : -1,
    waterSource: (x: number, y: number) => x === 15 && y === 5,
  };
  water.observe(15, 5, terrain);
  water.step(terrain);
  assert.equal(water.depthAt(15, 5), 255);
  assert.ok(water.depthAt(16, 5) > 180);
  assert.equal(water.depthAt(14, 5), 0);
  for (let i = 0; i < 30; i++) water.step(terrain);
  assert.equal(water.depthAt(17, 5), 0);
  assert.equal(water.depthAt(18, 5), 0);
  assert.equal(water.activeChunks, 0);
  const restored = new LocalCellularAutomata();
  restored.restore(water.save());
  assert.equal(restored.depthAt(16, 5), water.depthAt(16, 5));
});

test("RLE validates lengths and recovers exact exploration and element layers", () => {
  const values = Uint8Array.of(4, 4, 4, 8, 8, 9);
  assert.deepEqual(decodeRle(encodeRle(values), values.length), values);
  assert.throws(() => decodeRle([1, 1000000], 4), /invalid_rle/);
  assert.throws(() => decodeRle([1.5, 4], 4), /invalid_rle/);
  const grid = new ElementGrid(16);
  const terrain = { fireproof: () => false, flammable: () => true, snowy: () => false, flowHeight: () => 0 };
  grid.observePlayer(-16, 9, terrain);
  grid.scorch(-16, 9, 7.25, terrain, []);
  grid.meltGround(-15, 10, []);
  const packed = serializeWorld({}, grid.saveLayers()).worldGrid;
  const restored = ElementGrid.fromLayers(undefined, deserializeWorld(packed), 16, 0);
  assert.equal(restored.at(-16, 9)?.scorched, 7.25);
  assert.equal(restored.at(-15, 10)?.meltedSnow, 1);
  assert.equal(restored.water.depthAt(-15, 10), grid.water.depthAt(-15, 10));
  assert.ok(restored.exploration.has(-17, 9));
  assert.ok(!restored.exploration.has(20, 20));
  assert.throws(() => deserializeWorld({ ...packed, checksum: "00000000" }), /checksum_mismatch/);
});

test("typed light levels preserve source removal, walls and exclude the view-only lamp", () => {
  const grid = new LightGrid(16, (x, y) => x === 2 && y === 0, "player");
  const torch = { id: "player", x: 8, y: 8, radius: 48 };
  const ember = { id: "ember", x: -8, y: 8, radius: 16 };
  grid.sync(0, [torch, ember]);
  assert.equal(grid.getLightLevel(8, 8).block, 15);
  assert.equal(grid.getLightLevel(8, 8, true).block, 3);
  assert.equal(grid.getLightLevel(56, 8).block, 0);
  grid.sync(0, [torch]);
  assert.equal(grid.getLightLevel(8, 8, true).block, 0);
  assert.equal(grid.getLightLevel(8, 8).block, 15);
  grid.sync(0, []);
  assert.equal(grid.blockAt(-1, 0), 0);
});

test("portable checksums detect mutations, and damaged local world data uses the old backup", () => {
  const sys = getTestSystems();
  const storage = createMemoryStorage();
  const state = createTestRun({ systems: sys });
  const { runKey } = sys.data.balance.storage;
  assert.ok(saveRun(storage, state, sys).ok);
  state.elements.exploration.reveal(2, 3);
  assert.ok(saveRun(storage, state, sys).ok);
  const raw = exportRunSave(storage, sys);
  assert.equal(typeof raw, "string");
  if (typeof raw !== "string") return;
  const bad = JSON.parse(raw);
  bad.state.hero.hp = 1;
  assert.deepEqual(importRunSave(storage, JSON.stringify(bad), sys), {
    ok: false, reason: "checksum_mismatch",
  });
  const latest = JSON.parse(storage.getItem(runKey)!);
  latest.state.worldGrid.checksum = "unrelated";
  storage.setItem(runKey, JSON.stringify(latest));
  assert.equal(loadRun(storage, sys).status, "recovered_backup");
});

test("the Survival portable file validates scope and its dynamic checksum", () => {
  const payload = {
    version: 8,
    survival: { seed: 42, age: 1, stock: { wood: 3 }, plots: {}, builds: {}, animals: [] },
    hero: { x: 8, y: 8, hp: 6, dx: 0, dy: 1 },
  };
  const file = exportSurvivalFile(payload, null);
  assert.equal(parseSurvivalFile(file, null).id, "42");
  assert.throws(() => parseSurvivalFile(file, 1), /mode or version/);
  const tampered = JSON.parse(file);
  tampered.payload.survival.stock.wood = 4;
  assert.throws(() => parseSurvivalFile(JSON.stringify(tampered), null), /checksum/);
});
