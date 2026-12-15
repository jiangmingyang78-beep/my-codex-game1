import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import particles from "@/data/survivalParticles.json";
import { SURVIVAL_BIOMES } from "@/systems/survival/survivalBiomes.ts";
import { createParticleEmitters } from "@/survival/particleEmitters.js";

test("Particle presets preserve emitted colors and the order of seeded random draws", (t) => {
  const emitted = [];
  let seed = 27;
  let draws = 0;
  let biome = 0;
  const random = t.mock.method(Math, "random", () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    draws++;
    return seed / 0x100000000;
  });
  const fx = createParticleEmitters({
    spawn(...args) {
      emitted.push(args);
      return {};
    },
    lightOf: (color, shift) => `${color}@${shift}`,
    getCamera: () => ({ x: 0, y: 0 }),
    getLighting: () => ({ ambient: [160] }),
    containsTile: () => true,
    biomeAt: () => SURVIVAL_BIOMES[biome],
    onAmbientSpawn() {},
  });
  for (const name of Object.keys(particles.sparks)) {
    fx.sparks(23, 41, "#d4a776", 24, name);
    fx.sparks(43, 21, "#91a875", 12, name, 1, -1);
  }
  for (biome = 0; biome < SURVIVAL_BIOMES.length; biome++) {
    for (let i = 0; i < 24; i++) fx.spawnAmbient();
  }
  random.mock.restore();
  const result = [
    emitted.length,
    draws,
    createHash("sha256").update(JSON.stringify(emitted)).digest("hex"),
  ];
  assert.deepEqual(result, [
    573,
    3615,
    "8cb3b7036693a16a987bd2ee1b311a51de660bd83a429f9cd9f698b5d63034f3",
  ]);
});
