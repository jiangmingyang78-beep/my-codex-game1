import assert from "node:assert/strict";
import { test } from "node:test";
import { createWetMudArt } from "../src/frontend/src/survival/wetMudArt.js";

test("Two fully wet tiles share one formatted tint until the opacity changes", () => {
  const draws = [];
  const ctx = {
    fillRect(...coordinates) {
      draws.push([this.fillStyle, ...coordinates]);
    },
  };
  const mud = createWetMudArt(ctx, {
    terrainTile: (x, y) => (y === 0 && (x === 0 || x === 1) ? 1 : 2),
    mainCampCircle: () => ({ x: -100, y: -100, radius: 1 }),
  });
  const state = {
    survival: {},
    seededWorld: { getTileMeta: () => ({ material: "mud" }) },
    player: { x: 8, y: 8 },
    weatherMods: { particleKind: "rain" },
    phase: "play",
    frameDt: 1.6,
  };
  const format = Number.prototype.toFixed;
  let formatted = 0;
  Number.prototype.toFixed = function (digits) {
    if (digits === 3) formatted++;
    return format.call(this, digits);
  };
  try {
    for (let i = 0; i < 24; i++) {
      mud.sync(state);
      mud.draw(0, 0, 1);
      mud.draw(1, 0, 1);
    }
    assert.equal(formatted, 1);
    assert.equal(draws.length, 48);
    assert.deepEqual(draws[0], ["rgba(14, 22, 29, 0.420)", 0, 0, 16, 16]);
    assert.deepEqual(draws[47], ["rgba(14, 22, 29, 0.420)", 16, 0, 16, 16]);
    state.weatherMods.particleKind = "none";
    state.frameDt = 2.75;
    mud.sync(state);
    mud.draw(0, 0, 1);
    mud.draw(1, 0, 1);
    assert.equal(formatted, 2);
    assert.deepEqual(draws[49], ["rgba(14, 22, 29, 0.210)", 16, 0, 16, 16]);
    mud.sync(state);
    assert.equal(mud.active(), false);
    mud.draw(0, 0, 1);
    assert.equal(draws.length, 50);
  } finally {
    Number.prototype.toFixed = format;
  }
});
