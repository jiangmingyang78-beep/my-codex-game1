import { INK_GPU_THRESHOLDS } from "../../../../game/dev/snowGpuTimer";
import {
  type FluidGlResources,
  type InkFluidFormat,
  createFluidResources,
  releaseFluidResources,
} from "./inkFluidGl";

export type InkFluidMode = "full" | "halfRate" | "curlFallback";
export type InkFluidTier = "high" | "medium" | "low";
export type { InkFluidFormat } from "./inkFluidGl";

const MAX_SPLATS = 16;
const SPLAT_STRIDE = 9;
const GL_USE_PROGRAM = "useProgram" as const;

/** Single-pass 1/4-res analytic divergence-free Curl+Advection fluid field. */
export class InkFluidField {
  readonly width: number;
  readonly height: number;
  readonly maxSplats = MAX_SPLATS;
  mode: InkFluidMode = "full";
  format: InkFluidFormat = "none";
  vramBytes = 0;
  stepCount = 0;

  private readonly reducedMotion: boolean;
  private readonly splats = new Float32Array(MAX_SPLATS * SPLAT_STRIDE);
  private readonly posBuf = new Float32Array(16);
  private readonly forceBuf = new Float32Array(16);
  private readonly radialBuf = new Float32Array(4);
  private splatHead = 0;
  private splatCount = 0;
  private pendingDt = 0;
  private pendingScrollX = 0;
  private pendingScrollY = 0;
  private elapsedTime = 0;
  private overBudgetFrames = 0;
  private healthyFrames = 0;
  private parity = 0;
  private initFailed = false;
  private readIdx = 0;
  private res: FluidGlResources | null = null;

  constructor(highQuality: boolean, reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
    const hq = highQuality && !reducedMotion;
    this.width = hq ? 240 : 160;
    this.height = hq ? 135 : 90;
    if (reducedMotion) this.mode = "curlFallback";
  }

  get queuedCount(): number {
    return this.splatCount;
  }

  get tier(): InkFluidTier {
    if (this.mode === "curlFallback") return "low";
    return this.mode === "full" && this.width >= 240 ? "high" : "medium";
  }

  queueSplat(
    uvX: number,
    uvY: number,
    radius: number,
    fx: number,
    fy: number,
    swirl: number,
    radial: number,
    inkDye: number,
    vermDye: number,
  ): void {
    if (this.reducedMotion) return;
    let slot: number;
    if (this.splatCount < MAX_SPLATS) {
      slot = (this.splatHead + this.splatCount) % MAX_SPLATS;
      this.splatCount++;
    } else {
      slot = this.splatHead;
      this.splatHead = (this.splatHead + 1) % MAX_SPLATS;
    }
    const o = slot * SPLAT_STRIDE;
    this.splats[o] = uvX;
    this.splats[o + 1] = uvY;
    this.splats[o + 2] = radius;
    this.splats[o + 3] = swirl;
    this.splats[o + 4] = fx;
    this.splats[o + 5] = fy;
    this.splats[o + 6] = inkDye;
    this.splats[o + 7] = vermDye;
    this.splats[o + 8] = radial;
  }

  setFrameParams(dt: number, scrollDxUv: number, scrollDyUv: number): void {
    this.pendingDt = Math.min(0.05, this.pendingDt + Math.max(0, dt));
    this.pendingScrollX += scrollDxUv;
    this.pendingScrollY += scrollDyUv;
  }

  updateQuality(gpuFrameMs: number | null, actualFps: number): void {
    if (this.reducedMotion || this.initFailed) {
      this.mode = "curlFallback";
      return;
    }
    const T = INK_GPU_THRESHOLDS;
    const over =
      (gpuFrameMs !== null && gpuFrameMs > T.downgradeMs) ||
      (actualFps > 0 && actualFps < T.downgradeFps);
    if (over) {
      this.healthyFrames = 0;
      this.overBudgetFrames++;
      if (this.mode === "full" && this.overBudgetFrames >= T.highToMedFrames) {
        this.mode = "halfRate";
        this.overBudgetFrames = 0;
      } else if (
        this.mode === "halfRate" &&
        this.overBudgetFrames >= T.medToLowFrames
      ) {
        this.mode = "curlFallback";
        this.overBudgetFrames = 0;
      }
      return;
    }
    this.overBudgetFrames = 0;
    if (
      this.format !== "none" &&
      (gpuFrameMs === null || gpuFrameMs < T.recoverMs) &&
      (actualFps === 0 || actualFps > T.recoverFps)
    ) {
      if (++this.healthyFrames >= T.recoverFrames) {
        this.healthyFrames = 0;
        if (this.mode === "curlFallback") this.mode = "halfRate";
        else if (this.mode === "halfRate") this.mode = "full";
      }
    } else this.healthyFrames = 0;
  }

