/** GLSL ES 1.00 rice-paper LUT sampling, 3-tier sumi absorption, wet rim & flying-white stage. */
export const INK_PAPER_STAGE = `
vec3 samplePaperLut(sampler2D paperTex, vec2 paperCoord, float paperScale) {
  return texture2D(paperTex, fract(paperCoord * paperScale)).rgb;
}

vec3 applyInkStage(
  vec3 col,
  float stage,
  float grad,
  float fiber,
  float grain,
  float blue,
  vec2 worldPx,
  vec4 velocity,
  float dryness,
  vec4 inkTune
) {
  if (stage <= 0.001) return col;
  float edgeScale = inkTune.x;
  float kasureThresh = inkTune.z;
  float vermBoost = inkTune.w;
  float g = grad * edgeScale;
  float n = ign(worldPx);
  float tooth = (fiber - 0.5) * 0.028 + (grain - 0.5) * 0.012 + (n - 0.5) * 0.016;
  vec2 exempt = chromaticExempt(col, stage, tooth);
  float red = clamp(exempt.x * vermBoost, 0.0, 1.0);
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
    hsv.y *= 1.0 - s3 * (1.0 - red * 0.90) * 0.96;
    staged = hsv2rgb(hsv);
    staged = mix(staged, vec3(luma(staged)) * vec3(0.88, 0.93, 0.97), s3 * 0.44 * (1.0 - s4));
    staged *= 1.0 - min(g * 1.9, 0.30) * min(stage * 0.3, 1.0);
  }
  vec3 vermilion = mix(col * 1.16, vec3(0.92, 0.17, 0.12), 0.40);
  vec3 molten = mix(col * 1.15, vec3(1.0, 0.72, 0.22), 0.34);
  vec3 protectedCol = mix(vermilion, molten, exempt.y);
  if (s4 <= 0.0) return mix(staged, protectedCol, red * 0.88 * s3);

  float y = luma(col);
  float dither = (blue - 0.5) * (0.08 + 0.06 * dryness) + (fiber - 0.5) * 0.10 + (n - 0.5) * 0.055;
  float thresh = 0.48 + dither;
  float inkBase = 1.0 - smoothstep(thresh - 0.085, thresh + 0.085, y);
  float tierDark = smoothstep(0.62, 0.82, inkBase + g * 0.45);
  float tierMid = smoothstep(0.18, 0.44, inkBase + g * 0.25);
  float density = mix(0.0, mix(0.38, 1.05, tierDark), tierMid);
  float rim = smoothstep(-0.025, 0.035, y - thresh) * (1.0 - smoothstep(0.035, 0.105, y - thresh));
  density += rim * min(g * 2.8, 1.0) * (0.18 + 0.10 * grain);
  density *= 1.0 + 1.50 * clamp(g * 4.5, 0.0, 1.0);
  // Pressure-sensitive Cunfa strokes: heavy charred ink on shadow edges, Kasure threads on lit edges.
  float cunfaShadow = 1.0 - smoothstep(0.22, 0.56, y);
  float cunfaDark = smoothstep(0.16, 0.62, g) * cunfaShadow;
  float cunfaBright = smoothstep(0.18, 0.58, g) * (1.0 - cunfaShadow);
  density += cunfaDark * (0.48 + 0.32 * fiber);
  density *= 1.0 - cunfaBright * step(0.54, fiber + (n - 0.5) * 0.16) * 0.55;
  float streakDrive = clamp(max(velocity.z, velocity.w) * dryness, 0.0, 1.0);
  float align = abs(dot(normalize(velocity.xy + vec2(0.001, 0.0)), vec2(fiber - 0.5, grain - 0.5)));
  float kasureMask = step(kasureThresh - 0.16 * streakDrive, fiber + align * 0.25 + (n - 0.5) * 0.12);
  density *= 1.0 - streakDrive * kasureMask * 0.82;
  density *= mix(1.0, 0.78 + 0.40 * grain, step(0.05, density));

  vec3 paperCol = vec3(0.94, 0.91, 0.83) * (0.96 + 0.06 * fiber);
  paperCol += smoothstep(0.72, 0.98, y) * (vec3(1.0) - paperCol) * 0.55;
  vec3 sootCol = vec3(0.07, 0.075, 0.085);
  vec3 smokeCol = vec3(0.58, 0.59, 0.56) * (0.95 + 0.08 * grain);
  vec3 absorbed = paperCol * exp(-density * vec3(2.85, 2.68, 2.45));
  vec3 threeTier = mix(paperCol, mix(smokeCol, sootCol, tierDark), tierMid);
  vec3 sumi = mix(threeTier, absorbed, 0.52);
  vec3 outCol = mix(staged, sumi, s4);
  return mix(outCol, protectedCol, red * 0.92);
}
`;
