import { INK_FLUID_STEP_FRAG, INK_FLUID_VERT } from "./inkFluidShaders";

export type InkFluidFormat = "halfFloat" | "rgba8" | "none";

export interface FluidProgram {
  prog: WebGLProgram;
  aPos: number;
  u: Record<string, WebGLUniformLocation | null>;
}

export interface FluidGlResources {
  tex: [WebGLTexture, WebGLTexture];
  fbo: [WebGLFramebuffer, WebGLFramebuffer];
  quadVbo: WebGLBuffer;
  step: FluidProgram;
  format: InkFluidFormat;
  vramBytes: number;
}

const QUAD_VERTS = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function linkProgram(
  gl: WebGLRenderingContext,
  fragSrc: string,
  names: readonly string[],
): FluidProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, INK_FLUID_VERT);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) u[n] = gl.getUniformLocation(prog, n);
  return { prog, aPos: gl.getAttribLocation(prog, "aPosition"), u };
}

function allocTargets(
  gl: WebGLRenderingContext,
  w: number,
  h: number,
  texType: number,
): {
  tex: [WebGLTexture, WebGLTexture];
  fbo: [WebGLFramebuffer, WebGLFramebuffer];
} | null {
  const tex: WebGLTexture[] = [];
  const fbo: WebGLFramebuffer[] = [];
  for (let i = 0; i < 2; i++) {
    const t = gl.createTexture();
    const f = gl.createFramebuffer();
    if (!t || !f) {
      if (t) gl.deleteTexture(t);
      if (f) gl.deleteFramebuffer(f);
      for (const oldT of tex) gl.deleteTexture(oldT);
      for (const oldF of fbo) gl.deleteFramebuffer(oldF);
      return null;
    }
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, texType, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      t,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(t);
      gl.deleteFramebuffer(f);
      for (const oldT of tex) gl.deleteTexture(oldT);
      for (const oldF of fbo) gl.deleteFramebuffer(oldF);
      return null;
    }
    gl.clearColor(0.5, 0.5, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    tex.push(t);
    fbo.push(f);
  }
  return {
    tex: [tex[0], tex[1]],
    fbo: [fbo[0], fbo[1]],
  };
}

export function createFluidResources(
  gl: WebGLRenderingContext,
  width: number,
  height: number,
): FluidGlResources | null {
  const halfExt = gl.getExtension("OES_texture_half_float") as {
    HALF_FLOAT_OES: number;
  } | null;
  const halfLinear = Boolean(gl.getExtension("OES_texture_half_float_linear"));
  let format: InkFluidFormat = halfExt && halfLinear ? "halfFloat" : "rgba8";
  let targets =
    format === "halfFloat"
      ? allocTargets(gl, width, height, halfExt!.HALF_FLOAT_OES)
      : null;
  if (!targets) {
    format = "rgba8";
    targets = allocTargets(gl, width, height, gl.UNSIGNED_BYTE);
  }
  if (!targets) return null;

  const step = linkProgram(gl, INK_FLUID_STEP_FRAG, [
    "uState",
    "uAspect",
    "uScrollShift",
    "uDt",
    "uTime",
    "uVelDamp",
    "uDyeDamp",
    "uCount",
    "uSplatPos",
    "uSplatForce",
    "uRadial",
  ]);
  const quadVbo = gl.createBuffer();
  if (!step || !quadVbo) {
    for (const t of targets.tex) gl.deleteTexture(t);
    for (const f of targets.fbo) gl.deleteFramebuffer(f);
    if (step) gl.deleteProgram(step.prog);
    if (quadVbo) gl.deleteBuffer(quadVbo);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTS, gl.STATIC_DRAW);
  return {
    tex: targets.tex,
    fbo: targets.fbo,
    quadVbo,
    step,
    format,
    vramBytes: 2 * width * height * (format === "halfFloat" ? 8 : 4),
  };
}

export function releaseFluidResources(
  gl: WebGLRenderingContext,
  res: FluidGlResources,
): void {
  for (const t of res.tex) gl.deleteTexture(t);
  for (const f of res.fbo) gl.deleteFramebuffer(f);
  gl.deleteProgram(res.step.prog);
  gl.deleteBuffer(res.quadVbo);
}
