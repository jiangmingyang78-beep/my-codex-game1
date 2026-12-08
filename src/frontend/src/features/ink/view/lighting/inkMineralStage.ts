import {
  MINERAL_LUT_HEIGHT,
  MINERAL_LUT_WIDTH,
  MINERAL_PALETTE,
} from "./inkMineralPalette";

export const INK_MINERAL_STAGE = `
vec3 mineralTone(sampler2D atlas, vec3 col, float row, float grad, float stage) {
  if (row < 0.0) return col;
  // The crest of a gold ridge falls onto the cinnabar shoulder of the same ramp.
  float gold = step(${MINERAL_PALETTE.jinbi - 0.5}, row);
  float y = luma(col);
  float ridge = smoothstep(0.24, 1.0, grad) * gold * 0.21;
  float tone = clamp(y - ridge * smoothstep(0.28, 0.7, y), 0.0, 1.0);
  float index = floor(tone * ${MINERAL_LUT_WIDTH - 1}.0 + 0.5);
  vec3 mineral = texture2D(atlas, vec2(
    (index + 0.5) / ${MINERAL_LUT_WIDTH}.0,
    (row + 0.5) / ${MINERAL_LUT_HEIGHT}.0
  )).rgb;
  // Keep local pigment and lighting separation through every graded ramp.
  float strength = row < 1.5 ? 0.66 : (gold > 0.5 ? 0.78 : 0.54);
  return mix(col, mineral, strength * smoothstep(0.0, 0.65, stage));
}

vec3 applyInkMinerals(
  sampler2D atlas, vec3 col, vec3 base, float stage, float grad,
  float from, float to, float blend, float exempt
) {
  vec3 graded = mineralTone(atlas, col, to, grad, stage);
  if (from != to && blend < 0.999) {
    graded = mix(mineralTone(atlas, col, from, grad, stage), graded, blend);
  }
  vec3 protectedCol = mix(base, col, smoothstep(2.0, 3.0, stage));
  return mix(graded, protectedCol, exempt);
}
`;
