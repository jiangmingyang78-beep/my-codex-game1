import terrain from "../src/frontend/src/data/survivalTerrain.json";
import { normalImage } from "../src/frontend/src/render/lighting/NormalSurface";
import { normals } from "../src/frontend/src/render/textures/NormalMapBaker";
import { createTerrainSprites, makeCanvas } from "../src/frontend/src/survival/terrainSprites.js";
import { SURVIVAL_BIOMES } from "../src/frontend/src/systems/survival/survivalBiomes";

// An alpha gradient must still use the default Canvas path, for either
// edge rule. This is a synthetic guard, independent of the terrain palettes.
function checkGradient(read) {
  for (const solid of [false, true]) {
    const source = makeCanvas(16, 16);
    const ctx = source.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 16, 16);
    gradient.addColorStop(0, "#1100ff00");
    gradient.addColorStop(0.6, "#6e3f9666");
    gradient.addColorStop(1, "#aaff33ee");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 16, 16);
    const ref = makeCanvas(16, 16).getContext("2d");
    ref.drawImage(source, 0, 0);
    ref.putImageData(normals(read.call(ref, 0, 0, 16, 16), solid), 0, 0);
    const result = normalImage(source, solid).getContext("2d");
    if (result.getContextAttributes?.().willReadFrequently)
      throw Error("Changed alpha readback policy");
    const a = read.call(ref, 0, 0, 16, 16).data;
    const b = read.call(result, 0, 0, 16, 16).data;
    const offset = a.findIndex((value, i) => value !== b[i]);
    if (offset >= 0) throw Error(`Gradient solid=${solid} changed at ${offset}`);
  }
}

// Independent caches force the Canvas reference and the lit path to bake
// separately. Never use the instrumented readback for comparison itself.
export function compareTerrain() {
  const make = () => createTerrainSprites({
    ctx: document.createElement("canvas").getContext("2d"),
    getTick: () => 0,
  });
  const reference = make();
  const candidate = make();
  const proto = CanvasRenderingContext2D.prototype;
  const read = proto.getImageData;
  const bytes = (canvas) =>
    read.call(canvas.getContext("2d"), 0, 0, canvas.width, canvas.height).data;
  checkGradient(read);
  let reads = 0;
  let paired = 0;
  let fallback = 0;
  proto.getImageData = function (...args) {
    reads++;
    return read.apply(this, args);
  };
  function check(name, args, opaque) {
    const label = name + JSON.stringify(args);
    reads = 0;
    const base = reference[name](...args, false);
    const expected = normalImage(base, true);
    if (reads !== 1) throw Error("Invalid reference " + label);
    reads = 0;
    const tile = candidate[name](...args, true);
    const actual = normalImage(tile, true);
    if (tile !== candidate[name](...args, false) || normalImage(tile) !== actual)
      throw Error("Lost texture pairing " + label);
    if (reads !== (opaque ? 0 : 1)) throw Error("Readback count " + label);
    for (const [kind, left, right] of [
      ["diffuse", base, tile],
      ["normal", expected, actual],
    ]) {
      const a = bytes(left);
      const b = bytes(right);
      if (a.length !== b.length) throw Error("Size mismatch " + label);
      const offset = a.findIndex((value, i) => value !== b[i]);
      if (offset >= 0)
        throw Error(`${label} ${kind}[${offset}] ${a[offset]} != ${b[offset]}`);
    }
    if (opaque) paired++;
    else fallback++;
  }

  try {
    const ground = terrain.groundPattern.periodTiles;
    for (const { land, detail, floor } of SURVIVAL_BIOMES) {
      if (floor === 3 || floor === 9) continue;
      for (let y = 0; y < ground; y++)
        for (let x = -ground; x < 0; x++)
          check("groundTexture", [land, detail, floor, 0, x, y], true);
    }
    const water = terrain.waterPattern.periodTiles;
    for (let frame = 0; frame < 4; frame++)
      for (let y = -water; y < 0; y++)
        for (let x = 0; x < water; x++)
          check("waterTexture", [x, y, frame], true);
    for (const floor of [3, 9])
      for (let v = 0; v < 6; v++)
        check("groundTexture", ["#905231", "#736754", floor, v, 0, 0], false);
    for (const [land, detail] of [
      ["#6e3f9666", "#afc9aa"],
      ["#345634", "#6e3f9666"],
      ["#abc", "#bbe"],
      ["rgba(110,63,150,0.4)", "#aaa"],
    ])
      for (let x = 0; x < 8; x++)
        check("groundTexture", [land, detail, 4, 0, x, 0], false);

    const args = ["#234567", "#56789a", 4, 0, -4, -3];
    reads = 0;
    const unlit = candidate.groundTexture(...args, false);
    if (reads || unlit !== candidate.groundTexture(...args, true))
      throw Error("Rebuilt unlit texture");
    const normal = normalImage(unlit, true);
    if (normalImage(unlit, true) !== normal || reads !== 1)
      throw Error("Expected one lazy bake on lighting change");
    return { paired, fallback };
  } finally {
    proto.getImageData = read;
  }
}
