import {
  INK_GPU_THRESHOLDS,
  type InkQualityTier,
} from "../../game/dev/snowGpuTimer";
import {
  type RadianceResources,
  createRadianceResources,
  drawRadiancePass,
  releaseRadianceResources,
  unbindRadianceUnits,
} from "./inkRadianceGl";

const GRID_SIZE = 128;
const GL_USE_PROGRAM = "useProgram" as const;

/** Frame-amortized Jump Flood SDF + 4/3-level Radiance Cascades with 3-tier degradation. */
export class InkRadiancePass {
  readonly gridSize = GRID_SIZE;
  cascadeCount: 3 | 4;
  disabled: boolean;
  bakeCount = 0;
  lastPassCount = 0;

  private readonly reducedMotion: boolean;
  private gridData: Uint8Array | null = null;
  private gridDirty = false;
  private polarityDirty = false;
  private polarityInvert = false;
  private syncFlush = false;
  private bakePhase: 0 | 1 | 2 = 0;
  private jfaIdx = 0;
  private overBudgetFrames = 0;
  private healthyFrames = 0;
  private initFailed = false;
  private radIdx = 0;
  private res: RadianceResources | null = null;

  constructor(highQuality: boolean, reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
    this.disabled = reducedMotion;
    this.cascadeCount = highQuality && !reducedMotion ? 4 : 3;
  }

  get tier(): InkQualityTier {
    if (this.disabled) return "low";
    return this.cascadeCount === 4 ? "high" : "medium";
  }

  uploadGrid(
    rgba: Uint8Array,
    polarityInvert: boolean,
    immediate = false,
  ): void {
    this.gridData = rgba;
    this.polarityInvert = polarityInvert;
    this.gridDirty = true;
    this.bakePhase = 1;
    if (immediate) this.syncFlush = true;
  }

  setPolarityInvert(inverted: boolean): void {
    if (this.polarityInvert !== inverted) {
      this.polarityInvert = inverted;
      this.polarityDirty = true;
      this.syncFlush = true;
    }
  }

  updateQuality(gpuFrameMs: number | null, actualFps: number): void {
    if (this.reducedMotion || this.initFailed) {
      this.disabled = true;
      return;
    }
    const T = INK_GPU_THRESHOLDS;
    const over =
      (gpuFrameMs !== null && gpuFrameMs > T.downgradeMs) ||
      (actualFps > 0 && actualFps < T.downgradeFps);
    if (over) {
      this.healthyFrames = 0;
      this.overBudgetFrames++;
      if (
        !this.disabled &&
        this.cascadeCount === 4 &&
        this.overBudgetFrames >= T.highToMedFrames
      ) {
        this.cascadeCount = 3;
        this.overBudgetFrames = 0;
        this.polarityDirty = this.syncFlush = true;
      } else if (
        !this.disabled &&
        this.cascadeCount === 3 &&
        this.overBudgetFrames >= T.medToLowFrames
      ) {
        this.disabled = true;
        this.overBudgetFrames = 0;
      }
      return;
    }
    this.overBudgetFrames = 0;
    const healthy =
      (gpuFrameMs === null || gpuFrameMs < T.recoverMs) &&
      (actualFps === 0 || actualFps > T.recoverFps);
    if (healthy && (this.disabled || this.cascadeCount === 3)) {
      if (++this.healthyFrames >= T.recoverFrames) {
        this.healthyFrames = 0;
        if (this.disabled) {
          this.disabled = false;
          this.cascadeCount = 3;
        } else this.cascadeCount = 4;
        this.polarityDirty = this.syncFlush = true;
      }
    } else this.healthyFrames = 0;
  }

