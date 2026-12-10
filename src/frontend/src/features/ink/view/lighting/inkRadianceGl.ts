import {
  type FluidProgram,
  linkProgram,
  releaseInkProgram,
} from "./inkFluidGl";
import {
  INK_JFA_SEED_FRAG,
  INK_JFA_STEP_FRAG,
  INK_RADIANCE_CASCADE_FRAG,
  INK_SDF_FINAL_FRAG,
} from "./inkRadianceShaders";

interface RadianceTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  size: number;
}

export interface RadianceResources {
  jfaIdx: number;
  gridTex: WebGLTexture;
  jfaTex: [WebGLTexture, WebGLTexture];
  jfaFbo: [WebGLFramebuffer, WebGLFramebuffer];
  sdfTex: WebGLTexture;
  sdfFbo: WebGLFramebuffer;
  levels: RadianceTarget[];
  quadVbo: WebGLBuffer;
  seed: FluidProgram;
  jfa: FluidProgram;
  sdf: FluidProgram;
  cascade: FluidProgram;
}

const QUAD_VERTS = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

function makeTarget(
  gl: WebGLRenderingContext,
  size: number,
  filter: number,
  fboNeeded: boolean,
) {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    size,
    size,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  if (!fboNeeded) return { tex, fbo: null, size };
  const fbo = gl.createFramebuffer();
  if (!fbo) {
    gl.deleteTexture(tex);
    return null;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    tex,
    0,
  );
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(fbo);
    return null;
  }
  return { tex, fbo, size };
}

function hasFramebuffer(
  target: ReturnType<typeof makeTarget>,
): target is RadianceTarget {
  return !!target?.fbo;
}

export function createRadianceResources(
  gl: WebGLRenderingContext,
  size: number,
): RadianceResources | null {
  const g = makeTarget(gl, size, gl.NEAREST, false);
  const j0 = makeTarget(gl, size, gl.NEAREST, true);
  const j1 = makeTarget(gl, size, gl.NEAREST, true);
  const s = makeTarget(gl, size, gl.LINEAR, true);
  // Near lighting keeps the SDF resolution. Longer rays use coarser probes.
  const levels = [size, size / 2, size / 2, size / 4].map((resolution) =>
    makeTarget(gl, resolution, gl.LINEAR, true),
  );
  const quadVbo = gl.createBuffer();
  const seed = linkProgram(gl, INK_JFA_SEED_FRAG, [
    "uGridTex",
    "uPolarityInvert",
  ]);
  const jfa = linkProgram(gl, INK_JFA_STEP_FRAG, [
    "uSeedTex",
    "uStep",
    "uInvSize",
  ]);
  const sdf = linkProgram(gl, INK_SDF_FINAL_FRAG, [
    "uSeedTex",
    "uGridTex",
    "uPolarityInvert",
  ]);
  const cascade = linkProgram(gl, INK_RADIANCE_CASCADE_FRAG, [
    "uSdfTex",
    "uGridTex",
    "uUpperTex",
    "uCascadeIdx",
    "uHasUpper",
    "uPolarityInvert",
  ]);
  if (
    !g ||
    !j0?.fbo ||
    !j1?.fbo ||
    !s?.fbo ||
    !levels.every(hasFramebuffer) ||
    !quadVbo ||
    !seed ||
    !jfa ||
    !sdf ||
    !cascade
  ) {
    for (const item of [g, j0, j1, s, ...levels]) {
      if (item?.tex) gl.deleteTexture(item.tex);
      if (item?.fbo) gl.deleteFramebuffer(item.fbo);
    }
    if (quadVbo) gl.deleteBuffer(quadVbo);
    for (const p of [seed, jfa, sdf, cascade]) if (p) releaseInkProgram(gl, p);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTS, gl.STATIC_DRAW);
  return {
    jfaIdx: 0,
    gridTex: g.tex,
    jfaTex: [j0.tex, j1.tex],
    jfaFbo: [j0.fbo, j1.fbo],
    sdfTex: s.tex,
    sdfFbo: s.fbo,
    levels,
    quadVbo,
    seed,
    jfa,
    sdf,
    cascade,
  };
}

export function releaseRadianceResources(
  gl: WebGLRenderingContext,
  r: RadianceResources,
): void {
  gl.deleteTexture(r.gridTex);
  gl.deleteTexture(r.sdfTex);
  for (const t of r.jfaTex) gl.deleteTexture(t);
  for (const target of r.levels) {
    gl.deleteTexture(target.tex);
    gl.deleteFramebuffer(target.fbo);
  }
  gl.deleteFramebuffer(r.sdfFbo);
  for (const f of r.jfaFbo) gl.deleteFramebuffer(f);
  releaseInkProgram(gl, r.seed);
  releaseInkProgram(gl, r.jfa);
  releaseInkProgram(gl, r.sdf);
  releaseInkProgram(gl, r.cascade);
  gl.deleteBuffer(r.quadVbo);
}

const GL_USE_PROGRAM = "useProgram" as const;

export function drawRadiancePass(
  gl: WebGLRenderingContext,
  p: FluidProgram,
  fbo: WebGLFramebuffer,
  t0: WebGLTexture,
  t1: WebGLTexture | null = null,
  t2: WebGLTexture | null = null,
): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl[GL_USE_PROGRAM](p.prog);
  gl.enableVertexAttribArray(p.aPos);
  gl.vertexAttribPointer(p.aPos, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t0);
  gl.uniform1i(p.u.uSdfTex ?? p.u.uSeedTex ?? p.u.uGridTex, 0);
  if (t1 && p.u.uGridTex) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, t1);
    gl.uniform1i(p.u.uGridTex, 1);
  }
  if (t2) {
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, t2);
  }
  if (p.u.uUpperTex) gl.uniform1i(p.u.uUpperTex, t2 ? 2 : 0);
}

export function unbindRadianceUnits(
  gl: WebGLRenderingContext,
  uA: number,
  uB: number,
  uC = 0,
): void {
  gl.activeTexture(uA);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(uB);
  gl.bindTexture(gl.TEXTURE_2D, null);
  if (uC) {
    gl.activeTexture(uC);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
}

export function runJfaRange(
  gl: WebGLRenderingContext,
  r: RadianceResources,
  gridSize: number,
  hi: number,
  lo: number,
): number {
  let passes = 0;
  for (let step = hi; step >= lo; step >>= 1) {
    const dst = 1 - r.jfaIdx;
    drawRadiancePass(gl, r.jfa, r.jfaFbo[dst], r.jfaTex[r.jfaIdx]);
    gl.uniform1f(r.jfa.u.uStep, step);
    gl.uniform1f(r.jfa.u.uInvSize, 1 / gridSize);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    r.jfaIdx = dst;
    passes++;
  }
  return passes;
}
