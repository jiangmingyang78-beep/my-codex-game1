import type { InkStage } from "@/features/ink/sim/inkAbilityConfig";
import {
  INK_RAY_STEPS,
  type InkQualityTier,
} from "../../../../game/dev/snowGpuTimer";
import {
  MINERAL_PALETTE,
  mineralPaletteFor,
} from "../lighting/inkMineralPalette";
import type { InkPostFxInputs } from "../lighting/inkPostFxInputs";

const miracles = {
  dawn: {
    sec: 1.24,
    shatter: 1,
    rays: 1.72,
    vermilion: 0.26,
    gilded: true,
    sky: true,
  },
  eclipse: {
    sec: 1.24,
    shatter: 1,
    rays: 1.63,
    vermilion: 0.86,
    gilded: true,
    sky: false,
  },
  weather: {
    sec: 0.78,
    shatter: 0.88,
    rays: 0,
    vermilion: 0.33,
    gilded: false,
    sky: true,
  },
  rift: {
    sec: 0.62,
    shatter: 0.94,
    rays: 0,
    vermilion: 0.88,
    gilded: false,
    sky: false,
  },
  backlash: {
    sec: 0.68,
    shatter: 0.91,
    rays: 0,
    vermilion: 0.68,
    gilded: false,
    sky: false,
  },
} as const;
type MiracleKind = keyof typeof miracles;
type Miracle = (typeof miracles)[MiracleKind];

export function reshapeMiracle(
  payload: Record<string, unknown>,
  day: boolean,
): MiracleKind | undefined {
  if (payload.phaseFlipped === true || payload.weatherCleared === true)
    return day ? "dawn" : "eclipse";
  if (payload.weatherChanged === true) return "weather";
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
function smooth(t: number): number {
  const p = clamp01(t);
  return p * p * (3 - 2 * p);
}

export function inkShatterDecay(elapsed: number, duration: number): number {
  return clamp01(elapsed / duration);
}

export function inkRayStrength(progress: number, peak: number): number {
  return (
    peak * smooth(progress / 0.16) * (1 - smooth((progress - 0.23) / 0.77))
  );
}

const FADE_SEC = 0.22;

export class InkPaletteBlend {
  from: number = MINERAL_PALETTE.natural;
  to: number = MINERAL_PALETTE.natural;
  private time = FADE_SEC;
  private initialized = false;

  get blend(): number {
    return smooth(this.time / FADE_SEC);
  }

  update(target: number, dt: number): void {
    if (!this.initialized) {
      this.initialized = true;
      this.from = this.to = target;
      this.time = FADE_SEC;
      return;
    }
    if (target === this.from && target !== this.to) {
      this.from = this.to;
      this.to = target;
      this.time = FADE_SEC - this.time;
    }
    let remaining = dt;
    if (this.time < FADE_SEC && this.to !== target) {
      // Finish the active pair before choosing a third ramp.
      const spent = Math.min(FADE_SEC - this.time, dt);
      this.time += spent;
      remaining -= spent;
    }
    if (this.time >= FADE_SEC && this.to !== target) {
      this.from = this.to;
      this.to = target;
      this.time = 0;
    }
    this.time = Math.min(FADE_SEC, this.time + remaining);
  }
}

/** Visual-only state. No events or visual timers enter the run archive. */
export class InkMiracleState {
  private profile: Miracle | null = null;
  private elapsed = 0;
  private x = 0;
  private y = 0;
  private seed = 0;
  private readonly palette = new InkPaletteBlend();

  get active(): boolean {
    return this.profile !== null;
  }

  burst(kind: MiracleKind, x: number, y: number): void {
    this.profile = miracles[kind];
    this.elapsed = 0;
    this.x = x;
    this.y = y;
    this.seed = (this.seed + 17) % 59;
  }

  advance(sec: number): void {
    if (!this.profile) return;
    this.elapsed += sec;
    if (this.elapsed >= this.profile.sec) this.profile = null;
  }

  sync(
    inputs: InkPostFxInputs,
    dt: number,
    stage: InkStage,
    weather: string,
    tier: InkQualityTier,
    reducedMotion: boolean,
    lantern: Readonly<{ x: number; y: number }>,
    lanternLit: boolean,
  ): void {
    const profile = this.profile;
    const progress = profile ? inkShatterDecay(this.elapsed, profile.sec) : 1;
    this.palette.update(
      mineralPaletteFor(stage, weather, !!profile?.gilded && progress < 0.67),
      dt,
    );
    inputs.paletteFrom = this.palette.from;
    inputs.paletteTo = this.palette.to;
    inputs.paletteBlend = this.palette.blend;
    inputs.shatterDecay = progress;
    inputs.shatterStrength =
      profile && !reducedMotion
        ? profile.shatter * (1 - smooth((progress - 0.56) / 0.44))
        : 0;
    inputs.rayStrength =
      profile && !reducedMotion && tier !== "low"
        ? inkRayStrength(progress, profile.rays)
        : 0;
    if (!profile) return;
    inputs.shatterX = this.x;
    inputs.shatterY = this.y;
    inputs.shatterSeed = this.seed;
    inputs.shatterOffset = tier === "low" ? 1 : 3;
    inputs.shatterDetail = tier === "high";
    inputs.miracleVermilion = profile.vermilion;
    inputs.raySteps = INK_RAY_STEPS[tier];
    inputs.rayFromSky = profile.sky || !lanternLit;
    inputs.rayX = inputs.rayFromSky ? this.x : lantern.x;
    inputs.rayY = inputs.rayFromSky ? this.y : lantern.y;
  }
}
