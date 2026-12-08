import { INK_BACKLASH_COMPOSITE } from "./inkBacklashShaders";
import { INK_FLUID_COMPOSITE_CHUNK } from "./inkFluidShaders";
import { INK_GOD_RAYS_STAGE } from "./inkGodRaysStage";
import { INK_MINERAL_STAGE } from "./inkMineralStage";
import { INK_PAPER_STAGE } from "./inkPaperStage";
import { INK_RADIANCE_COMPOSITE_CHUNK } from "./inkRadianceShaders";
import { INK_SHADER_COMMON } from "./inkShaderCommon";
import { INK_SHATTER_STAGE } from "./inkShatterStage";

/** GLSL ES 1.00 3-beat decree flash, eclipse pinch, 10-FPS line boil & ink letterbox. */
const INK_IMPACT_STAGE = `
float boilHash(vec2 cell, float frame) {
  return fract(sin(dot(cell + frame * vec2(17.13, 31.7), vec2(127.1, 311.7))) * 43758.5453);
}

// 10 Hz quantized 2x2-block world/enemy line boil (timeSec == 0 produces deterministic 0).
float sampleBoilGradient(sampler2D tex, vec2 uv, vec2 px, float timeSec, float boilAmt, float lowQ) {
  vec2 sampleUV = uv;
  if (boilAmt > 0.001 && timeSec > 0.001) {
    float frame = floor(timeSec * 10.0);
    vec2 cell = floor(uv / px * 0.5);
    vec2 jitter = vec2(boilHash(cell, frame), boilHash(cell.yx + 3.7, frame)) - 0.5;
    sampleUV += jitter * px * 0.84 * boilAmt;
  }
  float l = luma(texture2D(tex, sampleUV + vec2(-px.x, 0.0)).rgb);
  float r = luma(texture2D(tex, sampleUV + vec2( px.x, 0.0)).rgb);
  float t = luma(texture2D(tex, sampleUV + vec2(0.0, -px.y)).rgb);
  float b = luma(texture2D(tex, sampleUV + vec2(0.0,  px.y)).rgb);
  vec2 slope = vec2(r - l, b - t) * 2.0;
  if (lowQ < 0.5) {
    float tl = luma(texture2D(tex, sampleUV + vec2(-px.x, -px.y)).rgb);
    float tr = luma(texture2D(tex, sampleUV + vec2( px.x, -px.y)).rgb);
    float bl = luma(texture2D(tex, sampleUV + vec2(-px.x,  px.y)).rgb);
    float br = luma(texture2D(tex, sampleUV + vec2( px.x,  px.y)).rgb);
    slope += vec2(tr + br - tl - bl, bl + br - tl - tr);
  }
  return length(slope);
}

// Radial barrel pinch + Einstein ring around player singularity.
vec4 computeEclipseLens(vec2 uv, vec2 originUV, float aspect, float progress, float fiber) {
  if (progress <= 0.001 || progress >= 1.0) return vec4(uv, 0.0, 0.0);
  vec2 delta = (uv - originUV) * vec2(aspect, 1.0);
  float dist = length(delta);
  if (progress > 0.333 || dist < 1.0e-4) return vec4(uv, 0.0, 0.0);
  float p = clamp(progress / 0.333, 0.0, 1.0);
  float pulse = sin(p * 3.14159265);
  vec2 dir = delta / dist;
  float influence = 1.0 - smoothstep(0.02, 0.34, dist);
  float pinch = pulse * influence * 0.032;
  vec2 warpedUV = clamp(uv - vec2(dir.x / max(aspect, 0.1), dir.y) * pinch, vec2(0.001), vec2(0.999));
  float ringR = mix(0.22, 0.055, p) + (fiber - 0.5) * 0.012;
  float ringDelta = (dist - ringR) / 0.016;
  return vec4(warpedUV, exp(-(ringDelta * ringDelta)) * pulse, influence * pulse);
}

vec3 applyInkLetterbox(vec3 col, vec2 uv, float amount, float fiber, float grain, float ignVal) {
  if (amount <= 0.001) return col;
  float edge = min(uv.y, 1.0 - uv.y);
  float rag = (fiber - 0.5) * 0.014 + (grain - 0.5) * 0.006 + (ignVal - 0.5) * 0.004;
  float band = 0.065 * clamp(amount, 0.0, 1.0);
  float inside = step(band + rag, edge);
  float bleed = (1.0 - smoothstep(band + rag, band + rag + 0.006, edge)) * inside;
  vec3 margin = mix(col, vec3(0.14, 0.145, 0.155), bleed * 0.55);
  return mix(vec3(0.055, 0.058, 0.065), margin, inside);
}

vec3 applyThreeBeatImpact(
  vec3 col,
  float grad,
  float fiber,
  float ignVal,
  float eclipseRing,
  vec4 beatState,
  float fallbackFlash
) {
  float bid = beatState.x;
  float str = clamp(beatState.z, 0.0, 1.0);
  if (bid > 0.5 && bid < 1.5 && str > 0.001) {
    float sil = step(0.45 + (ignVal - 0.5) * 0.12 - grad * 0.35, 1.0 - luma(col));
    vec3 beat1 = mix(vec3(0.97, 0.95, 0.90), vec3(0.04, 0.045, 0.055), sil);
    return mix(col, beat1, str);
  }
  if (bid >= 1.5 && bid < 2.5 && str > 0.001) {
    float contour = step(0.28, grad + (ignVal - 0.5) * 0.12);
    vec3 rimCol = mix(vec3(0.97, 0.94, 0.86), vec3(0.95, 0.20, 0.13), step(0.55, fiber));
    vec3 beat2 = mix(vec3(0.035, 0.04, 0.05), rimCol, contour);
    beat2 = mix(beat2, vec3(1.0, 0.88, 0.62), clamp(eclipseRing, 0.0, 1.0));
    return mix(col, beat2, str);
  }
  float k = clamp(fallbackFlash, 0.0, 1.0);
  if (k <= 0.001) return col;
  vec3 inv = vec3(1.0) - col;
  vec3 bw = vec3(step(0.46 + (ignVal - 0.5) * 0.08, luma(inv)));
  return mix(col, mix(inv, bw, 0.78), k);
}
`;

