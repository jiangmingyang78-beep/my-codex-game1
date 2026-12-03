import particleData from "../data/survivalParticles.json";
import { shiftColor, toHex } from "./colorAndPixelArt.js";
import { easeOut } from "./config.js";
import { createParticleEmitters } from "./particleEmitters.js";
import { createParticleRenderer } from "./particleRender.js";

const PARTICLE_CAP = 600;
const AMBIENT_MAX = 150;
const steer = (v, target, rate, dt) =>
  v + (target - v) * Math.min(1, dt * rate);

export const PT = particleData.types;
export const lightOf = (color, amt = 0.45) => toHex(shiftColor(color, amt));

export function createSurvivalParticles(deps) {
  const { ctx, rect, mode, getState, getCamera, getTick, foliageAround } = deps;
  const ambientScale = deps.ambientScale ?? (() => 1);
  const observeSpawn = deps.observeSpawn;
  const particles = [];
  const particleFree = [];
  const renderer = createParticleRenderer({ ctx, rect });
  let evictCursor = 0;
  let ambientCount = 0;
  let ambientAcc = 0;

  function spawn(
    type,
    x,
    y,
    z,
    dx,
    dy,
    dz,
    life,
    c0,
    c1,
    s0,
    s1,
    grav = 0,
    drag = 2,
    bounce = 0,
    glow = 0,
  ) {
    let p = particles.length < PARTICLE_CAP ? particleFree.pop() || {} : null;
    let replaced;
    if (p) {
      particles.push(p);
    } else {
      evictCursor = (evictCursor + 7) % particles.length;
      let best = evictCursor;
      for (let i = 1; i < 8; i++) {
        const k = (evictCursor + i) % particles.length;
        if (particles[k].life < particles[best].life) best = k;
      }
      p = particles[best];
      replaced = p.type;
      if (p.amb) ambientCount--;
    }
    p.type = type;
    p.x = x;
    p.y = y;
    p.z = z;
    p.dx = dx;
    p.dy = dy;
    p.dz = dz;
    p.life = life;
    p.dur = life;
    p.s0 = s0;
    p.s1 = s1;
    p.grav = grav;
    p.drag = drag;
    p.bounce = bounce;
    p.glow = glow;
    p.amb = 0;
    p.ramp = renderer.colorRamp(c0, c1);
    p.gs = renderer.spriteFor(type, c0, glow);
    p.seed = Math.random() * 6.283;
    p.rot = Math.random() * 4;
    observeSpawn?.(particles.length, replaced);
    return p;
  }

  const { spawnAmbient, ...emitterApi } = createParticleEmitters({
    ...deps,
    spawn,
    lightOf,
    onAmbientSpawn: () => {
      ambientCount++;
    },
  });

  function pushFoliageByActors(dt) {
    const { player, enemies, wildlife } = getState();
    if (!player) return;
    const groups = [
      [[player], undefined],
      [enemies, 13],
      [mode === "survival" ? wildlife : null, 11],
    ];
    for (const [list, r] of groups) {
      for (const a of list ?? []) {
        if (
          a !== player &&
          (Math.abs(a.x - player.x) > 230 || Math.abs(a.y - player.y) > 150)
        )
          continue;
        const v =
          a._px === undefined ? 0 : Math.hypot(a.x - a._px, a.y - a._py) / dt;
        a._px = a.x;
        a._py = a.y;
        if (v > 4) foliageAround(a.x, a.y, v, dt, r);
      }
    }
  }

  const windAt = (x, y) =>
    Math.sin(getTick() * 1.1 + x * 0.012 + y * 0.009) * 0.55 +
    Math.sin(getTick() * 0.37 + x * 0.004) * 0.45;

  function pushParticles(x, y, power, radius) {
    for (const p of particles) {
      if (p.type === PT.ripple) continue;
      const dx = p.x - x;
      const dy = p.y - p.z - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.1) {
        const f = easeOut(1 - d / radius) * power * 150;
        p.dx += (dx / d) * f;
        p.dy += (dy / d) * f * 0.7;
        p.dz += f * 0.22;
      }
    }
  }

  const windX = (p, age, f, amp, w, rate, dt) => {
    p.dx = steer(
      p.dx,
      Math.sin(age * f + p.seed) * amp + windAt(p.x, p.y) * w,
      rate,
      dt,
    );
  };
  const STEP_UPDATERS = {
    [PT.leaf]: (p, age, dt) => {
      windX(p, age, 4.2, 20, 16, 2.4, dt);
      p.dy = steer(p.dy, Math.cos(age * 3.1 + p.seed) * 5, 2, dt);
      p.dz = steer(p.dz, -(p.amb ? 9 : 16), 2.2, dt);
      p.rot += dt * 5;
    },
    [PT.flake]: (p, age, dt) => {
      windX(p, age, 2.2, 7, 7, 1.6, dt);
      p.rot += dt * 3;
    },
    [PT.fly]: (p, age, dt) => {
      const s = p.seed;
      p.dx = steer(p.dx, Math.sin(age * 1.3 + s) * 9, 1.6, dt);
      p.dy = steer(p.dy, Math.cos(age * 1.7 + s * 2) * 6, 1.6, dt);
      p.dz = steer(
        p.dz,
        p.type === PT.spore ? 5 : Math.sin(age * 2.1 + s) * 5,
        1.8,
        dt,
      );
    },
    [PT.smoke]: (p, _a, dt) => {
      p.dx = steer(p.dx, windAt(p.x, p.y) * 8, 1.2, dt);
    },
    [PT.ember]: (p, age, dt) => {
      p.dx += Math.sin(age * 7 + p.seed) * 18 * dt;
    },
  };
  STEP_UPDATERS[PT.petal] = STEP_UPDATERS[PT.leaf];
  STEP_UPDATERS[PT.spore] = STEP_UPDATERS[PT.fly];

  function stepParticles(dt) {
    const c = getCamera();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      const oob =
        p.x < c.x - 80 || p.x > c.x + 464 || p.y < c.y - 90 || p.y > c.y + 300;
      if (p.life <= 0 || (p.amb && oob)) {
        recycleAt(i);
        continue;
      }
      STEP_UPDATERS[p.type]?.(p, p.dur - p.life, dt);
      const drag = Math.exp(-p.drag * dt);
      p.dx *= drag;
      p.dy *= drag;
      p.dz -= p.grav * dt;
      p.x += p.dx * dt;
      p.y += p.dy * dt;
      p.z += p.dz * dt;
      if (p.z < 0) {
        p.z = 0;
        if (p.bounce > 0 && p.dz < -16) {
          p.dz = -p.dz * p.bounce;
          p.dx *= 0.74;
          p.dy *= 0.74;
        } else {
          p.dz = 0;
          const isLeaf = p.type === PT.leaf || p.type === PT.petal;
          if (p.type === PT.debris || isLeaf) {
            const damp = p.type === PT.debris ? Math.exp(-6 * dt) : 0.9;
            p.dx *= damp;
            p.dy *= damp;
            if (isLeaf && p.life > 1.6) p.life = 1.6;
          }
        }
      }
    }
  }

  function recycleAt(index) {
    const particle = particles[index];
    if (particle.amb) ambientCount--;
    const tail = particles.pop();
    if (tail !== particle) particles[index] = tail;
    particleFree.push(particle);
  }

  return {
    spawn,
    ...emitterApi,
    pushFoliageByActors,
    windAt,
    pushParticles,
    ambientTick(dt) {
      const scale = ambientScale();
      const limit = Math.floor(AMBIENT_MAX * scale);
      for (let i = particles.length - 1; ambientCount > limit && i >= 0; i--)
        if (particles[i].amb) recycleAt(i);
      ambientAcc += dt * 26 * scale;
      while (ambientAcc >= 1) {
        ambientAcc--;
        if (ambientCount < limit) spawnAmbient();
      }
    },
    stepParticles,
    drawParticles: (highlights = false) =>
      renderer.drawParticles(particles, highlights),
    drawParticleGlows: () => renderer.drawParticleGlows(particles),
    clearParticles: () => {
      particles.length = 0;
      ambientCount = 0;
    },
  };
}