  step(
    gl: WebGLRenderingContext,
    restoreW = this.width,
    restoreH = this.height,
  ): void {
    if (this.mode === "curlFallback") {
      this.splatCount = 0;
      this.pendingDt = this.pendingScrollX = this.pendingScrollY = 0;
      return;
    }
    if (this.mode === "halfRate" && (this.parity++ & 1) === 1) return;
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
      this.res = createFluidResources(gl, this.width, this.height);
      if (!this.res) {
        this.initFailed = true;
        this.mode = "curlFallback";
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
        return;
      }
      this.format = this.res.format;
      this.vramBytes = this.res.vramBytes;
    }

    const dt = Math.max(1 / 120, Math.min(0.05, this.pendingDt || 1 / 60));
    this.elapsedTime += dt;
    const scrollX = this.pendingScrollX;
    const scrollY = this.pendingScrollY;
    this.pendingDt = this.pendingScrollX = this.pendingScrollY = 0;

    const count = Math.min(4, this.splatCount);
    for (let i = 0; i < count; i++) {
      const o = ((this.splatHead + i) % MAX_SPLATS) * SPLAT_STRIDE;
      const k = i * 4;
      this.posBuf[k] = this.splats[o];
      this.posBuf[k + 1] = this.splats[o + 1];
      this.posBuf[k + 2] = this.splats[o + 2];
      this.posBuf[k + 3] = this.splats[o + 3];
      this.forceBuf[k] = this.splats[o + 4];
      this.forceBuf[k + 1] = this.splats[o + 5];
      this.forceBuf[k + 2] = this.splats[o + 6];
      this.forceBuf[k + 3] = this.splats[o + 7];
      this.radialBuf[i] = this.splats[o + 8];
    }
    this.splatHead = (this.splatHead + count) % MAX_SPLATS;
    this.splatCount -= count;

    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.viewport(0, 0, this.width, this.height);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.res.quadVbo);

    const p = this.res.step;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.res.fbo[1 - this.readIdx]);
    gl[GL_USE_PROGRAM](p.prog);
    gl.enableVertexAttribArray(p.aPos);
    gl.vertexAttribPointer(p.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.res.tex[this.readIdx]);
    gl.uniform1i(p.u.uState, 0);
    gl.uniform2f(p.u.uAspect, this.width / this.height, 1);
    gl.uniform2f(p.u.uScrollShift, scrollX, scrollY);
    gl.uniform1f(p.u.uDt, dt);
    gl.uniform1f(p.u.uTime, this.elapsedTime);
    gl.uniform1f(p.u.uVelDamp, Math.exp(-dt * 2.4));
    gl.uniform1f(p.u.uDyeDamp, Math.exp(-dt * 1.9));
    gl.uniform1i(p.u.uCount, count);
    gl.uniform4fv(p.u.uSplatPos, this.posBuf);
    gl.uniform4fv(p.u.uSplatForce, this.forceBuf);
    gl.uniform1fv(p.u.uRadial, this.radialBuf);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.readIdx = 1 - this.readIdx;
    this.stepCount++;

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
    gl.viewport(0, 0, restoreW, restoreH);
    gl[GL_USE_PROGRAM](prevProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
    gl.activeTexture(prevActive);
    if (hadBlend) gl.enable(gl.BLEND);
    if (hadScissor) gl.enable(gl.SCISSOR_TEST);
    if (hadStencil) gl.enable(gl.STENCIL_TEST);
  }

  getTexture(): WebGLTexture | null {
    return this.res && this.mode !== "curlFallback"
      ? this.res.tex[this.readIdx]
      : null;
  }

  destroy(gl?: WebGLRenderingContext): void {
    if (gl && this.res) releaseFluidResources(gl, this.res);
    this.res = null;
    this.vramBytes = 0;
    this.format = "none";
  }
}