export const INK_WORLD_FRAG_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform sampler2D uPaperTex;
uniform sampler2D uFluidTex;
uniform sampler2D uRadianceTex;
uniform sampler2D uSdfTex;
uniform sampler2D uMineralTex;
uniform float uSdfReady;
uniform float uPaletteFrom;
uniform float uPaletteTo;
uniform float uPaletteBlend;
uniform float uShatterDecay;
uniform vec2 uShatterOrigin;
uniform vec4 uShatter;
uniform vec2 uRayOrigin;
uniform vec4 uMiracleRays;
uniform vec2 uResolution;
uniform vec2 uCameraZoom;
uniform vec2 uCameraWorldPx;
uniform vec2 uPixelScale;
uniform vec4 uStages;
uniform vec4 uEffects;
uniform vec2 uOriginUV;
uniform vec3 uSeal;
uniform vec2 uEclipseOrigin;
uniform float uEclipseProgress;
uniform float uWaveRadius;
uniform float uImpactFlash;
uniform vec4 uBeatState;
uniform vec4 uVelocity;
uniform vec4 uInkMeta;
uniform vec4 uFluidMeta;
uniform vec4 uRadTransform;
uniform vec4 uRadMeta;
uniform vec4 uInkTune;
varying vec2 outPaperCoord;
varying vec2 outTexCoord;
${INK_SHADER_COMMON}
${INK_PAPER_STAGE}
${INK_MINERAL_STAGE}
${INK_SHATTER_STAGE}
${INK_GOD_RAYS_STAGE}
${INK_BACKLASH_COMPOSITE}
${INK_IMPACT_STAGE}
${INK_FLUID_COMPOSITE_CHUNK}
${INK_RADIANCE_COMPOSITE_CHUNK}
void main() {
  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  vec2 logicScale = max(uPixelScale, max(uCameraZoom, vec2(1.0)));
  vec2 logicPx = px * logicScale;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 lut = samplePaperLut(uPaperTex, outPaperCoord, uInkTune.y);
  float fiber = lut.r;
  float grain = lut.g;
  float blue = lut.b;
  vec2 worldPx = worldPaperPx(outPaperCoord, uInkTune.y);
  vec2 anchoredPx = floor(uCameraWorldPx + outTexCoord * (uResolution / logicScale));
  float ignVal = ign(worldPx);

  vec4 eclipse = computeEclipseLens(outTexCoord, uEclipseOrigin, aspect, uEclipseProgress, fiber);
  vec4 shatter = shatterInk(outTexCoord, eclipse.xy, logicPx, px, uShatterOrigin, uShatter, uShatterDecay, aspect);
  vec2 uv = shatter.xy;
  vec4 base = texture2D(uMainSampler, uv);
  if (uEffects.y > 0.001 && uShatter.x <= 0.001) {
    vec2 shift = vec2(uEffects.y * 6.0 * px.x, 0.0);
    base.r = texture2D(uMainSampler, uv + shift).r;
    base.b = texture2D(uMainSampler, uv - shift).b;
  }

  float grad = sampleBoilGradient(uMainSampler, uv, px, uInkMeta.x, uInkMeta.z, uEffects.w);
  float effStage = uStages.x;
  float waveEdge = 0.0;
  float w = min(uStages.z, uWaveRadius);
  if (w < 2.0) {
    vec2 waveCenter = uEclipseProgress > 0.001 && uEclipseProgress < 1.0 ? uEclipseOrigin : uOriginUV;
    float wNoise = (fiber - 0.5) * 0.08 + (ign(mod(anchoredPx, 64.0)) - 0.5) * 0.025;
    float d = length((uv - waveCenter) * vec2(aspect, 1.0)) + wNoise;
    effStage = mix(uStages.y, uStages.x, 1.0 - smoothstep(w - 0.03, w + 0.015, d));
    float frontW = max(3.0 * length(logicPx), 0.012);
    waveEdge = step(w - frontW, d) * (1.0 - step(w + frontW * 0.45, d)) * step(0.01, w) * step(w, 1.38);
  }
  float sealRing = 0.0;
  if (uSeal.z > 0.001) {
    float sDist = length((uv - uSeal.xy) * vec2(aspect, 1.0)) + (fiber - 0.5) * 0.012;
    effStage *= smoothstep(uSeal.z - 0.012, uSeal.z + 0.006, sDist);
    sealRing = smoothstep(uSeal.z - 0.008, uSeal.z, sDist) * (1.0 - smoothstep(uSeal.z, uSeal.z + 0.009, sDist));
  }

  vec3 col = applyInkStage(base.rgb, effStage, grad, fiber, grain, blue, worldPx, uVelocity, uEffects.z, uInkTune);
  float exempt = 0.0;
  if (effStage > 0.001 || uMiracleRays.x > 0.001) {
    exempt = clamp(chromaticExempt(base.rgb, max(3.0, effStage), 0.0).x * uInkTune.w, 0.0, 1.0);
  }
  if (uPaletteFrom >= 0.0 || uPaletteTo >= 0.0)
    col = applyInkMinerals(uMineralTex, col, base.rgb, effStage, grad, uPaletteFrom, uPaletteTo, uPaletteBlend, exempt);
  col = applyInkFluid(col, uv, logicPx, effStage, fiber, ignVal, uFluidTex, uFluidMeta, uVelocity);
  col = applyInkRadiance(col, uv, logicPx, uRadTransform, uRadMeta, fiber, ignVal, uRadianceTex, uSdfTex);
  if (uInkMeta.z > 0.001 && effStage >= 3.0) {
    float outline = smoothstep(0.45, 0.95, grad * uInkTune.x) * uInkMeta.z * clamp(effStage - 2.0, 0.0, 1.0);
    col = mix(col, vec3(0.06, 0.065, 0.075), outline * 0.34 * (1.0 - exempt));
  }
  vec3 burnFront = mix(vec3(0.98, 0.24, 0.12), vec3(0.99, 0.96, 0.90), step(0.56, fiber + (ignVal - 0.5) * 0.2));
  vec3 edgeTint = mix(burnFront, vec3(0.95, 0.78, 0.36), uStages.w);
  col = mix(col, edgeTint, waveEdge * 0.92);
  col = mix(col, vec3(0.88, 0.16, 0.13), sealRing * 0.90);
  if (eclipse.z > 0.001) {
    vec3 einsteinCol = mix(vec3(0.96, 0.24, 0.14), vec3(1.0, 0.95, 0.84), smoothstep(0.35, 0.9, eclipse.z));
    col = mix(col, einsteinCol, clamp(eclipse.z * 0.92, 0.0, 1.0));
  }
  float rayJitter = (uMiracleRays.x > 0.001 || uShatter.x > 0.001)
    ? ign(mod(floor(outTexCoord / logicPx), 64.0)) : 0.0;
  col = applyInkGodRays(uMainSampler, uSdfTex, col, outTexCoord, logicPx, uRayOrigin,
    uMiracleRays, uRadTransform, uSdfReady, aspect, rayJitter, exempt);
  col = applyInkLetterbox(col, outTexCoord, uInkMeta.y, fiber, grain, ignVal);
  col = applyThreeBeatImpact(col, grad, fiber, ignVal, eclipse.z, uBeatState, max(uEffects.x, uImpactFlash));
  float matte = step(0.065 * uInkMeta.y, min(outTexCoord.y, 1.0 - outTexCoord.y));
  if (shatter.z > 0.001 || shatter.w > 0.001)
    col = inkCrackLight(col, shatter.zw * matte, uMiracleRays.z, fiber, rayJitter);
  col = applyInkBacklash(col, outTexCoord, logicPx, aspect);
  gl_FragColor = vec4(col, base.a);
}
`;
