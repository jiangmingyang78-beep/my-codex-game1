import assert from "node:assert/strict";
import test from "node:test";
import { drawProjectileEdgeCues } from "@/survival/projectileEdgeCue.js";

function fixture() {
  const paints = [];
  const probes = [];
  const camera = { x: -50, y: 110 };
  const canvas = { width: 384, height: 224 };
  const e = {
    _def: { id: "ember_wisp", attack: { projectileSpeedPxPerSec: 80 } },
    hp: 1,
    phase: "windup",
    phaseSec: 0.2,
    x: camera.x,
    y: camera.y,
    aimX: camera.x + 40,
    aimY: camera.y + 50,
  };
  const enemyProjectiles = [];
  const ctx = {
    fillStyle: "",
    fillRect(...bounds) {
      paints.push([this.fillStyle, ...bounds]);
    },
  };
  let blocked = false;
  return {
    paints,
    probes,
    e,
    enemyProjectiles,
    block: () => {
      blocked = true;
    },
    draw: () =>
      drawProjectileEdgeCues({
        ctx,
        canvas,
        camera,
        enemies: [e],
        enemyProjectiles,
        clearPath(from, to) {
          probes.push([from.x, from.y, to.x, to.y]);
          return !blocked;
        },
      }),
  };
}

test("a live Wisp winding up on any included frame edge needs no cue math", (t) => {
  const { e, paints, probes, draw } = fixture();
  const norm = t.mock.method(Math, "hypot");
  for (let update = 0; update < 24; update++) {
    e.y = update % 2 ? 333.999 : 110;
    e.x = update % 3 ? -50 : 333.999;
    draw();
  }
  assert.equal(norm.mock.callCount(), 0);
  assert.deepEqual(probes, []);
  assert.deepEqual(paints, []);
});

test("crossing the exclusive frame edge still gives the same cue as its shot", (t) => {
  const { e, paints, probes, enemyProjectiles, draw, block } = fixture();
  const norm = t.mock.method(Math, "hypot");
  e.x = 334;
  e.y = 200;
  e.aimX = 300;
  e.aimY = 200;
  draw();
  assert.equal(norm.mock.callCount(), 1);
  assert.deepEqual(probes.splice(0), [[334, 200, 334, 200]]);
  const glyph = paints.splice(0);
  assert.deepEqual(glyph, [
    ["#202331", 371, 85, 11, 11],
    ["#ffd391", 372, 86, 1, 9],
    ["#ffd391", 380, 86, 1, 9],
    ["#ffd391", 376, 87, 1, 4],
    ["#ffd391", 376, 92, 1, 1],
  ]);

  enemyProjectiles.push({
    sourceId: "ember_wisp",
    x: 334,
    y: 200,
    vx: -80,
    vy: 0,
    life: 2,
  });
  draw();
  assert.deepEqual(paints.splice(0), glyph);
  assert.equal(probes.splice(0).length, 2);
  assert.equal(norm.mock.callCount(), 2);

  e.phase = "recover";
  draw();
  assert.deepEqual(paints.splice(0), glyph);
  assert.equal(norm.mock.callCount(), 2);

  block();
  draw();
  assert.deepEqual(paints, []);
  enemyProjectiles[0].life = 0;
  draw();
  assert.deepEqual(paints, []);
});