  step(
    gl: WebGLRenderingContext,
    restoreW = GRID_SIZE,
    restoreH = GRID_SIZE,
  ): void {
    if (this.disabled || !this.gridData) return;
    if (!this.gridDirty && !this.polarityDirty && this.bakePhase === 0) return;
    const prevFbo = gl.getParameter(
      gl.FRAMEBUFFER_BINDING,
    ) as WebGLFramebuffer | null;
    const prevProg = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    const prevBuf = gl.getParameter(
      gl.ARRAY_BUFFER_BINDING,
    ) as WebGLBuffer | null;
    const prevActive = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
    const hadBlend = gl.isEnabled(gl.BLEND);
    const hadScissor = gl.isEnabled(gl.SCISSOR_TEST);
    const hadStencil = gl.isEnabled(gl.STENCIL_TEST);

    if (!this.res) {
      this.res = createRadianceResources(gl, GRID_SIZE);
      if (!this.res) {
        this.initFailed = this.disabled = true;
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
        return;
      }
    }
    const r = this.res;
    const inv = +this.polarityInvert;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.viewport(0, 0, GRID_SIZE, GRID_SIZE);
    unbindRadianceUnits(gl, gl.TEXTURE3, gl.TEXTURE4);

    if (this.gridDirty) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, r.gridTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        GRID_SIZE,
        GRID_SIZE,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        this.gridData,
      );
      this.gridDirty = false;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, r.quadVbo);

    let passes = 0;
    const flushAll = this.syncFlush || this.polarityDirty;
    if (flushAll || this.bakePhase === 1) {
      this.jfaIdx = 0;
      drawRadiancePass(gl, r.seed, r.jfaFbo[0], r.gridTex);
      gl.uniform1f(r.seed.u.uPolarityInvert, inv);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      passes += 1 + this.runJfaRange(gl, r, 64, 8);
      this.bakePhase = 2;
    }
    if (flushAll || (this.bakePhase === 2 && passes === 0)) {
      passes += this.runJfaRange(gl, r, 4, 1);
      drawRadiancePass(gl, r.sdf, r.sdfFbo, r.jfaTex[this.jfaIdx], r.gridTex);
      gl.uniform1f(r.sdf.u.uPolarityInvert, inv);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      passes++;
      for (let c = this.cascadeCount - 1; c >= 0; c--) {
        const dst = 1 - this.radIdx;
        drawRadiancePass(
          gl,
          r.cascade,
          r.radFbo[dst],
          r.sdfTex,
          r.gridTex,
          r.radTex[this.radIdx],
        );
        gl.uniform1f(r.cascade.u.uCascadeIdx, c);
        gl.uniform1f(r.cascade.u.uCascadeCount, this.cascadeCount);
        gl.uniform1f(r.cascade.u.uPolarityInvert, inv);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        this.radIdx = dst;
        passes++;
      }
      this.bakePhase = 0;
      this.polarityDirty = this.syncFlush = false;
      this.bakeCount++;
    }

    this.lastPassCount = passes;
    unbindRadianceUnits(gl, gl.TEXTURE1, gl.TEXTURE2, gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
    gl.viewport(0, 0, restoreW, restoreH);
    gl[GL_USE_PROGRAM](prevProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
    gl.activeTexture(prevActive);
    if (hadBlend) gl.enable(gl.BLEND);
    if (hadScissor) gl.enable(gl.SCISSOR_TEST);
    if (hadStencil) gl.enable(gl.STENCIL_TEST);
  }

  private runJfaRange(
    gl: WebGLRenderingContext,
    r: RadianceResources,
    hi: number,
    lo: number,
  ): number {
    let passes = 0;
    for (let step = hi; step >= lo; step >>= 1) {
      const dst = 1 - this.jfaIdx;
      drawRadiancePass(gl, r.jfa, r.jfaFbo[dst], r.jfaTex[this.jfaIdx]);
      gl.uniform1f(r.jfa.u.uStep, step);
      gl.uniform1f(r.jfa.u.uInvSize, 1 / GRID_SIZE);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.jfaIdx = dst;
      passes++;
    }
    return passes;
  }

  getRadianceTexture(): WebGLTexture | null {
    return this.res && !this.disabled ? this.res.radTex[this.radIdx] : null;
  }

  getSdfTexture(): WebGLTexture | null {
    return this.res && !this.disabled ? this.res.sdfTex : null;
  }

  destroy(gl?: WebGLRenderingContext): void {
    if (gl && this.res) releaseRadianceResources(gl, this.res);
    this.res = null;
    this.gridData = null;
  }
}
