/** GLSL ES 1.00 shared color math, IGN dithering, world-pixel anchor & chromatic exemption. */
export const INK_SHADER_COMMON = `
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

float ign(vec2 coord) {
  return fract(52.9829189 * fract(dot(coord, vec2(0.06711056, 0.00583715))));
}

float hueBand(float h, float lo, float hi) {
  return smoothstep(lo - 0.04, lo + 0.02, h) * (1.0 - smoothstep(hi - 0.02, hi + 0.04, h));
}

vec2 worldPaperPx(vec2 paperCoord, float paperScale) {
  return mod(floor(paperCoord * paperScale * 64.0 + 1.0e-4), 64.0);
}

vec2 snapLogicUv(vec2 uv, vec2 logicPx) {
  vec2 p = max(logicPx, vec2(1.0e-4));
  return (floor(uv / p) + 0.5) * p;
}

// Returns vec2(exemptionMask, isMoltenGold) for vermilion stamps, danger tells, lantern cores & rifts.
vec2 chromaticExempt(vec3 col, float stage, float tooth) {
  if (stage <= 2.0) return vec2(0.0);
  float chroma = col.r - min(col.g, col.b);
  float sat = chroma / max(col.r, 1.0e-4);
  float redDist = abs(col.g - col.b) / (6.0 * chroma + 1.0e-4);
  float vermilion = smoothstep(0.46, 0.58, sat) * smoothstep(0.30, 0.37, col.r) *
    (1.0 - smoothstep(0.035, 0.065, redDist + tooth * 0.5));
  float warmHue = smoothstep(0.24, 0.42, col.r - col.b) * smoothstep(0.26, 0.38, col.g) *
    smoothstep(0.55, 0.70, col.r) * step(col.b, 0.36);
  float gold = warmHue * (1.0 - vermilion);
  return vec2(clamp(max(vermilion, gold * 0.92), 0.0, 1.0), gold);
}
`;
