import Phaser from "phaser";
import type {
  InkWorldPostFX,
  inkShaderSources,
} from "../../features/ink/view/lighting/InkWorldPostFX";
import { reportReload } from "./hmrStatus";

type Sources = NonNullable<typeof inkShaderSources>;
type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;
let latest: Sources | undefined;
let file = "InkWorldPostFX.ts";
let current: { scene: Phaser.Scene; pipeline: InkWorldPostFX } | undefined;

function validate(gl: WebGLRenderingContext, sources: Sources): void {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  try {
    if (gl.isContextLost() || !vertex || !fragment || !program)
      throw new Error("WebGL context unavailable");
    for (const [shader, text, stage] of [
      [vertex, sources.vertex, "vertex"],
      [fragment, sources.fragment, "fragment"],
    ] as const) {
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(`${stage} GLSL: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(`GLSL link: ${gl.getProgramInfoLog(program)}`);
  } finally {
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  }
}

function activePipeline() {
  if (
    current?.scene.cameras.main.getPostPipeline("InkWorldPostFX") ===
    current?.pipeline
  )
    return current?.pipeline;
  return undefined;
}

function replace(pipeline: InkWorldPostFX, sources: Sources) {
  const previous = pipeline.currentShader;
  if (
    previous.vertSrc === sources.vertex &&
    previous.fragSrc === sources.fragment
  )
    return;
  const renderer = pipeline.renderer;
  const oldProgram = renderer.currentProgram;
  const candidate = new Phaser.Renderer.WebGL.WebGLShader(
    pipeline,
    previous.name,
    sources.vertex,
    sources.fragment,
    previous.attributes.map(({ name, size }) => ({
      name,
      size,
      type: Phaser.Renderer.WebGL.FLOAT,
    })),
  );
  pipeline.shaders[0] = pipeline.currentShader = candidate;
  try {
    pipeline.onBoot();
  } catch (error) {
    pipeline.shaders[0] = pipeline.currentShader = previous;
    renderer.setProgram(previous.program);
    candidate.destroy();
    throw error;
  }
  if (oldProgram && oldProgram !== previous.program)
    renderer.setProgram(oldProgram);
  else renderer.setProgram(candidate.program);
  pipeline.glReset = true;
  previous.destroy();
}

export function applyInkShader(
  sources: Sources,
  changed: string,
  game?: Phaser.Game,
) {
  const pipeline = activePipeline();
  const renderer = (pipeline?.renderer ?? game?.renderer) as
    | Renderer
    | undefined;
  const gl =
    renderer?.gl ?? document.createElement("canvas").getContext("webgl");
  if (!gl) throw new Error("WebGL unavailable for shader validation");
  validate(gl, sources);
  if (pipeline) replace(pipeline, sources);
  latest = sources;
  file = changed;
}

export function trackInkShader(scene: Phaser.Scene, pipeline: InkWorldPostFX) {
  if (current?.scene !== scene)
    scene.events.once("shutdown", () => {
      if (current?.scene === scene) current = undefined;
    });
  current = { scene, pipeline };
  if (!latest) return;
  try {
    replace(pipeline, latest);
  } catch (error) {
    reportReload(file, error);
  }
}
