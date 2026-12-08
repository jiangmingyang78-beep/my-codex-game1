/** WebGL 1 GLSL shaders for Jump Flood SDF, 2D Radiance Cascades & IGN SDF edge VFX. */

export const INK_JFA_SEED_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uGridTex;
uniform float uPolarityInvert;
varying vec2 vUv;

void main() {
  vec4 g = texture2D(uGridTex, vUv);
  bool glyph = abs(g.a - 0.502) < 0.16;
  bool occ = uPolarityInvert > 0.5 ? (g.a > 0.7 && g.r < 0.4) : (g.b > 0.5);
  gl_FragColor = (occ || glyph)
    ? vec4(vUv.x, vUv.y, 1.0, glyph ? 0.5 : 1.0)
    : vec4(0.0);
}
`;

export const INK_JFA_STEP_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uSeedTex;
uniform float uStep;
uniform float uInvSize;
varying vec2 vUv;

void main() {
  vec4 best = texture2D(uSeedTex, vUv);
  float bestDist = best.b > 0.5 ? dot(vUv - best.xy, vUv - best.xy) : 99.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 offset = vec2(float(dx), float(dy)) * uStep * uInvSize;
      vec4 cand = texture2D(uSeedTex, clamp(vUv + offset, vec2(0.004), vec2(0.996)));
      if (cand.b > 0.5) {
        vec2 d = vUv - cand.xy;
        float dist2 = dot(d, d);
        if (dist2 < bestDist) {
          bestDist = dist2;
          best = cand;
        }
      }
    }
  }
  gl_FragColor = best;
}
`;

export const INK_SDF_FINAL_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uSeedTex;
uniform sampler2D uGridTex;
uniform float uPolarityInvert;
varying vec2 vUv;

void main() {
  vec4 seed = texture2D(uSeedTex, vUv);
  vec4 g = texture2D(uGridTex, vUv);
  float distNorm = seed.b > 0.5 ? clamp(length(vUv - seed.xy) * 4.0, 0.0, 1.0) : 1.0;
  float inside = (uPolarityInvert > 0.5 ? (g.a > 0.7 && g.r < 0.4) : (g.b > 0.5)) ? 1.0 : 0.0;
  float seedType = seed.b > 0.5 ? seed.a : 1.0;
  float emit = step(0.15, max(g.r, g.g));
  gl_FragColor = vec4(distNorm, inside, seedType, emit);
}
`;

export const INK_RADIANCE_CASCADE_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uSdfTex;
uniform sampler2D uGridTex;
uniform sampler2D uUpperTex;
uniform float uCascadeIdx;
uniform float uCascadeCount;
uniform float uPolarityInvert;
varying vec2 vUv;

void main() {
  float rStart = 0.0;
  float rEnd = 0.06;
  if (uCascadeIdx > 0.5 && uCascadeIdx < 1.5) {
    rStart = 0.06; rEnd = 0.16;
  } else if (uCascadeIdx >= 1.5 && uCascadeIdx < 2.5) {
    rStart = 0.16; rEnd = 0.34;
  } else if (uCascadeIdx >= 2.5) {
    rStart = 0.34; rEnd = 0.62;
  }

  vec3 accum = vec3(0.0);
  float avgTrans = 0.0;
  float baseAng = uCascadeIdx * 0.392699 + 0.196349;
  for (int r = 0; r < 4; r++) {
    float ang = baseAng + float(r) * 1.5707963;
    vec2 dir = vec2(cos(ang), sin(ang));
    float t = rStart;
    float trans = 1.0;
    vec3 rayCol = vec3(0.0);
    for (int s = 0; s < 6; s++) {
      if (t >= rEnd || trans <= 0.05) break;
      vec2 p = clamp(vUv + dir * t, vec2(0.004), vec2(0.996));
      vec4 g = texture2D(uGridTex, p);
      vec4 sdf = texture2D(uSdfTex, p);
      vec3 emitCol = vec3(g.r, g.g, max(0.0, g.g * 0.72 - g.r * 0.18));
      if (uPolarityInvert > 0.5 && g.b > 0.5) emitCol += vec3(0.18, 0.22, 0.28);
      float occ = uPolarityInvert > 0.5
        ? ((g.a > 0.7 && g.r < 0.4) ? 1.0 : 0.0)
        : (g.b > 0.5 ? 1.0 : 0.0);
      rayCol += emitCol * trans * 0.58;
      trans *= (1.0 - occ * 0.72);
      t += max(0.014, sdf.r * 0.24);
    }
    accum += rayCol;
    avgTrans += trans;
  }
  vec4 res = vec4(accum * 0.25, avgTrans * 0.25);
  if (uCascadeIdx < uCascadeCount - 0.5) {
    vec4 upper = texture2D(uUpperTex, vUv);
    res.rgb += upper.rgb * res.a * 0.80;
    res.a *= mix(1.0, upper.a, 0.5);
  }
  gl_FragColor = clamp(res, vec4(0.0), vec4(1.0));
}
`;

export const INK_RADIANCE_COMPOSITE_CHUNK = `
// Samples 2D Radiance Cascades & JFA SDF (free d in [0, 3px] ink halo & vermilion glyph rim).
vec3 applyInkRadiance(
  vec3 col,
  vec2 uv,
  vec2 logicPx,
  vec4 radTransform,
  vec4 radMeta,
  float fiber,
  float ignVal,
  sampler2D radTex,
  sampler2D sdfTex
) {
  float strength = clamp(radMeta.x, 0.0, 1.0);
  if (strength <= 0.001) return col;
  vec2 px = max(logicPx, vec2(1.0e-4));
  vec2 snappedUV = (floor(uv / px) + 0.5) * px;
  vec2 gridUV = vec2(
    snappedUV.x * radTransform.x + radTransform.z,
    (1.0 - snappedUV.y) * radTransform.y + radTransform.w
  );
  if (gridUV.x < 0.01 || gridUV.x > 0.99 || gridUV.y < 0.01 || gridUV.y > 0.99) {
    return col;
  }
  vec4 rad = texture2D(radTex, gridUV);
  vec4 sdf = texture2D(sdfTex, gridUV);
  float lightMag = max(rad.r, max(rad.g, rad.b));
  float shadow = mix(0.62, 1.18, clamp(rad.a * 0.65 + lightMag * 0.55, 0.0, 1.0));
  vec3 outCol = col * mix(1.0, shadow, strength * 0.72);
  vec3 tint = radMeta.y > 0.5
    ? mix(rad.rgb, vec3(0.76, 0.84, 0.96), 0.35)
    : rad.rgb;
  float glowStep = step(0.14 + (ignVal - 0.5) * 0.14, lightMag);
  outCol += tint * glowStep * 0.42 * strength;

  // Free SDF edge VFX within d in [0, 3px] of ink walls or vermilion seal/rift contours.
  float distPx = sdf.r * radMeta.z;
  if (distPx <= 3.0) {
    float rim = step(distPx, 2.2 + (fiber - 0.5) * 1.4 + (ignVal - 0.5) * 0.8);
    if (sdf.b > 0.75) {
      outCol = mix(outCol, vec3(0.05, 0.055, 0.065), rim * 0.62 * strength);
    } else if (sdf.b > 0.25) {
      outCol = mix(outCol, vec3(0.96, 0.22, 0.14), rim * 0.86 * strength);
    }
  }
  return clamp(outCol, vec3(0.0), vec3(1.0));
}
`;
