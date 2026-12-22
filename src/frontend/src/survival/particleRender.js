import particleData from "../data/survivalParticles.json";
import { lerp } from "../systems/survival/survivalNoise.ts";
import { mixColor, parseColor } from "./colorAndPixelArt.js";
import { easeOut } from "./config.js";

const { types: PT, leafFrames, glowStops, softStops } = particleData;

function particleAlpha(t) {
  const a = Math.min(1, t * 3.2) * Math.min(1, (1 - t) * 12 + 0.1);
  return a * a * (3 - 2 * a);
}

export function createParticleRenderer({ ctx, rect, getState }) {
  const rampCache = new Map();
  const glowCache = new Map();
  const softCache = new Map();

  const colorRamp = (c0, c1) => {
    const key = `${c0}|${c1}`;
    const existing = rampCache.get(key);
    if (existing) return existing;
    const a = parseColor(c0);
    const b = parseColor(c1);
    const ramp = Array.from({ length: 8 }, (_, i) => {
      const m = mixColor(a, b, i / 7);
      return `rgb(${Math.round(m[0])},${Math.round(m[1])},${Math.round(m[2])})`;
    });
    rampCache.set(key, ramp);
    return ramp;
  };

  const radialSprite = (cache, color, size, stops) => {
    const existing = cache.get(color);
    if (existing) return existing;
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    const [r, gr, b] = parseColor(color).map(Math.round);
    const h = size / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    for (const [o, a] of stops)
      grad.addColorStop(o, `rgba(${r},${gr},${b},${a})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    cache.set(color, sprite);
    return sprite;
  };

  const glowSprite = (color) => radialSprite(glowCache, color, 32, glowStops);
  const softSprite = (color) => radialSprite(softCache, color, 24, softStops);

  const drawLeaf = (p, y, color) => {
    for (const [sec, dx, dy, w, h] of leafFrames[(p.rot | 0) & 3]) {
      rect(sec ? p.ramp[5] : color, p.x + dx, y + dy, w, h);
    }
  };

  const drawCloud = (p, y, s, a) => {
    ctx.globalAlpha = a * (p.type === PT.smoke ? 0.5 : 0.38);
    const r = s * 1.4;
    ctx.drawImage(
      p.gs,
      Math.round(p.x - r),
      Math.round(y - r),
      Math.round(r * 2),
      Math.round(r * 2),
    );
  };

  const SHAPE_DRAWERS = {
    [PT.chip]: (p, y, color, size) => rect(color, p.x, y, size, size),
    [PT.debris]: (p, y, _c, size, _s, _t, a) => {
      if (p.z > 1) {
        ctx.globalAlpha = a * 0.35;
        rect("#0c1218", p.x, p.y + 1, size, 1);
        ctx.globalAlpha = a;
      }
      rect(p.ramp[0], p.x, y, size, size);
      if (size > 1) {
        ctx.globalAlpha = a * 0.55;
        rect("#fff0d6", p.x, y, 1, 1);
      }
    },
    [PT.streak]: (p, y, color, size, _s, _t, a) => {
      const tx = p.x - p.dx * 0.04;
      const ty = y - (p.dy - p.dz) * 0.04;
      ctx.globalAlpha = a * 0.3;
      rect(color, lerp(tx, p.x, 0.15), lerp(ty, y, 0.15), 1, 1);
      ctx.globalAlpha = a * 0.6;
      rect(color, lerp(tx, p.x, 0.55), lerp(ty, y, 0.55), 1, 1);
      ctx.globalAlpha = a;
      rect(color, p.x, y, size, 1);
    },
    [PT.star]: (p, y, color, size, _s, t, a) => {
      const arm = size > 2 ? 2 : 1;
      rect(color, p.x - arm, y, arm * 2 + 1, 1);
      rect(color, p.x, y - arm, 1, arm * 2 + 1);
      if (t < 0.5) {
        ctx.globalAlpha = a * 0.9;
        rect("#ffffff", p.x, y, 1, 1);
      }
    },
    [PT.smoke]: (p, y, _c, _size, s, _t, a) => drawCloud(p, y, s, a),
    [PT.puff]: (p, y, _c, _size, s, _t, a) => drawCloud(p, y, s, a),
    [PT.leaf]: (p, y, color) => drawLeaf(p, y, color),
    [PT.petal]: (p, y, color) => drawLeaf(p, y, color),
    [PT.ember]: (p, y, color, size, _s, _t, a) => {
      const flick = 0.65 + 0.35 * Math.sin(p.life * 38 + p.seed);
      ctx.globalAlpha = a * flick;
      rect(color, p.x, y, size, size);
      ctx.globalAlpha = a * 0.35 * flick;
      rect(color, p.x - p.dx * 0.05, y + p.dz * 0.05, 1, 1);
      rect(color, p.x - p.dx * 0.1, y + p.dz * 0.1, 1, 1);
    },
    // The legacy mixed-ground step emits a pair of expanding particles.
    [PT.ripple]: (p, y, color, _size, s) => {
      const side = p.s1 > 5 ? 1 : -1;
      const reduced = getState?.().reducedMotion;
      const x = p.x + side * (reduced ? 2 : Math.round(s * 0.7));
      const lift = reduced
        ? 0
        : Math.round(3 * Math.sin((Math.PI * p.life) / p.dur));
      rect(color, x, y - lift, 2, 1);
      rect("#e5faff", x + side, y - lift - 1, 1, 1);
    },
    [PT.flake]: (p, y, color, size, _s, _t, a) => {
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(p.life * 5 + p.seed));
      rect(color, p.x, y, size, size);
    },
    [PT.fly]: (p, y) => {
      if (Math.sin((p.dur - p.life) * 3 + p.seed) > -0.2) {
        rect("#fff7b8", p.x, y, 1, 1);
      }
    },
    [PT.spore]: (p, y, color) => rect(color, p.x, y, 1, 1),
  };

  function drawParticleGlows(particles) {
    let drawing = false;
    for (const p of particles) {
      if (!p.glow || !p.gs) continue;
      const life = p.life / p.dur;
      const t = 1 - life;
      const a = particleAlpha(life);
      if (a <= 0.02) continue;
      if (!drawing) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.globalCompositeOperation = "lighter";
        drawing = true;
      }
      let r;
      let k = p.glow;
      if (p.type === PT.fly || p.type === PT.spore) {
        k *= 0.55 + 0.45 * Math.sin((p.dur - p.life) * 3.2 + p.seed);
        r = 5;
      } else if (p.type === PT.star && p.s0 > 3) {
        r = p.s0 * 2.4 * (1 - t * 0.4);
      } else {
        r = Math.max(2.5, lerp(p.s0, p.s1, easeOut(t)) * 2.6);
        if (p.type === PT.ember) {
          k *= 0.6 + 0.4 * Math.sin(p.life * 38 + p.seed);
        }
      }
      ctx.globalAlpha = a * k * 0.8;
      ctx.drawImage(
        p.gs,
        Math.round(p.x - r),
        Math.round(p.y - p.z - r),
        Math.round(r * 2),
        Math.round(r * 2),
      );
    }
    if (drawing) ctx.restore();
  }

  function drawParticles(particles, highlights = false) {
    if (highlights) {
      drawParticleGlows(particles);
      return;
    }
    ctx.imageSmoothingEnabled = true;
    for (const p of particles) {
      const life = p.life / p.dur;
      const t = 1 - life;
      const a = particleAlpha(life);
      const y = p.y - p.z;
      if (a <= 0.02) continue;
      const s = lerp(p.s0, p.s1, easeOut(t));
      const color = p.ramp[Math.min(7, (t * 8) | 0)];
      const size = Math.max(1, Math.round(s));
      ctx.globalAlpha = a;
      SHAPE_DRAWERS[p.type]?.(p, y, color, size, s, t, a);
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
  }

  const spriteFor = (type, c0, glow) =>
    type === PT.smoke || type === PT.puff
      ? softSprite(c0)
      : glow > 0 || type === PT.spore
        ? glowSprite(c0)
        : null;

  return {
    colorRamp,
    spriteFor,
    drawParticles,
    drawParticleGlows,
  };
}
