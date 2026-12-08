import Phaser from "phaser";
import {
  INK_PAPER_LUT_KEY,
  INK_PAPER_VERTEX,
  ensureInkPaperLut,
} from "./inkPaperLut";

import { InkPostFxInputs, type InkPostFxUniforms } from "./inkPostFxInputs";
export type { InkPostFxUniforms } from "./inkPostFxInputs";

const INK_POSTFX_KEY = "InkWorldPostFX";

const FRAG_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform sampler2D uPaperTex;
uniform vec2 uResolution;
varying vec2 outPaperCoord;
uniform vec4 uStages; // current, previous, wave radius, revert
uniform vec4 uEffects; // flash, split, brush dryness, cross gradient
uniform vec2 uOriginUV;
uniform vec3 uSeal; // screen UV, radius in viewport heights
varying vec2 outTexCoord;

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1.0e-4)), d / (q.x + 1.0e-4), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float hueBand(float h, float lo, float hi) {
  return smoothstep(lo - 0.04, lo + 0.02, h) * (1.0 - smoothstep(hi - 0.02, hi + 0.04, h));
}

vec3 applyInkStage(vec3 col, float stage, float grad, float fiber, float grain, float blue) {
  if (stage <= 0.001) return col;
  // Paper fibers shift only the shoulders of each pigment band.
  float tooth = (fiber - 0.5) * 0.024 + (grain - 0.5) * 0.010;
  float red = 0.0;
  if (stage > 2.0 && col.r > max(col.g, col.b) && col.r > 0.32) {
    float chroma = col.r - min(col.g, col.b);
    float distanceToRed = abs(col.g - col.b) / (6.0 * chroma + 1.0e-4);
    red = smoothstep(0.50, 0.60, chroma / col.r) * smoothstep(0.32, 0.38, col.r) *
      (1.0 - smoothstep(0.035, 0.06, distanceToRed + tooth));
  }
  float s3 = clamp(stage - 2.0, 0.0, 1.0);
  float s4 = clamp(stage - 3.0, 0.0, 1.0);
  vec3 staged = col;
  if (stage < 4.0) {
    vec3 hsv = rgb2hsv(col);
    float h = hsv.x + tooth;
    float s2 = clamp(stage - 1.0, 0.0, 1.0);
    hsv.y *= 1.0 - min(stage, 1.0) * hueBand(h, 0.06, 0.48) * 0.92;
    hsv.y *= 1.0 - s2 * hueBand(h, 0.45, 0.86) * 0.95;
    float warm = 1.0 - smoothstep(0.0, 0.14, min(hsv.x, 1.0 - hsv.x));
    hsv.y = min(hsv.y * (1.0 + s2 * (1.0 - s3) * warm * 0.35), 1.0);
    hsv.y *= 1.0 - s3 * (1.0 - red * 0.85) * 0.96;
    staged = hsv2rgb(hsv);
    staged = mix(staged, vec3(luma(staged)) * vec3(0.88, 0.93, 0.97), s3 * 0.42 * (1.0 - s4));
    staged *= 1.0 - min(grad * 1.8, 0.28) * min(stage * 0.3, 1.0);
  }
  vec3 vermilion = mix(col, vec3(0.86, 0.16, 0.12), 0.35);
  if (s4 <= 0.0) return mix(staged, vermilion, red * 0.85 * s3);
  // Stage 4: Blue-noise flying-white (Kasure) + Beer-Lambert pine-soot exponential absorption.
  float y = luma(col);
  float dither = (blue - 0.5) * (0.09 + 0.07 * uEffects.z) + (fiber - 0.5) * 0.10;
  float thresh = 0.48 + dither;
  float density = 1.0 - smoothstep(thresh - 0.085, thresh + 0.085, y);
  // Wet pigment pools on the lit shoulder. A flat midtone carries no rim.
  float rim = smoothstep(-0.02, 0.035, y - thresh) * (1.0 - smoothstep(0.035, 0.10, y - thresh));
  density += rim * min(grad * 2.4, 1.0) * (0.10 + 0.08 * grain);
  density *= 1.0 + 1.45 * clamp(grad * 4.5, 0.0, 1.0);
  // Pigment granulation only modulates inked valleys, keeping blank rice paper clean.
  density *= mix(1.0, 0.78 + 0.42 * grain, step(0.05, density));
  vec3 paperCol = vec3(0.93, 0.90, 0.82) * (0.96 + 0.06 * fiber);
  paperCol += smoothstep(0.72, 0.98, y) * (vec3(1.0) - paperCol) * 0.55;
  vec3 sumi = paperCol * exp(-density * vec3(2.85, 2.68, 2.45));
  vec3 outCol = mix(staged, sumi, s4);
  return mix(outCol, vermilion, red * 0.85 * s3);
}

