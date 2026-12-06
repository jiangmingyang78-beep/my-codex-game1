import { snowGust } from "@/systems/survival/weatherSystem";
import {
  getWeatherDef,
  type getWeatherModifiers,
} from "@/systems/survival/weatherSystem";

const BLIZZARD_ENTRY_SEC = 2;
function createBlizzardFog(target: number) {
  let displayed: number | undefined;
  let from = 0;
  let elapsed = BLIZZARD_ENTRY_SEC;
  let blizzard = false;
  return {
    sample(baseline: number, nextBlizzard: boolean, dt: number): number {
      if (nextBlizzard && !blizzard && displayed !== undefined) {
        from = displayed;
        elapsed = 0;
      }
      blizzard = nextBlizzard;
      if (!blizzard) displayed = baseline;
      else {
        elapsed = Math.min(BLIZZARD_ENTRY_SEC, elapsed + Math.max(0, dt));
        const mix = elapsed / BLIZZARD_ENTRY_SEC;
        displayed = from + (target - from) * (mix * mix * (3 - 2 * mix));
      }
      return displayed;
    },
    reset(): void {
      displayed = undefined;
      elapsed = BLIZZARD_ENTRY_SEC;
      blizzard = false;
    },
  };
}

const MAX_PARTICLES = 120;
const REDUCED_PARTICLES = 30;
type Shelter = { x: number; y: number; radius: number; strength: number };
type WeatherClock = { seed: number | null; age: number };

