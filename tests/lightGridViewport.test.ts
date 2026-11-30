import assert from "node:assert/strict";
import { LightGrid } from "@/systems/world/lightGrid";
import { it } from "./fixtures/it";

it("empty viewports visit no tiles, even inside a lit cell", () => {
  const grid = new LightGrid(16);
  grid.sync(0, [{ id: "lamp", x: -8, y: -8, radius: 24 }]);
  for (const [width, height] of [
    [0, 4],
    [4, 0],
    [-1, 4],
    [4, -1],
  ]) {
    grid.forEachLitTile({ x: -8, y: -8, width, height }, () =>
      assert.fail("empty viewport visited a tile"),
    );
  }
  const cells: string[] = [];
  grid.forEachLitTile({ x: -0.5, y: -0.5, width: 1, height: 1 }, (x, y) =>
    cells.push(`${x},${y}`),
  );
  assert.deepEqual(cells.sort(), ["-16,-16", "-16,0", "0,-16", "0,0"]);
});

it("removing a rebuilt footprint respects changed walls and overlapping lamps", () => {
  let closed = true;
  const grid = new LightGrid(16, (x) => closed && x === 1);
  const torch = { id: "torch", x: 8, y: 8, radius: 80 };
  const lamp = { id: "lamp", x: 56, y: 8, radius: 16 };
  grid.sync(0, [torch, lamp]);
  assert.equal(grid.blockAt(2, 0), 3);
  closed = false;
  grid.invalidate(1);
  assert.ok(grid.blockAt(2, 0) > 3);
  grid.sync(0, [lamp]);
  assert.equal(grid.blockAt(2, 0), 3);
  assert.equal(grid.blockAt(0, 0), 0);
  const revision = grid.revision;
  grid.sync(0, [{ ...lamp, x: -120 }, lamp]);
  assert.equal(grid.revision, revision);
  grid.sync(0, []);
  assert.equal(grid.blockAt(3, 0), 0);
});
