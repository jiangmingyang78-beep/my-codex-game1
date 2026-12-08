/** One Voronoi evaluation in the existing screen pass, only during a rupture. */
export const INK_SHATTER_STAGE = `
vec2 shatterHash(vec2 cell, float seed) {
  vec3 p = fract((cell.xyx + seed) * vec3(0.1031, 0.11369, 0.13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.xx + p.yz) * p.zy);
}

vec4 shatterInk(
  vec2 uv, vec2 lensUV, vec2 logicPx, vec2 texel, vec2 origin, vec4 shatter, float progress, float aspect
) {
  if (shatter.x <= 0.001) return vec4(lensUV, 0.0, 0.0);
  vec2 pixelUV = snapLogicUv(uv, logicPx);
  vec2 delta = (pixelUV - origin) * vec2(aspect, 1.0);
  float strata = ign(mod(floor(pixelUV / logicPx), 64.0));
  float distanceToOrigin = length(delta) + (strata - 0.5) * 0.033;
  float radius = mix(0.24, 2.05, smoothstep(0.0, 0.27, progress));
  float reveal = 1.0 - smoothstep(radius - 0.08, radius + 0.035, distanceToOrigin);
  float mend = 2.1 * smoothstep(0.31, 1.0, progress);
  float closed = smoothstep(0.30, 0.46, progress) *
    (1.0 - smoothstep(mend - 0.09, mend + 0.08, distanceToOrigin));
  float strength = shatter.x * reveal * (1.0 - closed);
  if (strength <= 0.001) return vec4(lensUV, 0.0, 0.0);

  vec2 grid = vec2(shatter.w > 0.5 ? 5.0 : 4.0, 4.0);
  vec2 p = clamp(pixelUV, vec2(0.0), vec2(0.999)) * grid;
  vec2 home = floor(p);
  float nearest = 9.0;
  float secondNearest = 9.0;
  vec2 winner = vec2(0.0);
  // With jitter bounded to [0.35, 0.65], sites outside this neighborhood cannot be closest or second closest.
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 cell = home + vec2(float(dx), float(dy));
      if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= grid.x || cell.y >= grid.y) continue;
      vec2 hash = shatterHash(cell, shatter.y);
      vec2 v = cell + 0.35 + hash * 0.30 - p;
      float d = dot(v, v);
      if (d < nearest) {
        secondNearest = nearest;
        nearest = d;
        winner = hash;
      } else {
        secondNearest = min(secondNearest, d);
      }
    }
  }

  float logicCell = 1.0 / max(grid.x * logicPx.x, grid.y * logicPx.y);
  float gap = (sqrt(secondNearest) - sqrt(nearest)) * logicCell;
  float crack = (1.0 - smoothstep(0.26, 1.42, gap)) * strength;
  float gleam = (1.0 - smoothstep(1.35, 2.5, gap)) * strength - crack;
  vec2 direction = winner - 0.5;
  direction *= inversesqrt(max(dot(direction, direction), 1.0e-4));
  float amount = min(shatter.z, 1.0 + floor(3.0 * winner.y));
  float radiusPx = floor(amount * strength + 0.5);
  vec2 gridOffset = floor(abs(direction) * radiusPx + 0.5);
  if (dot(gridOffset, gridOffset) > radiusPx * radiusPx) {
    float horizontal = step(gridOffset.y, gridOffset.x);
    gridOffset -= vec2(horizontal, 1.0 - horizontal);
  }
  vec2 offset = sign(direction) * gridOffset;

  // Address exact source texel centers even when Phaser's render target uses linear filtering.
  vec2 warped = snapLogicUv(pixelUV + offset * logicPx, texel);
  warped = clamp(warped, texel * 0.5, vec2(1.0) - texel * 0.5);
  return vec4(warped, crack, max(0.0, gleam));
}

vec3 inkCrackLight(vec3 col, vec2 crack, float verm, float fiber, float jitter) {
  vec3 paper = vec3(1.0, 0.995, 0.972);
  vec3 cinnabar = vec3(1.0, 0.21, 0.125);
  float red = clamp(verm + (fiber - 0.5) * 0.5 + (jitter - 0.5) * 0.2, 0.0, 1.0);
  col = mix(col, cinnabar * 0.76, crack.y * 0.55);
  return mix(col, mix(paper, cinnabar, smoothstep(0.24, 0.75, red)), crack.x);
}
`;
