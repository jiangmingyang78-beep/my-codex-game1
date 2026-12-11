import {
  type ShaderSource,
  disposeWarmedShaders,
  drawWarmPixel,
  linkUnverified,
  parallelShaderCompile,
  rememberShader,
} from "@/render/lighting/shaderPrewarm";
import Phaser from "phaser";
import { INK_POSTFX_KEY, InkWorldPostFX } from "./InkWorldPostFX";
import { INK_BACKLASH_STEP } from "./inkBacklashShaders";
import { INK_FLUID_STEP_FRAG, INK_FLUID_VERT } from "./inkFluidShaders";
import {
  INK_JFA_SEED_FRAG,
  INK_JFA_STEP_FRAG,
  INK_RADIANCE_CASCADE_FRAG,
  INK_SDF_FINAL_FRAG,
} from "./inkRadianceShaders";

type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;
type Warmup = { canceled: boolean; ready: boolean; pipeline?: InkWorldPostFX };
const warmups = new WeakMap<Renderer, Warmup>();
const rawShaders: ShaderSource[] = [
  INK_FLUID_STEP_FRAG,
  INK_JFA_SEED_FRAG,
  INK_JFA_STEP_FRAG,
  INK_SDF_FINAL_FRAG,
  INK_RADIANCE_CASCADE_FRAG,
  INK_BACKLASH_STEP,
].map((fragment) => [INK_FLUID_VERT, fragment]);

function idle(action: () => void) {
  if (typeof requestIdleCallback === "function")
    requestIdleCallback(action, { timeout: 80 });
  else setTimeout(action, 0);
}

function begin(
  renderer: Renderer,
  game: Phaser.Game,
  pipeline?: InkWorldPostFX,
) {
  const { gl, pipelines } = renderer;
  const state: Warmup = { canceled: false, ready: false, pipeline };
  const pending = new Map<ShaderSource, WebGLProgram>();
  warmups.set(renderer, state);
  const extension = parallelShaderCompile(gl);
  let next = 0;
  let drewPipelines = false;

  function draw(program: WebGLProgram | null) {
    if (!program) return;
    pipelines.clear();
    try {
      drawWarmPixel(gl, program);
    } finally {
      pipelines.rebind();
    }
  }

  function poll() {
    if (state.canceled || gl.isContextLost()) return;
    if (game.isPaused) {
      game.events.once(Phaser.Core.Events.RESUME, schedule);
      return;
    }
    if (!state.pipeline) {
      pipelines.addPostPipeline(INK_POSTFX_KEY, InkWorldPostFX);
      const pipe = new InkWorldPostFX(game);
      pipe.bootFX();
      const [steady, cinematic] = pipe.shaders;
      pipe.set4f("uStages", 4, 4, 2, 0, steady);
      pipe.set4f("uStages", 4, 3, 0.3, 0, cinematic);
      pipe.set4f("uEclipseParams", 0.5, 0.5, 0.4, 0.3, cinematic);
      pipe.set4f("uShatter", 1, 0.2, 3, 1, cinematic);
      pipe.set4f("uMiracleRays", 0.6, 16, 0.5, 0, cinematic);
      state.pipeline = pipe;
    }
    if (!drewPipelines) {
      drewPipelines = true;
      for (const shader of state.pipeline.shaders)
        draw(shader.program.webGLProgram);
      const lights = pipelines.get("Light2D");
      for (const shader of lights?.shaders ?? [])
        draw(shader.program.webGLProgram);
    }

    if (next < rawShaders.length) {
      do {
        const source = rawShaders[next++];
        const program = linkUnverified(gl, source);
        if (program) pending.set(source, program);
      } while (extension && next < rawShaders.length);
    }

    for (const [source, program] of pending) {
      if (
        extension &&
        !gl.getProgramParameter(program, extension.COMPLETION_STATUS_KHR)
      )
        continue;
      pending.delete(source);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
      } else {
        draw(program);
        rememberShader(gl, source, program);
      }
      break;
    }
    if (next < rawShaders.length || pending.size) schedule();
    else {
      state.pipeline.rawPassesReady = true;
      state.ready = true;
      performance.mark("adventure-shaders-ready");
    }
  }

  function schedule() {
    idle(poll);
  }

  schedule();
  return (keepPipeline = false) => {
    state.canceled = true;
    game.events.off(Phaser.Core.Events.RESUME, schedule);
    for (const program of pending.values()) gl.deleteProgram(program);
    pending.clear();
    disposeWarmedShaders(gl);
    if (!keepPipeline) state.pipeline?.destroy();
    warmups.delete(renderer);
  };
}

export function prewarmAdventureShaders(game: Phaser.Game) {
  const renderer = game.renderer;
  if (
    !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) ||
    warmups.has(renderer)
  )
    return;
  let dispose = begin(renderer, game);
  let retained: InkWorldPostFX | undefined;
  const lose = () => {
    retained = warmups.get(renderer)?.pipeline;
    retained?.contextLost();
    dispose(true);
  };
  const restore = () => {
    // The shared prewarmed instance was constructed outside Phaser's pipeline manager.
    retained?.restoreContext();
    dispose = begin(renderer, game, retained);
    retained = undefined;
  };
  renderer.on(Phaser.Renderer.Events.LOSE_WEBGL, lose);
  renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, restore);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    renderer.off(Phaser.Renderer.Events.LOSE_WEBGL, lose);
    renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, restore);
    dispose(!!retained);
    retained?.destroy();
  });
}

export function prewarmedInkPipeline(renderer: Renderer) {
  const warmed = warmups.get(renderer);
  return warmed?.ready ? warmed.pipeline : null;
}
