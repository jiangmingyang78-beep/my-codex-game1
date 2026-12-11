import type Phaser from "phaser";

type Query = WebGLQuery;
interface TimerQuery {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
  QUERY_RESULT_AVAILABLE_EXT: number;
  QUERY_RESULT_EXT: number;
  createQueryEXT(): Query | null;
  beginQueryEXT(target: number, query: Query): void;
  endQueryEXT(target: number): void;
  getQueryObjectEXT(query: Query, parameter: number): boolean | number;
  deleteQueryEXT(query: Query): void;
}

export type InkQualityTier = "high" | "medium" | "low";

export const INK_GPU_THRESHOLDS = {
  downgradeMs: 6.5,
  recoverMs: 4.0,
  downgradeFps: 46,
  recoverFps: 56,
  highToMedFrames: 12,
  medToLowFrames: 24,
  recoverFrames: 90,
} as const;

interface SnowGpuProfile {
  status: "canvas" | "unsupported" | "measuring";
  samplesMs: number[];
  recentGpuMs: number | null;
  inkPostFxCpuMs: number;
  inkPostFxDraws: number;
  discarded: number;
  frames: number;
  renderer?: string;
}

const profiles = new WeakMap<Phaser.Scene, SnowGpuProfile>();
const WARMUP_FRAMES = 96;
const MAX_PENDING = 8;
const MAX_SAMPLES = 240;
const SAMPLE_STRIDE = 4;

export function snowGpuProfile(scene: Phaser.Scene) {
  return profiles.get(scene);
}

export function readGpuFrameMs(scene: Phaser.Scene): number | null {
  return profiles.get(scene)?.recentGpuMs ?? null;
}

export function recordInkPostFxDraw(scene: Phaser.Scene, cpuMs: number): void {
  const p = profiles.get(scene);
  if (!p) return;
  p.inkPostFxDraws++;
  p.inkPostFxCpuMs =
    p.inkPostFxDraws === 1 ? cpuMs : p.inkPostFxCpuMs * 0.85 + cpuMs * 0.15;
}

/** Phaser 3.90 creates a WebGL 1 context. Use its asynchronous timer extension when exposed. */
export function installSnowGpuTimer(scene: Phaser.Scene): void {
  if (profiles.has(scene)) return;
  const renderer = scene.game.renderer;
  const profile: SnowGpuProfile = {
    status: "canvas",
    samplesMs: [],
    recentGpuMs: null,
    inkPostFxCpuMs: 0,
    inkPostFxDraws: 0,
    discarded: 0,
    frames: 0,
  };
  profiles.set(scene, profile);
  if (!("gl" in renderer)) return;
  const gl = renderer.gl;
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  profile.renderer = gl.getParameter(
    debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
  );
  const getTimer = () =>
    gl.getExtension("EXT_disjoint_timer_query") as TimerQuery | null;
  let timer = getTimer();
  profile.status = timer ? "measuring" : "unsupported";
  const pending: Query[] = [];
  const free: Query[] = [];
  let active: Query | null = null;

  const discardPending = () => {
    profile.discarded += pending.length;
    if (timer) {
      for (const query of pending) timer.deleteQueryEXT(query);
      for (const query of free) timer.deleteQueryEXT(query);
    }
    pending.length = free.length = 0;
  };
  const lose = () => {
    timer = null;
    if (active) profile.discarded++;
    active = null;
    profile.recentGpuMs = null;
    discardPending();
  };
  const restore = () => {
    timer = getTimer();
    profile.status = timer ? "measuring" : "unsupported";
    profile.frames = 0;
  };
  const pollAndBegin = () => {
    if (
      !timer ||
      ++profile.frames <= WARMUP_FRAMES ||
      profile.frames % SAMPLE_STRIDE !== 0
    )
      return;
    if (gl.isContextLost() || gl.getParameter(timer.GPU_DISJOINT_EXT)) {
      discardPending();
      return;
    }
    while (
      pending.length &&
      timer.getQueryObjectEXT(pending[0], timer.QUERY_RESULT_AVAILABLE_EXT)
    ) {
      const query = pending.shift()!;
      const nanoseconds = Number(
        timer.getQueryObjectEXT(query, timer.QUERY_RESULT_EXT),
      );
      free.push(query);
      if (!Number.isFinite(nanoseconds) || nanoseconds <= 0)
        profile.discarded++;
      else {
        const ms = nanoseconds / 1e6;
        profile.recentGpuMs = ms;
        if (profile.samplesMs.length < MAX_SAMPLES) profile.samplesMs.push(ms);
      }
    }
    if (pending.length >= MAX_PENDING) return;
    active = free.pop() ?? timer.createQueryEXT();
    if (active) timer.beginQueryEXT(timer.TIME_ELAPSED_EXT, active);
  };
  const end = () => {
    if (!active) return;
    if (timer && !gl.isContextLost()) {
      timer.endQueryEXT(timer.TIME_ELAPSED_EXT);
      pending.push(active);
    } else profile.discarded++;
    active = null;
  };
  const events = scene.game.events;
  events.on("prerender", pollAndBegin).on("postrender", end);
  renderer.on("losewebgl", lose).on("restorewebgl", restore);
  scene.events.once("shutdown", () => {
    events.off("prerender", pollAndBegin).off("postrender", end);
    renderer.off("losewebgl", lose).off("restorewebgl", restore);
    end();
    discardPending();
  });
}

export const INK_RAY_STEPS: Readonly<Record<InkQualityTier, 0 | 16 | 20>> = {
  high: 20,
  medium: 16,
  low: 0,
};

/** S4 shares the GPU sample and hysteresis thresholds used by the S2 passes. */
export class InkMiracleQuality {
  tier: InkQualityTier;
  private overBudget = 0;
  private healthy = 0;

  constructor(
    private readonly preferHigh: boolean,
    private readonly reducedMotion: boolean,
  ) {
    this.tier = reducedMotion ? "low" : preferHigh ? "high" : "medium";
  }

  update(gpuMs: number | null, fps: number): void {
    if (this.reducedMotion) return;
    const t = INK_GPU_THRESHOLDS;
    if (
      (gpuMs !== null && gpuMs > t.downgradeMs) ||
      (fps > 0 && fps < t.downgradeFps)
    ) {
      this.healthy = 0;
      this.overBudget++;
      if (this.tier === "high" && this.overBudget >= t.highToMedFrames) {
        this.tier = "medium";
        this.overBudget = 0;
      } else if (
        this.tier === "medium" &&
        this.overBudget >= t.medToLowFrames
      ) {
        this.tier = "low";
        this.overBudget = 0;
      }
      return;
    }
    this.overBudget = 0;
    if (
      (gpuMs === null || gpuMs < t.recoverMs) &&
      (fps === 0 || fps > t.recoverFps)
    ) {
      if (++this.healthy < t.recoverFrames) return;
      this.healthy = 0;
      if (this.tier === "low") this.tier = "medium";
      else if (this.preferHigh) this.tier = "high";
    } else this.healthy = 0;
  }
}