void main() {
  vec2 uv = outTexCoord;
  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  vec4 base = texture2D(uMainSampler, uv);
  if (uEffects.y > 0.001) {
    vec2 shift = vec2(uEffects.y * 6.0 * px.x, 0.0);
    base.r = texture2D(uMainSampler, uv + shift).r;
    base.b = texture2D(uMainSampler, uv - shift).b;
  }

  // Single LUT fetch anchored to world coordinates (0 per-pixel FBM ALU cost, zero scroll drift).
  // NEAREST selects floor(worldPx) directly. Wrapping after interpolation avoids seam interpolation.
  vec3 lut = texture2D(uPaperTex, fract(outPaperCoord)).rgb;
  float fiber = lut.r;
  float grain = lut.g;
  float blue = lut.b;

  bool steadySumi = uStages.x == 4.0 && uStages.z >= 2.0 && uSeal.z == 0.0 && uEffects.x == 0.0;
  if (steadySumi && uEffects.w > 0.5) {
    float y = luma(base.rgb);
    float distance = y - (0.48 + (blue - 0.5) * (0.09 + 0.07 * uEffects.z) + (fiber - 0.5) * 0.10);
    float density = 1.0 - smoothstep(-0.085, 0.085, distance);
    // Dry pools and clean paper have saturated coverage; sample the cross only at the wash.
    if (distance > -0.16 && distance < 0.10) {
      vec3 dx = texture2D(uMainSampler, uv + vec2(px.x, 0.0)).rgb - texture2D(uMainSampler, uv - vec2(px.x, 0.0)).rgb;
      vec3 dy = texture2D(uMainSampler, uv + vec2(0.0, px.y)).rgb - texture2D(uMainSampler, uv - vec2(0.0, px.y)).rgb;
      float edge = min(1.0, (abs(luma(dx)) + abs(luma(dy))) * 6.0);
      float wet = max(0.0, 1.0 - abs(distance - 0.035) / 0.065);
      density += edge * (density * smoothstep(-0.16, -0.08, distance) + wet * 0.15);
    }
    density *= 0.78 + 0.42 * grain;
    // One absorption exponential. Approximate the soot's small channel differences in the pigment tint.
    float ink = exp(-2.73 * density);
    vec3 paper = vec3(0.93, 0.90, 0.82) * (0.96 + 0.06 * fiber);
    paper = mix(paper, vec3(1.0), 0.55 * smoothstep(0.72, 0.98, y));
    vec3 sumi = paper * ink * (1.0 + density * vec3(-0.10, 0.05, 0.29));
    float chroma = max(0.001, base.r - min(base.g, base.b));
    float red = smoothstep(0.50 * base.r + 0.001, 0.60 * base.r + 0.002, chroma) *
      (1.0 - smoothstep(0.21 * chroma, 0.36 * chroma, abs(base.g - base.b))) * smoothstep(0.32, 0.38, base.r);
    gl_FragColor = vec4(mix(sumi, mix(base.rgb, vec3(0.86, 0.16, 0.12), 0.35), red * 0.85), base.a);
    return;
  }
  // Adaptive 5-tap cross gradient vs 9-tap Sobel.
  float l = luma(texture2D(uMainSampler, uv + vec2(-px.x, 0.0)).rgb);
  float r = luma(texture2D(uMainSampler, uv + vec2( px.x, 0.0)).rgb);
  float t = luma(texture2D(uMainSampler, uv + vec2(0.0, -px.y)).rgb);
  float b = luma(texture2D(uMainSampler, uv + vec2(0.0,  px.y)).rgb);
  vec2 slope = vec2(r - l, b - t) * 2.0;
  if (uEffects.w < 0.5) {
    float tl = luma(texture2D(uMainSampler, uv + vec2(-px.x, -px.y)).rgb);
    float tr = luma(texture2D(uMainSampler, uv + vec2( px.x, -px.y)).rgb);
    float bl = luma(texture2D(uMainSampler, uv + vec2(-px.x,  px.y)).rgb);
    float br = luma(texture2D(uMainSampler, uv + vec2( px.x,  px.y)).rgb);
    slope += vec2(tr + br - tl - bl, bl + br - tl - tr);
  }

  float grad = length(slope);
  // The common steady stage-four path has no wave, seal or transient screen effects.
  if (steadySumi) {
    gl_FragColor = vec4(applyInkStage(base.rgb, 4.0, grad, fiber, grain, blue), base.a);
    return;
  }
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float effStage = uStages.x;
  float waveEdge = 0.0;
  if (uStages.z < 2.0) {
    float d = length((uv - uOriginUV) * vec2(aspect, 1.0)) + (fiber - 0.5) * 0.08;
    float w = uStages.z;
    effStage = mix(uStages.y, uStages.x, 1.0 - smoothstep(w - 0.045, w + 0.025, d));
    waveEdge = smoothstep(w - 0.06, w - 0.01, d) * (1.0 - smoothstep(w - 0.01, w + 0.03, d)) *
      step(0.01, w) * step(w, 1.38);
  }
  float sealRing = 0.0;
  if (uSeal.z > 0.001) {
    float sDist = length((uv - uSeal.xy) * vec2(aspect, 1.0)) + (fiber - 0.5) * 0.012;
    effStage *= smoothstep(uSeal.z - 0.012, uSeal.z + 0.006, sDist);
    sealRing = smoothstep(uSeal.z - 0.008, uSeal.z, sDist) *
      (1.0 - smoothstep(uSeal.z, uSeal.z + 0.009, sDist));
  }

  vec3 col = applyInkStage(base.rgb, effStage, grad, fiber, grain, blue);
  vec3 edgeTint = mix(vec3(0.06, 0.07, 0.09), vec3(0.95, 0.78, 0.36), uStages.w);
  col = mix(col, edgeTint, waveEdge * 0.65);
  col = mix(col, vec3(0.84, 0.16, 0.13), sealRing * 0.85);
  if (uEffects.x > 0.001) col = mix(col, vec3(1.0) - col, clamp(uEffects.x, 0.0, 1.0));
  gl_FragColor = vec4(col, base.a);
}
`;

export class InkWorldPostFX extends Phaser.Renderer.WebGL.Pipelines
  .PostFXPipeline {
  // Owned by this camera pass. The controller mutates scalars without allocating a frame packet.
  readonly inputs = new InkPostFxInputs();

  sync(next: Partial<InkPostFxUniforms>): void {
    this.inputs.sync(next);
  }

  constructor(game: Phaser.Game) {
    super({
      game,
      name: INK_POSTFX_KEY,
      vertShader: INK_PAPER_VERTEX,
      fragShader: FRAG_SHADER,
    });
  }

  onBoot(): void {
    this.set1i("uPaperTex", 1);
  }

  onPreBatch(): void {
    // Camera.preRender has applied follow, bounds, origin, zoom and shake by this point.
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
    // Phaser caches scalar/vector values per program; stable groups issue no GL upload.
    this.set2f("uResolution", width, height);
    this.set2f("uCameraScroll", (-x / zx) % 64, (-y / zy) % 64);
    this.set2f("uCameraZoom", zx, zy);
    this.set4f("uStages", u.stage, u.prevStage, u.waveRadius, Number(u.revert));
    this.set4f(
      "uEffects",
      u.invertFlash,
      u.chromaSplit,
      u.brushDryness,
      Number(u.lowQuality),
    );
    if (u.waveRadius < 2)
      this.set2f(
        "uOriginUV",
        (u.originX * zx + x) / width,
        1 - (u.originY * zy + y) / height,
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
    const paper = this.game.textures.get(INK_PAPER_LUT_KEY).source[0].glTexture;
    if (paper) this.bindTexture(paper, 1);
    // PostFXPipeline.bootFX uploaded this immutable six-vertex quad as STATIC_DRAW.
    // Rebind it directly to avoid the generic bindAndDraw buffer query and re-upload.
    const { gl, renderer } = this;
    if (this.glReset) this.rebind();
    else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer.webGLBuffer);
      this.currentShader.bind(true);
    }
    renderer.popFramebuffer(false, false);
    if (!renderer.currentFramebuffer)
      gl.viewport(0, 0, renderer.width, renderer.height);
    renderer.restoreStencilMask();
    this.bindTexture(target.texture, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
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
    if (current instanceof InkWorldPostFX)
      camera.removePostPipeline(INK_POSTFX_KEY);
    return null;
  }
  if (renderer.contextLost) return null;
  if (current instanceof InkWorldPostFX) return current;
  ensureInkPaperLut(scene);
  renderer.pipelines.addPostPipeline(INK_POSTFX_KEY, InkWorldPostFX);
  camera.setPostPipeline(INK_POSTFX_KEY);
  const pipeline = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!(pipeline instanceof InkWorldPostFX)) return null;
  // Allocate the target before the first camera preBatch captures the world.
  if (!pipeline.hasBooted) pipeline.bootFX();
  return pipeline;
}
