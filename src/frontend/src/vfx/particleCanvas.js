import { PT } from "./particlePresets.js";
import { easeOut, lerp } from "./vfxPrimitives.js";

export function canvasParticlePainter(context) {
  let lastTint = -1;
  return {
    rect(x, y, width, height, tint, opacity) {
      if (tint !== lastTint) {
        context.fillStyle = "#" + tint.toString(16).padStart(6, "0");
        lastTint = tint;
      }
      context.globalAlpha = opacity;
      context.fillRect(x, y, width, height);
    },
    sprite(p, x, y, side, opacity) {
      context.globalAlpha = opacity;
      context.drawImage(p.gs, x, y, side, side);
    },
  };
}

function rect(painter, x, y, width, height, tint, opacity) {
  painter.rect(Math.round(x), Math.round(y), width, height, tint, opacity);
}

function sprite(painter, p, x, y, radius, opacity) {
  painter.sprite(p, Math.round(x - radius), Math.round(y - radius), Math.round(radius * 2), opacity);
}

function particleAlpha(p) {
  const t = p.life / p.dur;
  const a = Math.min(1, t * 3.2) * Math.min(1, (1 - t) * 12 + .1);
  return a * a * (3 - 2 * a);
}

export function drawParticles(painter, particles) {
  for (const p of particles) {
    const t = 1 - p.life / p.dur;
    const a = particleAlpha(p);
    if (a <= .02) continue;
    const y = p.y - p.z;
    const s = lerp(p.s0, p.s1, easeOut(t));
    const colors = p.ramp.packed;
    const tint = colors[Math.min(7, (t * 8) | 0)];
    const size = Math.max(1, Math.round(s));
    switch (p.type) {
      case PT.chip:
      case PT.spore:
        rect(painter, p.x, y, p.type === PT.spore ? 1 : size, p.type === PT.spore ? 1 : size, tint, a);
        break;
      case PT.debris:
        if (p.z > 1) rect(painter, p.x, p.y + 1, size, 1, 0x0c1218, a * .35);
        rect(painter, p.x, y, size, size, colors[0], a);
        if (size > 1) rect(painter, p.x, y, 1, 1, 0xfff0d6, a * .55);
        break;
      case PT.streak: {
        const tx = p.x - p.dx * .04;
        const ty = y - (p.dy - p.dz) * .04;
        rect(painter, lerp(tx, p.x, .15), lerp(ty, y, .15), 1, 1, tint, a * .3);
        rect(painter, lerp(tx, p.x, .55), lerp(ty, y, .55), 1, 1, tint, a * .6);
        rect(painter, p.x, y, size, 1, tint, a);
        break;
      }
      case PT.star: {
        const arm = size > 2 ? 2 : 1;
        rect(painter, p.x - arm, y, arm * 2 + 1, 1, tint, a);
        rect(painter, p.x, y - arm, 1, arm * 2 + 1, tint, a);
        if (t < .5) rect(painter, p.x, y, 1, 1, 0xffffff, a * .9);
        break;
      }
      case PT.smoke:
      case PT.puff:
        sprite(painter, p, p.x, y, s * 1.4, a * (p.type === PT.smoke ? .5 : .38));
        break;
      case PT.leaf:
      case PT.petal: {
        const f = (p.rot | 0) & 3;
        if (f === 2) {
          rect(painter, p.x, y, 2, 1, colors[5], a);
          rect(painter, p.x, y + 1, 1, 1, tint, a);
        } else {
          rect(painter, p.x, y, f === 0 ? 2 : 1, f === 1 ? 2 : 1, tint, a);
          if (f === 3) rect(painter, p.x + 1, y + 1, 1, 1, tint, a);
          rect(painter, p.x + 1, y + (f === 0 ? 1 : 0), 1, 1, colors[5], a);
        }
        break;
      }
      case PT.ember: {
        const flicker = a * (.65 + .35 * Math.sin(p.life * 38 + p.seed));
        rect(painter, p.x, y, size, size, tint, flicker);
        rect(painter, p.x - p.dx * .05, y + p.dz * .05, 1, 1, tint, flicker * .35);
        rect(painter, p.x - p.dx * .1, y + p.dz * .1, 1, 1, tint, flicker * .35);
        break;
      }
      case PT.ripple: {
        const r = Math.max(1, s);
        for (let k = 0; k < 14; k++) {
          const ang = k * .4488;
          rect(painter, p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r * .5, 1, 1, tint, a);
        }
        break;
      }
      case PT.flake: {
        const far = p.snowDepth === 1;
        const brightness = far ? .48 : p.snowDepth ? .86 : 1;
        const side = far ? 1 : size;
        const opacity = a * brightness * (.6 + .4 * Math.sin(p.life * 5 + p.seed));
        rect(painter, p.snowDepth ? p.snowDrawX : p.x, p.snowDepth ? p.snowDrawY : y, side, side, tint, opacity);
        break;
      }
      case PT.fly:
        if (Math.sin((p.dur - p.life) * 3 + p.seed) > -.2)
          rect(painter, p.x, y, 1, 1, 0xfff7b8, a);
        break;
      default:
        break;
    }
  }
}

export function drawParticleGlows(painter, particles) {
  for (const p of particles) {
    if (!p.glow) continue;
    const t = 1 - p.life / p.dur;
    const a = particleAlpha(p);
    if (a <= .02) continue;
    let r = Math.max(2.5, lerp(p.s0, p.s1, easeOut(t)) * 2.6);
    let k = p.glow;
    if (p.type === PT.fly || p.type === PT.spore) {
      k *= .55 + .45 * Math.sin((p.dur - p.life) * 3.2 + p.seed);
      r = 5;
    } else if (p.type === PT.ember) {
      k *= .6 + .4 * Math.sin(p.life * 38 + p.seed);
    } else if (p.type === PT.star && p.s0 > 3) {
      r = p.s0 * 2.4 * (1 - t * .4);
    }
    sprite(painter, p, p.x, p.y - p.z, r, a * k * .8);
  }
}

export function drawImpactRings(painter, impactRings) {
  for (const ring of impactRings) {
    const k = ring.age / .28;
    const fade = 1 - k;
    const radius = 4 + easeOut(k) * (11 + ring.power * 17);
    for (let pass = 0; pass < 2; pass++) {
      const r = radius - pass * 3.5;
      if (r < 2) continue;
      const alpha = (pass ? .45 : 1) * fade * fade;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + pass * .2;
        const edge = r + i % 2 * 1.4;
        const x = ring.x + Math.cos(a) * edge;
        const y = ring.y + Math.sin(a) * edge * .72;
        rect(painter, x, y, i % 2 || pass ? 1 : 2, 1 + (i % 4 === 0 && !pass), ring.tint, alpha);
        if (ring.age < .05 && i % 4 === 0) rect(painter, x, y, 1, 1, 0xfff3cd, alpha);
      }
    }
  }
}
