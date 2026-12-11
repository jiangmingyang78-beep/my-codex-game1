import assert from "node:assert/strict";
import { CampRouteCache } from "@/systems/survival/campApproach";
import { FenceMasks } from "@/systems/survival/facilities";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";
import { ElementGrid } from "@/systems/world/elementGrid";
import { LightGrid } from "@/systems/world/lightGrid";
import { WorldContext } from "@/systems/world/worldContext";
import { it } from "./fixtures/it";

it("identical duplicate light descriptors cannot mask removal of a different light", () => {
  const grid = new LightGrid(16);
  const kept = { id: "keep", x: 8, y: 8, radius: 8 };
  const gone = { id: "gone", x: 168, y: 8, radius: 8 };
  grid.sync(0, [kept, gone]);
  assert.equal(grid.blockAtPixel(168, 8), 15);
  grid.sync(0, [kept, { ...kept }]);
  assert.equal(grid.blockAtPixel(168, 8), 0);
  assert.equal(grid.blockAtPixel(8, 8), 15);
});

it("nonfinite lights and invalid viewport extents do not get stamped", () => {
  const grid = new LightGrid(16);
  const active = { id: "valid", x: 8, y: 8, radius: 8 };
  grid.sync(0, [active]);
  assert.equal(grid.blockAtPixel(8, 8), 15);
  grid.sync(0, [{ ...active, radius: Number.POSITIVE_INFINITY }]);
  assert.equal(grid.blockAtPixel(8, 8), 0);
  grid.sync(0, [{ ...active, x: Number.NaN }]);
  assert.equal(grid.blockAtPixel(8, 8), 0);
  assert.equal(grid.viewRevision(0, 0, Number.POSITIVE_INFINITY, 48), 0);
});

it("two light view slots evict the least recently requested rectangle", () => {
  const grid = new LightGrid(16);
  const chunks = (grid as unknown as {
    versions: { versions: Map<number, number> };
  }).versions.versions;
  const get = chunks.get.bind(chunks);
  let reads = 0;
  chunks.get = (key) => {
    reads++;
    return get(key);
  };
  for (const x of [0, 512, 0, 1024]) grid.viewRevision(x, 0, 16, 16);
  assert.equal(reads, 3);
  grid.viewRevision(0, 0, 16, 16);
  assert.equal(reads, 3);
});

it("moved lights match a fresh bake across overlap, chunk seams, and occlusion changes", () => {
  let gateClosed = true;
  const opaque = (x: number, y: number) => gateClosed && x === -1 && y === 0;
  const reuse = new LightGrid(16, opaque, "view");
  const lamp = { id: "lamp", x: -24, y: 8, radius: 42 };
  const view = { id: "view", x: 8, y: 8, radius: 48 };
  for (const [x, radius, closed] of [
    [-8, 27, true], [-4, 29, true], [8, 17, true], [8, 17, false], [56, 0, false],
  ] as const) {
    gateClosed = closed;
    const revision = Number(closed);
    const sources = [lamp, { ...view, x, radius }];
    reuse.invalidate(revision);
    reuse.sync(3, sources);
    const fresh = new LightGrid(16, opaque, "view");
    fresh.sync(3, sources);
    for (let ty = -4; ty <= 4; ty++) {
      for (let tx = -7; tx <= 7; tx++) {
        assert.equal(reuse.blockAt(tx, ty), fresh.blockAt(tx, ty));
        const px = tx * 16 + 8;
        const py = ty * 16 + 8;
        assert.deepEqual(reuse.getLightLevel(px, py, true), fresh.getLightLevel(px, py, true));
        assert.equal(reuse.sourceVisible("view", tx, ty), fresh.sourceVisible("view", tx, ty));
      }
    }
  }
});

it("a different light grid with the same revision updates the existing shadow route", () => {
  const oldLight = new LightGrid(16);
  const newLight = new LightGrid(16);
  oldLight.sync(1, [{ id: "lamp", x: 1200, y: 8, radius: 8 }]);
  newLight.sync(1, [{ id: "lamp", x: 24, y: 8, radius: 8 }]);
  assert.equal(oldLight.revision, newLight.revision);
  let light = oldLight;
  const ctx = new WorldContext({
    get light() {
      return light;
    },
    tileSize: 16,
    tuning: { brightCost: 0, fireCost: 0, hearingTiles: 0 },
    elements: new ElementGrid(16),
    terrain: {
      fireproof: () => false,
      flammable: () => true,
      snowy: () => false,
    },
    solid: () => false,
    opaque: () => false,
  });
  ctx.prepare({ x: 8, y: 8 }, 0);
  const next = { x: 0, y: 0 };
  ctx.steer({ x: 40, y: 8 }, -1, 0, next, true);
  assert.deepEqual(next, { x: -1, y: 0 });
  light = newLight;
  ctx.steer({ x: 40, y: 8 }, -1, 0, next, true);
  assert.notEqual(next.y, 0);
  ctx.steer({ x: 40, y: 8 }, -1, 0, next);
  assert.deepEqual(next, { x: -1, y: 0 });
});

it("a hot helper route survives new origins but not a replacement walkability source", () => {
  const cache = new CampRouteCache(2);
  const west = { x: -4, y: 1 };
  const east = { x: 4, y: 1 };
  const north = { x: 0, y: -5 };
  const open = () => true;
  const first = cache.get(west, 7, 5, open);
  cache.get(east, 7, 5, open);
  assert.equal(cache.get(west, 7, 5, open), first);
  cache.get(north, 7, 5, open);
  assert.equal(cache.get(west, 7, 5, open), first);
  assert.equal(cache.get(west, 7, 5, () => false).size, 1);
});

it("fence edits only invalidate adjacent masks and replacement saves reset them", () => {
  const masks = new FenceMasks();
  const buildings: Record<string | number, string | undefined> = {};
  let reads = 0;
  const read = new Proxy(buildings, {
    get(obj, key) {
      reads++;
      return Reflect.get(obj, key);
    },
  });
  for (let x = -30; x < 30; x++) masks.get(read, x, -1);
  reads = 0;
  const gate = survivalCellKey(-7, -1);
  buildings[gate] = "gate";
  masks.changed(-7, -1, undefined, "gate");
  const values = Array.from({ length: 60 }, (_, i) =>
    masks.get(read, i - 30, -1),
  );
  assert.equal(reads, 8);
  assert.equal(values[22], 2);
  assert.equal(values[24], 8);
  assert.equal(masks.get({}, -8, -1), 0);
});