export function createWeatherRenderer(ambientScale = () => 1) {
  const edgeBlend = createBlizzardFog(getWeatherDef("blizzard").fogAlpha);
  const pool = Array.from({ length: MAX_PARTICLES }, () => ({
    x: 0,
    y: 0,
    speed: 1,
    drift: 0,
    size: 1,
    opacity: 1,
    landingY: 0,
  }));
  let width = 0;
  let height = 0;
  let kind = "none";
  let context: CanvasRenderingContext2D | null = null;
  let edgeFog: CanvasGradient | null = null;
  let warmGradient: CanvasGradient | null = null;
  let warmX = 0;
  let warmY = 0;
  let warmRadius = 0;

  function reset(particle: (typeof pool)[number], spread: boolean) {
    particle.x = Math.random() * width;
    particle.y = spread ? Math.random() * height : -8;
    particle.speed = 0.55 + Math.random() * 0.9;
    particle.drift = Math.random() * 2 - 1;
    particle.size = Math.random() < 0.68 ? 1 : 2;
    particle.opacity = 0.35 + Math.random() * 0.6;
    if (kind === "rain") {
      particle.landingY = spread
        ? particle.y + Math.random() * (height - particle.y)
        : Math.random() * height;
    }
  }

  function drawParticle(
    ctx: CanvasRenderingContext2D,
    p: (typeof pool)[number],
    windX: number,
    attenuation: number,
  ) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    ctx.globalAlpha = p.opacity * attenuation;
    if (kind === "rain") {
      ctx.fillRect(x, y, 1, 5 + p.size * 2);
      ctx.fillRect(x - 1, y + 5, 1, 3);
    } else if (kind === "blizzard") {
      ctx.fillRect(x, y, 3 + p.size, 1);
      ctx.fillRect(x + 2, y - Math.sign(windX), p.size, 1);
    } else if (kind === "fog") {
      ctx.globalAlpha *= 0.12;
      const span = p.size * 15;
      ctx.fillRect(x - span, y, span * 2, 2);
      ctx.fillRect(x - span + 5, y - 2, span * 2 - 10, 2);
    } else ctx.fillRect(x, y, p.size, p.size);
  }

  return {
    resetFog() {
      edgeBlend.reset();
      edgeFog = null;
      warmGradient = null;
    },
    updateAndDraw(
      ctx: CanvasRenderingContext2D,
      viewWidth: number,
      viewHeight: number,
      dt: number,
      mods: ReturnType<typeof getWeatherModifiers>,
      reducedMotion: boolean,
      onRainImpact?: (x: number, y: number) => void,
      shelter?: Shelter,
      clock?: WeatherClock,
    ) {
      if (width !== viewWidth || height !== viewHeight || context !== ctx) {
        width = viewWidth;
        height = viewHeight;
        context = ctx;
        edgeFog = null;
        warmGradient = null;
        for (const p of pool) reset(p, true);
      }
      if (kind !== mods.particleKind) {
        kind = mods.particleKind;
        for (const p of pool) reset(p, true);
      }

      ctx.save();
      if (mods.tintAlpha > 0) {
        const [r, g, b] = mods.tintColor;
        ctx.globalAlpha = mods.tintAlpha;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, 0, width, height);
      }
      const fogAlpha = edgeBlend.sample(
        mods.fogAlpha,
        mods.weatherId === "blizzard",
        dt,
      );
      if (fogAlpha > 0) {
        if (!edgeFog) {
          edgeFog = ctx.createRadialGradient(
            width / 2,
            height / 2,
            Math.min(width, height) * 0.18,
            width / 2,
            height / 2,
            Math.hypot(width, height) / 2,
          );
          edgeFog.addColorStop(0, "rgba(37, 50, 75, 0)");
          edgeFog.addColorStop(1, "rgba(130, 155, 184, 1)");
        }
        ctx.globalAlpha = fogAlpha;
        ctx.fillStyle = edgeFog;
        ctx.fillRect(0, 0, width, height);
      }
      if (shelter) {
        const { x, y, radius, strength } = shelter;
        if (
          x + radius >= 0 &&
          y + radius >= 0 &&
          x - radius <= width &&
          y - radius <= height
        ) {
          if (
            !warmGradient ||
            x !== warmX ||
            y !== warmY ||
            radius !== warmRadius
          ) {
            warmGradient = ctx.createRadialGradient(
              x,
              y,
              radius * 0.24,
              x,
              y,
              radius,
            );
            warmGradient.addColorStop(0, "rgba(255, 161, 90, 1)");
            warmGradient.addColorStop(1, "rgba(255, 161, 90, 0)");
            warmX = x;
            warmY = y;
            warmRadius = radius;
          }
          ctx.globalAlpha = strength * 0.085;
          ctx.fillStyle = warmGradient;
          ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
      }
      if (kind !== "none") {
        const capacity = reducedMotion ? REDUCED_PARTICLES : MAX_PARTICLES;
        const limit = Math.floor(
          Math.min(capacity, mods.particleCount) *
            (kind === "rain" ? 1 : ambientScale()),
        );
        const snowing = kind === "snow" || kind === "blizzard";
        const shelterSnow = shelter && snowing;
        const radiusSq = shelterSnow ? shelter.radius ** 2 : 0;
        const innerRadiusSq = radiusSq * (4 / 9);
        const frameWind =
          snowing && clock
            ? snowGust(clock.seed ?? 0, clock.age, mods.windX)
            : mods.windX;
        ctx.fillStyle =
          kind === "rain" ? "#c1a9d5" : kind === "fog" ? "#afc5d9" : "#dcecff";
        for (let i = 0; i < limit; i++) {
          const p = pool[i];
          let cover = 0;
          if (shelterSnow) {
            const dx = p.x - shelter.x;
            const dy = p.y - shelter.y;
            const distanceSq = dx * dx + dy * dy;
            if (distanceSq < radiusSq) {
              cover = shelter.strength;
              if (distanceSq > innerRadiusSq) {
                cover *= 3 * (1 - Math.sqrt(distanceSq) / shelter.radius);
              }
            }
          }
          const wind =
            frameWind *
            (1 - 0.55 * cover) *
            (1 + p.drift * (kind === "blizzard" ? 0.16 : 0.08));
          p.x += wind * p.speed * dt;
          p.y += mods.fallSpeed * p.speed * dt;
          if (p.x < -8) p.x += width + 16;
          else if (p.x > width + 8) p.x -= width + 16;
          const rainTip = p.y + 4 + p.size * 2;
          if (
            kind === "rain" &&
            dt > 0 &&
            onRainImpact &&
            i % 3 === 0 &&
            rainTip >= p.landingY
          ) {
            if (p.x >= 0 && p.x < width) onRainImpact(p.x, p.landingY);
            reset(p, false);
          } else if (p.y > height + 8) reset(p, false);
          const attenuation = Math.max(0, 1 - cover * (0.5 + (i % 7) / 6));
          if (attenuation > 0) drawParticle(ctx, p, wind, attenuation);
        }
      }
      ctx.restore();
    },
  };
}
