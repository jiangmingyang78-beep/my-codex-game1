import Phaser from "phaser";
import {
  installSnowGpuTimer,
  recordInkPostFxDraw,
} from "../../game/dev/snowGpuTimer";
import type { InkFluidField } from "./InkFluidField";
import type { InkRadiancePass } from "./InkRadiancePass";
import { INK_WORLD_FRAG_SHADER } from "./inkImpactStage";
import {
  INK_PAPER_LUT_KEY,
  INK_PAPER_VERTEX,
  ensureInkPaperLut,
} from "./inkPaperLut";
import { InkPostFxInputs, type InkPostFxUniforms } from "./inkPostFxInputs";
import { inkTuning } from "./inkTuning";

export type { InkPostFxUniforms } from "./inkPostFxInputs";

const INK_POSTFX_KEY = "InkWorldPostFX";

function bindTexUnit(
  gl: WebGLRenderingContext,
  u: number,
  tex: WebGLTexture | null,
) {
  gl.activeTexture(u);
  gl.bindTexture(gl.TEXTURE_2D, tex);
}

export class InkWorldPostFX extends Phaser.Renderer.WebGL.Pipelines
  .PostFXPipeline {
  readonly inputs = new InkPostFxInputs();
  private fluid: InkFluidField | null = null;
  private radiance: InkRadiancePass | null = null;
  private profileScene: Phaser.Scene | null = null;

  setFluidField(fluid: InkFluidField | null): void {
    this.fluid = fluid;
  }

  setRadiancePass(pass: InkRadiancePass | null): void {
    this.radiance = pass;
  }

  setProfileScene(scene: Phaser.Scene | null): void {
    this.profileScene = scene;
  }

  sync(next: Partial<InkPostFxUniforms>): void {
    this.inputs.sync(next);
  }

  constructor(game: Phaser.Game) {
    super({
      game,
      name: INK_POSTFX_KEY,
      vertShader: INK_PAPER_VERTEX,
      fragShader: INK_WORLD_FRAG_SHADER,
    });
  }

  onBoot(): void {
    this.set1i("uPaperTex", 1);
    this.set1i("uFluidTex", 2);
    this.set1i("uRadianceTex", 3);
    this.set1i("uSdfTex", 4);
  }

  onPreBatch(): void {
    const cam = this.gameObject as Phaser.Cameras.Scene2D.Camera & {
      matrix: Phaser.GameObjects.Components.TransformMatrix;
    };
    const zx = cam.zoomX;
    const zy = cam.zoomY;
    const tx = cam.matrix.e - cam.scrollX * zx;
    const ty = cam.matrix.f - cam.scrollY * zy;
    const x = cam.renderRoundPixels ? Math.round(tx) : tx;
    const y = cam.renderRoundPixels ? Math.round(ty) : ty;
    const { width, height } = this.currentRenderTarget;
    const u = this.inputs;
    this.set2f("uResolution", width, height);
    this.set2f("uCameraScroll", (-x / zx) % 64, (-y / zy) % 64);
    this.set2f("uCameraZoom", zx, zy);
    this.set2f("uCameraWorldPx", -x / zx, -y / zy);
    this.set2f("uPixelScale", zx, zy);
    this.set4f("uStages", u.stage, u.prevStage, u.waveRadius, +u.revert);
    const {
      invertFlash: inf,
      chromaSplit: cs,
      brushDryness: bd,
      lowQuality: lq,
    } = u;
    this.set4f("uEffects", inf, cs, bd, +lq);
    this.set1f("uWaveRadius", u.waveRadius);
    this.set1f("uImpactFlash", u.impactFlash);
    this.set1f("uEclipseProgress", u.eclipseProgress);
    this.set4f("uBeatState", u.beatId, u.beatProgress, u.beatStrength, 0);
    const { heroVelX: vx, heroVelY: vy, heroSpeed: sp, riftIntensity: ri } = u;
    this.set4f("uVelocity", vx, vy, sp, ri);
    this.set4f("uInkMeta", u.timeSec, u.letterbox, u.lineBoil, 0);
    const t = inkTuning;
    this.set4f(
      "uInkTune",
      t.edgeWidth,
      t.paperWorldScale,
      t.kasureThreshold,
      t.vermilionStrength,
    );
    const sW = Math.max(0, Math.min(1, (u.stage - 1) / 3));
    const fb = +(u.fluidCurlFallback || this.fluid?.mode === "curlFallback");
    this.set4f("uFluidMeta", u.fluidStrength, fb, sW, u.timeSec);
    const rw = Math.max(u.radWorldW, 1);
    const rh = Math.max(u.radWorldH, 1);
    const ox = (-x / zx - u.radOriginX) / rw;
    const oy = (-y / zy - u.radOriginY) / rh;
    this.set4f("uRadTransform", width / (zx * rw), height / (zy * rh), ox, oy);
    const radOn =
      this.radiance && !this.radiance.disabled ? u.radianceStrength : 0;
    this.set4f("uRadMeta", radOn, +u.polarityInvert, u.radPxScale, 0);
    if (u.waveRadius < 2)
      this.set2f(
        "uOriginUV",
        (u.originX * zx + x) / width,
        1 - (u.originY * zy + y) / height,
      );
    if (u.eclipseProgress < 1)
      this.set2f(
        "uEclipseOrigin",
        (u.eclipseOriginX * zx + x) / width,
        1 - (u.eclipseOriginY * zy + y) / height,
      );
    if (u.sealRadius > 0)
      this.set3f(
        "uSeal",
        (u.sealX * zx + x) / width,
        1 - (u.sealY * zy + y) / height,
        (u.sealRadius * zy) / height,
      );
    else this.set3f("uSeal", 0, 0, 0);
  }

  onDraw(target: Phaser.Renderer.WebGL.RenderTarget): void {
    const t0 = this.profileScene ? performance.now() : 0;
    const { gl, renderer } = this;
    if (this.fluid && this.inputs.fluidStrength > 0.001) {
      this.fluid.step(gl, target.width, target.height);
      this.glReset = true;
    }
    if (this.radiance && this.inputs.radianceStrength > 0.001) {
      this.radiance.step(gl, target.width, target.height);
      this.glReset = true;
    }
    const paper = this.game.textures.get(INK_PAPER_LUT_KEY).source[0].glTexture;
    if (paper) this.bindTexture(paper, 1);
    if (this.glReset) this.rebind();
    else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer.webGLBuffer);
      this.currentShader.bind(true);
    }
    const f = this.inputs;
    const fluidTex =
      f.fluidStrength > 0.001 && !f.fluidCurlFallback
        ? this.fluid?.getTexture()
        : null;
    if (this.fluid && f.fluidStrength > 0.001 && !fluidTex) {
      const sW = Math.max(0, Math.min(1, (f.stage - 1) / 3));
      this.set4f("uFluidMeta", f.fluidStrength, 1, sW, f.timeSec);
    }
    const radOn = f.radianceStrength > 0.001 && !this.radiance?.disabled;
    const radTex = radOn ? this.radiance?.getRadianceTexture() : null;
    const sdfTex = radOn ? this.radiance?.getSdfTexture() : null;
    const fbTex = paper?.webGLTexture ?? null;
    renderer.popFramebuffer(false, false);
    if (!renderer.currentFramebuffer)
      gl.viewport(0, 0, renderer.width, renderer.height);
    renderer.restoreStencilMask();
    bindTexUnit(gl, gl.TEXTURE2, fluidTex ?? fbTex);
    bindTexUnit(gl, gl.TEXTURE3, radTex ?? fbTex);
    bindTexUnit(gl, gl.TEXTURE4, sdfTex ?? fbTex);
    gl.activeTexture(gl.TEXTURE0);
    this.bindTexture(target.texture, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    bindTexUnit(gl, gl.TEXTURE2, null);
    bindTexUnit(gl, gl.TEXTURE3, null);
    bindTexUnit(gl, gl.TEXTURE4, null);
    gl.activeTexture(gl.TEXTURE0);
    if (this.profileScene)
      recordInkPostFxDraw(this.profileScene, performance.now() - t0);
  }
}

/** Attach the paper pass only while the world has an active ink effect. */
export function setInkPostFxActive(
  scene: Phaser.Scene,
  active: boolean,
): InkWorldPostFX | null {
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  const camera = scene.cameras.main;
  const current = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!active) {
    if (current instanceof InkWorldPostFX) {
      current.setProfileScene(null);
      camera.removePostPipeline(INK_POSTFX_KEY);
    }
    return null;
  }
  if (renderer.contextLost) return null;
  if (current instanceof InkWorldPostFX) return current;
  ensureInkPaperLut(scene);
  installSnowGpuTimer(scene);
  renderer.pipelines.addPostPipeline(INK_POSTFX_KEY, InkWorldPostFX);
  camera.setPostPipeline(INK_POSTFX_KEY);
  const pipeline = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!(pipeline instanceof InkWorldPostFX)) return null;
  pipeline.setProfileScene(scene);
  if (!pipeline.hasBooted) pipeline.bootFX();
  return pipeline;
}
