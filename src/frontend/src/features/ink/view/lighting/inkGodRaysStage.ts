/** Quantized screen-space radial scattering over the S2 signed-distance texture. */
export const INK_GOD_RAYS_STAGE = `
float rayOcclusion(
  sampler2D sceneTex, sampler2D sdfTex, vec2 uv, vec2 logicPx, vec4 transform, float hasSdf
) {
  vec2 sampleUV = snapLogicUv(uv, logicPx);
  if (sampleUV.x <= 0.0 || sampleUV.y <= 0.0 || sampleUV.x >= 1.0 || sampleUV.y >= 1.0) return 0.0;
  if (hasSdf > 0.5) {
    // S2 stores distance in R and occluder coverage in G. Red is not a blocker.
    vec2 gridUV = vec2(sampleUV.x, 1.0 - sampleUV.y) * transform.xy + transform.zw;
    if (all(greaterThanEqual(gridUV, vec2(0.0))) && all(lessThanEqual(gridUV, vec2(1.0)))) {
      return smoothstep(0.33, 0.72, texture2D(sdfTex, gridUV).g);
    }
  }
  float y = luma(texture2D(sceneTex, sampleUV).rgb);
  return 0.75 * (1.0 - smoothstep(0.12, 0.52, y));
}

vec3 applyInkGodRays(
  sampler2D sceneTex, sampler2D sdfTex, vec3 col, vec2 uv, vec2 logicPx, vec2 origin,
  vec4 rays, vec4 transform, float hasSdf, float aspect, float jitter, float exempt
) {
  float taps = rays.y;
  if (rays.x <= 0.001 || taps < 1.0 || exempt >= 0.999) return col;
  vec2 p = snapLogicUv(uv, logicPx);
  vec2 delta = (p - origin) * vec2(aspect, 1.0);
  float distanceToLight = length(delta);
  // A broad skylight fan or a narrower, upward lantern fan.
  float fan = delta.x / (abs(delta.y) + mix(0.28, 0.15, rays.w));
  float wedge = 1.0 - smoothstep(0.72, 1.65, abs(fan));
  float down = mix(1.0, smoothstep(-0.18, 0.17, delta.y), rays.w);
  float stripes = 0.5 + 0.5 * cos(fan * 12.9 + 0.72 * sin(fan * 5.0));
  float beams = stripes * stripes * stripes * wedge * down;
  float range = (1.0 - smoothstep(0.08, mix(1.43, 0.75, rays.w), distanceToLight));
  if (beams * range < 0.003) return col;

  float transmission = 1.0;
  float light = 0.0;
  vec2 stepUV = (origin - p) / taps;
  for (int i = 0; i < 20; i++) {
    if (float(i) >= taps || transmission < 0.03) break;
    vec2 sampleUV = p + stepUV * (float(i) + mix(0.12, 0.9, jitter));
    float blocked = rayOcclusion(sceneTex, sdfTex, sampleUV, logicPx, transform, hasSdf);
    transmission *= 1.0 - blocked * (3.4 / taps);
    light += transmission * (1.0 - blocked * 0.56);
  }
  float scatter = (light / taps) * mix(0.24, 1.0, transmission);
  float amount = rays.x * range * beams * scatter * (1.0 - exempt);
  vec3 tint = mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.28, 0.16),
    rays.z * (0.25 + 0.75 * smoothstep(-0.7, 0.5, fan)));
  return clamp(col + (1.0 - col) * tint * amount, 0.0, 1.0);
}
`;
