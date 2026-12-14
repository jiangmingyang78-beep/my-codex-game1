import particleData from "../data/survivalParticles.json";
import { SURVIVAL_BIOMES as biomes } from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";

const PT = particleData.types;
const rr = (a, b) => a + Math.random() * (b - a);
const fullAim = () => rr(0, 6.283);

const resolveNum = (v, i) => {
  if (typeof v === "number") return v;
  if (!Array.isArray(v)) return 0;
  if (v.length === 2 && typeof v[0] === "number") return rr(v[0], v[1]);
  if (v[0] === "$mod") return i % v[1] ? v[3] : v[2];
  return v[0] === "$chance" ? (Math.random() < v[1] ? v[2] : v[3]) : 0;
};

const resolveColor = (v, i, c, lightOf, primary) => {
  if (typeof v === "string") return (v === "$c0" ? primary : c[v]) ?? v;
  if (v[0] === "$shift")
    return lightOf(resolveColor(v[1], i, c, lightOf, primary), v[2]);
  if (v[0] === "$mod")
    return resolveColor(i % v[1] ? v[3] : v[2], i, c, lightOf, primary);
  if (v[0] === "$chance")
    return resolveColor(
      Math.random() < v[1] ? v[2] : v[3],
      i,
      c,
      lightOf,
      primary,
    );
  if (v[0] === "$roll")
    return resolveColor(c.roll < v[1] ? v[2] : v[3], i, c, lightOf, primary);
  if (v[0] === "$pick") return c[v[1]][(Math.random() * c[v[1]].length) | 0];
  return v;
};

export function createParticleEmitters({
  spawn,
  lightOf,
  getCamera,
  getLighting,
  containsTile,
  biomeAt,
  onAmbientSpawn,
}) {
  function emitSpec(spec, baseX, baseY, i, colors, aimFn) {
    const a = aimFn ? aimFn() : 0;
    const sp = spec.sp !== undefined ? resolveNum(spec.sp, i) : 0;
    const c0 = resolveColor(spec.c0, i, colors, lightOf);
    const c1 = resolveColor(spec.c1, i, colors, lightOf, c0);
    const dx =
      spec.dx !== undefined
        ? resolveNum(spec.dx, i)
        : aimFn
          ? Math.cos(a) * (spec.spX ?? sp)
          : 0;
    const dy =
      spec.dy !== undefined
        ? resolveNum(spec.dy, i)
        : aimFn
          ? Math.sin(a) * (spec.spY ?? sp * (spec.dyScale ?? 1))
          : 0;
    return spawn(
      PT[spec.type] ?? spec.type,
      baseX + resolveNum(spec.xOff ?? 0, i),
      baseY + resolveNum(spec.yOff ?? 0, i),
      resolveNum(spec.z ?? 0, i),
      dx,
      dy,
      resolveNum(spec.dz ?? 0, i),
      resolveNum(spec.life, i),
      c0,
      c1,
      resolveNum(spec.s0, i),
      resolveNum(spec.s1, i),
      spec.grav,
      spec.drag,
      spec.bounce,
      spec.glow,
    );
  }

  function leafBurst(x, y, n, palette = ["#5f9a58", "#8cb561", "#3f7a50"]) {
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.283);
      const sp = rr(6, 26);
      const c0 = palette[i % palette.length];
      spawn(
        PT.leaf,
        x + rr(-5, 5),
        y + rr(-2, 3),
        rr(10, 22),
        Math.cos(a) * sp,
        Math.sin(a) * sp * 0.5,
        rr(4, 16),
        rr(0.9, 1.6),
        c0,
        lightOf(c0, -0.35),
        2,
        2,
        26,
        1.6,
      );
    }
  }

  function smokePuff(x, y, size = 5, life = 1.5) {
    spawn(
      PT.smoke,
      x + rr(-1.5, 1.5),
      y,
      rr(2, 6),
      rr(-3, 3),
      0,
      rr(9, 17),
      life * rr(0.8, 1.2),
      "#a9a39b",
      "#6f6a66",
      size * 0.45,
      size,
      0,
      1.5,
    );
  }

  function sparks(x, y, color, n, kind = "magic", dx = 0, dy = 0) {
    const count = Math.min(n, 48);
    const directed = dx !== 0 || dy !== 0;
    const heading = directed ? Math.atan2(dy, dx) : 0;
    const aim = () =>
      directed ? heading + (Math.random() - 0.5) * 1.7 : Math.random() * 6.2832;
    const a0 = kind === "dust" ? aim() : 0;
    const aimModes = {
      aim,
      dust: () => (directed ? a0 + rr(-0.5, 0.5) : aim()),
      full: fullAim,
    };
    const colors = {
      $color: color,
      $bright: lightOf(color, 0.55),
      $deep: lightOf(color, -0.55),
    };
    const preset = particleData.sparks[kind] ?? particleData.sparks.magic;
    for (const layer of preset.layers) {
      if (layer.minCount && count < layer.minCount) continue;
      const reps = layer.count === "$count" ? count : (layer.count ?? 1);
      for (let i = 0; i < reps; i++) {
        emitSpec(layer, x, y, i, colors, aimModes[layer.aim]);
      }
    }
    if (preset.leafIfColor && color === preset.leafIfColor) {
      leafBurst(x, y - 8, Math.min(5, 3 + (count > 12 ? 2 : 0)));
    }
    if (preset.smokeChance && Math.random() < preset.smokeChance) {
      smokePuff(x, y - 2, 4, 1.2);
    }
  }

  function spawnAmbient() {
    const camera = getCamera();
    const x = camera.x + rr(-20, 404);
    const y = camera.y + rr(-20, 244);
    const tx = Math.floor(x / SIZE);
    const ty = Math.floor(y / SIZE);
    if (!containsTile(tx, ty)) return;
    const biome = biomeAt(tx, ty);
    const bi = biome ? biomes.indexOf(biome) : 0;
    const roll = Math.random();
    const dark = getLighting().ambient[0] < 172;
    const key =
      bi === 4
        ? "snow"
        : bi === 6 || bi === 3
          ? roll < 0.5
            ? bi === 6
              ? "sandStreak"
              : "ashStreak"
            : bi === 3
              ? "ashFlake"
              : "sandFlake"
          : dark && roll < 0.55
            ? "firefly"
            : bi === 8
              ? "spore"
              : bi === 7 && roll < 0.6
                ? "petal"
                : roll < 0.62
                  ? "leaf"
                  : "pollen";
    const palettes = particleData.leafPalettes;
    const palette =
      bi === 5
        ? palettes.pine
        : bi === 0 || bi === 7
          ? palettes.meadow
          : palettes.forest;
    const p = emitSpec(particleData.ambient[key], x, y, 0, { roll, palette });
    if (p) {
      p.amb = 1;
      onAmbientSpawn();
    }
  }

  return { leafBurst, smokePuff, sparks, spawnAmbient };
}
