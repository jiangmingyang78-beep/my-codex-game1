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

interface SnowGpuProfile {
  status: "canvas" | "unsupported" | "measuring";
  samplesMs: number[];
  discarded: number;
  frames: number;
  renderer?: string;
}

const profiles = new WeakMap<Phaser.Scene, SnowGpuProfile>();
const WARMUP_FRAMES = 96;
const MAX_PENDING = 8;
const MAX_SAMPLES = 240;

export function snowGpuProfile(scene: Phaser.Scene) {
  return profiles.get(scene);
}

/** Phaser 3.90 creates a WebGL 1 context. Use its asynchronous timer extension when exposed. */
export function installSnowGpuTimer(scene: Phaser.Scene): void {
  const renderer = scene.game.renderer;
  const profile: SnowGpuProfile = {
    status: "canvas",
    samplesMs: [],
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
  const timer = gl.getExtension(
    "EXT_disjoint_timer_query",
  ) as TimerQuery | null;
  if (!timer) {
    profile.status = "unsupported";
    return;
  }
  profile.status = "measuring";
  const pending: Query[] = [];
  let active: Query | null = null;

  const discardPending = () => {
    profile.discarded += pending.length;
    for (const query of pending) timer.deleteQueryEXT(query);
    pending.length = 0;
  };
  const pollAndBegin = () => {
    if (++profile.frames <= WARMUP_FRAMES) return;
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
      timer.deleteQueryEXT(query);
      if (!Number.isFinite(nanoseconds) || nanoseconds <= 0)
        profile.discarded++;
      else if (profile.samplesMs.length < MAX_SAMPLES)
        profile.samplesMs.push(nanoseconds / 1e6);
    }
    if (
      pending.length >= MAX_PENDING ||
      profile.samplesMs.length + pending.length >= MAX_SAMPLES
    )
      return;
    active = timer.createQueryEXT();
    if (active) timer.beginQueryEXT(timer.TIME_ELAPSED_EXT, active);
  };
  const end = () => {
    if (!active) return;
    if (!gl.isContextLost()) {
      timer.endQueryEXT(timer.TIME_ELAPSED_EXT);
      pending.push(active);
    } else profile.discarded++;
    active = null;
  };
  const events = scene.game.events;
  events.on("prerender", pollAndBegin).on("postrender", end);
  scene.events.once("shutdown", () => {
    events.off("prerender", pollAndBegin).off("postrender", end);
    end();
    discardPending();
  });
}
