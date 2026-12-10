import {
  BACKLASH_HEIGHT,
  BACKLASH_WIDTH,
  INK_BACKLASH_STEP,
} from "./inkBacklashShaders";
import {
  type FluidProgram,
  linkProgram,
  releaseInkProgram,
} from "./inkFluidGl";

const TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);

type BacklashTarget = { tex: WebGLTexture; fbo: WebGLFramebuffer };
export interface BacklashResources {
  gl: WebGLRenderingContext;
  targets: readonly [BacklashTarget, BacklashTarget];
  mesh: WebGLBuffer;
  program: FluidProgram;
}

function target(gl: WebGLRenderingContext): BacklashTarget | null {
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (tex && fbo) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      BACKLASH_WIDTH,
      BACKLASH_HEIGHT,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { fbo, tex };
    }
  }
  gl.deleteFramebuffer(fbo);
  gl.deleteTexture(tex);
  return null;
}

export function createBacklashResources(
  gl: WebGLRenderingContext,
): BacklashResources | null {
  const program = linkProgram(gl, INK_BACKLASH_STEP, [
    "uState",
    "uRates",
    "uBacklashRifts",
    "uBacklashRiftCount",
    "uRiftBounds",
  ]);
  if (!program) return null;
  const mesh = gl.createBuffer();
  const clear = gl.getParameter(gl.COLOR_CLEAR_VALUE) as Float32Array;
  gl.clearColor(1, 0, 0, 0);
  const a = target(gl);
  const b = target(gl);
  gl.clearColor(clear[0], clear[1], clear[2], clear[3]);
  if (mesh && a && b) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ARRAY_BUFFER, TRIANGLE, gl.STATIC_DRAW);
    return { gl, mesh, targets: [a, b], program };
  }
  if (a) releaseTarget(gl, a);
  if (b) releaseTarget(gl, b);
  releaseInkProgram(gl, program);
  gl.deleteBuffer(mesh);
  return null;
}

function releaseTarget(
  gl: WebGLRenderingContext,
  target: BacklashTarget,
): void {
  gl.deleteFramebuffer(target.fbo);
  gl.deleteTexture(target.tex);
}

export function releaseBacklashResources(res: BacklashResources): void {
  const { gl, targets, program, mesh } = res;
  releaseTarget(gl, targets[0]);
  releaseTarget(gl, targets[1]);
  releaseInkProgram(gl, program);
  gl.deleteBuffer(mesh);
}
