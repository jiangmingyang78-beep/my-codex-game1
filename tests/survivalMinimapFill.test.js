import assert from "node:assert/strict";
import test from "node:test";
import { createMinimapTerrain } from "@/survival/minimapTerrain.js";

test("Minimap terrain retains draw commands when reusing the authored color", () => {
  let previousColor = "";
  const writes = [];
  const rects = [];
  const scroll = [];
  const ctx = {
    set fillStyle(color) {
      previousColor = color;
      writes.push(color);
    },
    fillRect(...bounds) {
      rects.push([previousColor, ...bounds]);
    },
    drawImage(_image, x, y) {
      scroll.push([x, y]);
    },
  };
  const layer = {};
  let biomeColor = "#91a583";
  const map = createMinimapTerrain(
    {
      terrainTile: () => 2,
      biomeAt: () => ({ map: biomeColor }),
      getState: () => ({ mode: "adventure" }),
      getWell: () => null,
    },
    layer,
    ctx,
    () => {},
  );
  map.updateMiniLayer(0, 0);
  assert.deepEqual(writes, ["#91a583"]);
  assert.equal(rects.length, 1600);
  assert.deepEqual(rects[0], ["#91a583", 0, 0, 3, 3]);
  assert.deepEqual(rects.at(-1), ["#91a583", 147, 93, 3, 3]);
  map.updateMiniLayer(0, 0);
  assert.equal(rects.length, 1600);

  biomeColor = "#915583";
  map.updateMiniLayer(1, 0);
  assert.deepEqual(scroll, [[-3, 0]]);
  assert.deepEqual(writes, ["#91a583", "#915583"]);
  assert.equal(rects.length, 1632);
  assert.deepEqual(rects.at(-1), ["#915583", 147, 93, 3, 3]);

  map.invalidateMiniLayer();
  map.updateMiniLayer(1, 0);
  assert.deepEqual(writes, ["#91a583", "#915583", "#915583"]);
  assert.equal(rects.length, 3232);
});
