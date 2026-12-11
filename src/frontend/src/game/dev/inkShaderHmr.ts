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

function validate(
  gl: WebGLRenderingContext,
  sources: Pick<Sources, "vertex" | "fragment">,
): void {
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
  const previous = pipeline.shaders.slice(0, 2);
  const fragments = [sources.steady, sources.fragment];
  if (
    previous.every(
      (shader, i) =>
        shader.vertSrc === sources.vertex && shader.fragSrc === fragments[i],
    )
  )
    return;

  const renderer = pipeline.renderer;
  const oldProgram = renderer.currentProgram;
  const oldShader = pipeline.currentShader;
  const candidates: Phaser.Renderer.WebGL.WebGLShader[] = [];
  try {
    for (const [index, shader] of previous.entries()) {
      candidates.push(
        new Phaser.Renderer.WebGL.WebGLShader(
          pipeline,
          shader.name,
          sources.vertex,
          fragments[index],
          shader.attributes.map(({ name, size }) => ({
            name,
            size,
            type: Phaser.Renderer.WebGL.FLOAT,
          })),
        ),
      );
    }
    pipeline.shaders.splice(0, 2, ...candidates);
    const nextShader = candidates[previous.indexOf(oldShader)] ?? oldShader;
    pipeline.onBoot();
    pipeline.rebind(nextShader);
  } catch (error) {
    pipeline.shaders.splice(0, 2, ...previous);
    pipeline.currentShader = oldShader;
    renderer.setProgram(oldProgram ?? oldShader.program);
    for (const shader of candidates) shader.destroy();
    throw error;
  }
  const activeIndex = previous.findIndex(
    (shader) => oldProgram === shader.program,
  );
  renderer.setProgram(
    activeIndex >= 0
      ? candidates[activeIndex].program
      : (oldProgram ?? pipeline.currentShader.program),
  );
  pipeline.glReset = true;
  for (const shader of previous) shader.destroy();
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
  validate(gl, { vertex: sources.vertex, fragment: sources.steady });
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
