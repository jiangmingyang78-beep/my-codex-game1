export const BACKLASH_WIDTH = 128;
export const BACKLASH_HEIGHT = 72;
export const BACKLASH_RIFT_LIMIT = 8;

const RIFTS = `
uniform vec2 uBacklashRifts[${BACKLASH_RIFT_LIMIT}];
float closestBacklashRift(vec2 uv, vec2 scale, float count) {
  float d2 = 9999.0;
  for (int i = 0; i < ${BACKLASH_RIFT_LIMIT}; i++) {
    if (float(i) >= count) break;
    vec2 d = (uv - uBacklashRifts[i]) * scale;
    d2 = min(d2, dot(d, d));
  }
  return d2;
}
`;

export const INK_BACKLASH_STEP = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uState;
uniform vec3 uRates;
uniform vec4 uRiftBounds;
uniform float uBacklashRiftCount;
${RIFTS}

vec2 concentration(vec2 uv) {
  vec4 rgba = texture2D(uState, uv);
  return rgba.rg + rgba.ba / 255.0;
}

void main() {
  vec2 texel = vec2(1.0 / ${BACKLASH_WIDTH}.0, 1.0 / ${BACKLASH_HEIGHT}.0);
  vec2 screenEdge = min(vUv, 1.0 - vUv);
  bool byRift = uBacklashRiftCount > 0.0 && all(greaterThanEqual(vUv, uRiftBounds.xy))
    && all(lessThanEqual(vUv, uRiftBounds.zw));
  // Keep a diffusion gutter around the visible edge and active rifts. The remote
  // interior stays at equilibrium, avoiding five texture taps on quiet pixels.
  if (min(screenEdge.x, screenEdge.y) > 0.125 && !byRift) {
    gl_FragColor = vec4(1.0, 0.0, 0.0, 0.0);
    return;
  }
  vec2 c = concentration(vUv);
  vec2 lap = concentration(vUv + vec2(texel.x, 0.0))
    + concentration(vUv - vec2(texel.x, 0.0))
    + concentration(vUv + vec2(0.0, texel.y))
    + concentration(vUv - vec2(0.0, texel.y)) - 4.0 * c;
  float reaction = c.x * c.y * c.y;
  vec2 next = c + vec2(0.177, 0.084) * lap + vec2(
    uRates.x * (1.0 - c.x) - reaction,
    reaction - (uRates.x + uRates.y) * c.y
  );

  vec2 corner = screenEdge / texel - vec2(2.7, 3.2);
  float cornerD2 = dot(corner, corner);
  float seed = 0.0;
  if (cornerD2 < 23.0) {
    float noise = fract(52.9829189 * fract(dot(floor(vUv / texel), vec2(0.06711056, 0.00583715))));
    float radius = 1.35 + 2.5 * uRates.z + noise * 0.9;
    seed = step(cornerD2, radius * radius);
  }
  if (byRift) seed = max(seed, step(closestBacklashRift(vUv, 1.0 / texel, uBacklashRiftCount), 2.5 + 5.2 * uRates.z));
  next = clamp(mix(next, vec2(0.44, 0.30), seed * 0.34), 0.0, 1.0);
  // Store two normalized concentrations as two high/low byte pairs in RGBA8.
  vec2 low = fract(next * 255.0);
  gl_FragColor = vec4(next - low / 255.0, low);
}
`;

export const INK_BACKLASH_COMPOSITE = `
uniform sampler2D uBacklashTex;
uniform vec4 uInkParams1;
${RIFTS}

vec3 applyInkBacklash(vec3 col, vec2 uv, vec2 logicPx, float aspect) {
  // The central 81% of both dimensions is completely untouched (65.6% of the frame).
  vec2 edge = min(uv, 1.0 - uv);
  if (uInkParams1.x <= 0.001 || min(edge.x, edge.y) >= 0.095) return col;
  vec2 p = snapLogicUv(uv, logicPx);
  vec2 c = min(p, 1.0 - p);
  float fiber = ign(mod(floor(p / logicPx), 64.0));
  float vignette = 1.0 - smoothstep(0.035, 0.095, min(c.x, c.y));
  float reach = 1.0 - smoothstep(0.015, mix(0.073, 0.36, uInkParams1.x), max(c.x, c.y));
  float amount;
  if (uInkParams1.y > 0.5) {
    vec4 state = texture2D(uBacklashTex, p);
    amount = (state.g + state.a / 255.0) * 3.6;
  } else {
    vec2 twig = c * vec2(aspect, 1.0);
    float branch = abs(sin(twig.x * 147.0 + sin(twig.y * 44.0) * 1.7)
      * sin(twig.y * 133.0 - twig.x * 56.0));
    amount = smoothstep(0.49, 0.93, branch) * reach;
  }
  float ring = sqrt(closestBacklashRift(p, vec2(aspect, 1.0), uInkParams1.z));
  float rim = smoothstep(0.017, 0.025, ring) * (1.0 - smoothstep(0.04, 0.055, ring));
  float tooth = (fiber - 0.5) * 0.25;
  float density = amount * max(vignette * reach, rim) + rim * amount * 0.18;
  float ink = step(0.37 + tooth, density);
  float frost = (1.0 - ink) * step(0.23 + tooth, density);
  col = mix(col, vec3(0.93, 0.91, 0.86), frost * uInkParams1.x * 0.38);
  return mix(col, vec3(0.045, 0.052, 0.059), ink * uInkParams1.x * 0.79);
}
`;
