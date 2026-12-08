import type { InkQualityTier } from "../../../../game/dev/snowGpuTimer";
import {
  type BacklashResources,
  createBacklashResources,
  releaseBacklashResources,
} from "./inkBacklashGl";
import { inkBacklashRates } from "./inkBacklashModel";
import {
  BACKLASH_HEIGHT,
  BACKLASH_RIFT_LIMIT,
  BACKLASH_WIDTH,
} from "./inkBacklashShaders";

const TICK = 1 / 30;
const GL_USE_PROGRAM = "useProgram" as const;

export class InkBacklashField {
  readonly width = BACKLASH_WIDTH;
  readonly height = BACKLASH_HEIGHT;
  readonly rifts = new Float32Array(BACKLASH_RIFT_LIMIT * 2);
  private readonly worldRifts = new Float32Array(this.rifts.length);
  private readonly riftBounds = new Float32Array(4);
  private readonly rates = { feed: 0, kill: 0 };
  private pending = 0;
  private read = 0;
  private resources: BacklashResources | null = null;
  private mode: InkQualityTier = "low";
  private failed = false;
  strength = 0;
  riftCount = 0;
  steps = 0;

  get active(): boolean {
    return this.strength > 0.001;
  }

  sync(sec: number, strength: number, tier: InkQualityTier): void {
    this.strength = strength;
    this.mode = tier;
    inkBacklashRates(strength, this.rates);
    if (tier === "low" || !this.active) this.destroy();
    else this.pending = Math.min(2 * TICK, this.pending + Math.max(0, sec));
  }

  beginRifts(): void {
    this.riftCount = 0;
  }

  addRift(x: number, y: number): void {
    if (this.riftCount >= BACKLASH_RIFT_LIMIT) return;
    const at = this.riftCount++ * 2;
    this.worldRifts[at] = x;
    this.worldRifts[at + 1] = y;
  }

  project(
    x: number,
    y: number,
    zx: number,
    zy: number,
    width: number,
    height: number,
  ): void {
    let left = 1;
    let right = 0;
    let bottom = 1;
    let top = 0;
    for (let i = 0; i < this.riftCount * 2; i += 2) {
      const u = (this.worldRifts[i] * zx + x) / width;
      const v = 1 - (this.worldRifts[i + 1] * zy + y) / height;
      this.rifts[i] = u;
      this.rifts[i + 1] = v;
      left = Math.min(left, u);
      right = Math.max(right, u);
      bottom = Math.min(bottom, v);
      top = Math.max(top, v);
    }
    this.riftBounds[0] = left - 8 / BACKLASH_WIDTH;
    this.riftBounds[1] = bottom - 8 / BACKLASH_HEIGHT;
    this.riftBounds[2] = right + 8 / BACKLASH_WIDTH;
    this.riftBounds[3] = top + 8 / BACKLASH_HEIGHT;
  }

  step(gl: WebGLRenderingContext, width: number, height: number): boolean {
    if (
      !this.active ||
      this.mode === "low" ||
      this.pending + 1e-8 < TICK ||
      this.failed
    )
      return false;
    this.pending = Math.max(0, (this.pending - TICK) % TICK);
    const framebuffer = gl.getParameter(
      gl.FRAMEBUFFER_BINDING,
    ) as WebGLFramebuffer | null;
    const activeTexture = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
    const blend = gl.isEnabled(gl.BLEND);
    const scissor = gl.isEnabled(gl.SCISSOR_TEST);
    const stencil = gl.isEnabled(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.activeTexture(gl.TEXTURE0);

    this.resources ??= createBacklashResources(gl);
    if (this.resources) this.draw(this.resources);
    else this.failed = true;

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(activeTexture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    if (blend) gl.enable(gl.BLEND);
    if (scissor) gl.enable(gl.SCISSOR_TEST);
    if (stencil) gl.enable(gl.STENCIL_TEST);
    // The parent pipeline rebinds its program and vertex state.
    return true;
  }

  private draw({ gl, program, mesh, targets }: BacklashResources): void {
    gl.viewport(0, 0, this.width, this.height);
    gl[GL_USE_PROGRAM](program.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.enableVertexAttribArray(program.aPos);
    gl.vertexAttribPointer(program.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(program.u.uState, 0);
    gl.uniform3f(
      program.u.uRates,
      this.rates.feed,
      this.rates.kill,
      this.strength,
    );
    gl.uniform1f(program.u.uBacklashRiftCount, this.riftCount);
    if (this.riftCount) {
      gl.uniform2fv(program.u.uBacklashRifts, this.rifts);
      gl.uniform4fv(program.u.uRiftBounds, this.riftBounds);
    }
    for (let i = 0; i < 2; i++) {
      const to = 1 - this.read;
      gl.bindTexture(gl.TEXTURE_2D, targets[this.read].tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[to].fbo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.read = to;
      this.steps++;
    }
  }

  getTexture(): WebGLTexture | null {
    return this.resources?.targets[this.read].tex ?? null;
  }

  destroy(): void {
    if (this.resources) releaseBacklashResources(this.resources);
    this.resources = null;
    this.pending = this.read = 0;
  }
}
