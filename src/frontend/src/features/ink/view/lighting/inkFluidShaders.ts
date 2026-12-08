/** WebGL 1 GLSL shaders: 1-pass analytic divergence-free Curl + Splat + Advection + IGN composite. */

export const INK_FLUID_VERT = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const INK_FLUID_STEP_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uState;
uniform vec2 uAspect;
uniform vec2 uScrollShift;
uniform float uDt;
uniform float uTime;
uniform float uVelDamp;
uniform float uDyeDamp;
uniform int uCount;
uniform vec4 uSplatPos[4];
uniform vec4 uSplatForce[4];
uniform float uRadial[4];
varying vec2 vUv;

// Analytic divergence-free 2D curl flow (du/dx + dv/dy == 0) replacing 20-pass Jacobi solve.
vec2 curlFlow(vec2 uv, float t) {
  float px = uv.x * 7.0;
  float py = uv.y * 4.0;
  float a1 = px + t * 1.3;
  float b1 = py - t * 1.1;
  float c2 = px * 1.9 - py * 1.7 + t * 2.0;
  float dpsiDx = 7.0 * cos(a1) * cos(b1) + 0.5 * 13.3 * cos(c2);
  float dpsiDy = -4.0 * sin(a1) * sin(b1) - 0.5 * 6.8 * cos(c2);
  return vec2(dpsiDy, -dpsiDx) * 0.035;
}

void main() {
  vec4 cur = texture2D(uState, vUv);
  vec2 curVel = (cur.rg - 0.5) * 2.0 + curlFlow(vUv, uTime);
  vec2 backUv = clamp(vUv + uScrollShift - curVel * uDt * 0.42, vec2(0.002), vec2(0.998));
  float edgeFade =
    smoothstep(0.0, 0.03, backUv.x) * smoothstep(0.0, 0.03, 1.0 - backUv.x) *
    smoothstep(0.0, 0.03, backUv.y) * smoothstep(0.0, 0.03, 1.0 - backUv.y);
  vec4 adv = texture2D(uState, backUv);
  vec2 vel = ((adv.rg - 0.5) * 2.0) * uVelDamp * edgeFade + curlFlow(backUv, uTime) * 0.14;
  float ink = adv.b * uDyeDamp * edgeFade;
  float verm = adv.a * max(uDyeDamp - 0.04, 0.0) * edgeFade;

  for (int i = 0; i < 4; i++) {
    float active = step(float(i) + 0.5, float(uCount));
    vec4 pos = uSplatPos[i];
    vec4 force = uSplatForce[i];
    vec2 delta = (vUv - pos.xy) * uAspect;
    float r = max(pos.z, 0.005);
    float d2 = dot(delta, delta);
    float w = exp(-d2 / (r * r)) * active;
    vec2 dir = delta / max(sqrt(d2), 1.0e-4);
    vec2 tangent = vec2(-dir.y, dir.x);
    vel += (force.xy + dir * uRadial[i] + tangent * pos.w) * w;
    ink += force.z * w;
    verm += force.w * w;
  }
  vel = clamp(vel, vec2(-1.0), vec2(1.0));
  gl_FragColor = vec4(vel * 0.5 + 0.5, clamp(ink, 0.0, 1.0), clamp(verm, 0.0, 1.0));
}
`;

export const INK_FLUID_COMPOSITE_CHUNK = `
vec4 proceduralCurlFluid(vec2 snappedUV, float timeSec, vec4 velocity) {
  vec2 p = snappedUV * vec2(7.0, 4.0);
  float a = sin(p.x + timeSec * 1.4) * cos(p.y - timeSec * 1.1);
  float b = cos(p.x * 1.9 - p.y * 1.6 + timeSec * 2.1);
  vec2 v = vec2(a - b, a + b) * 0.35 + velocity.xy * velocity.z * 0.35;
  float ink = clamp(0.28 + 0.24 * a * b + velocity.w * 0.32, 0.0, 1.0);
  float verm = clamp(velocity.w * max(0.0, b) * 0.65, 0.0, 1.0);
  return vec4(clamp(v * 0.5 + 0.5, 0.0, 1.0), ink, verm);
}

// Samples 1/4-res fluid field on logical pixel grid and composites with IGN hard steps (zero soft blur).
vec3 applyInkFluid(
  vec3 col,
  vec2 uv,
  vec2 logicPx,
  float stage,
  float fiber,
  float ignVal,
  sampler2D fluidTex,
  vec4 fluidMeta,
  vec4 velocity
) {
  float k = clamp(fluidMeta.x * fluidMeta.z, 0.0, 1.0);
  if (k <= 0.001 || stage < 2.0) return col;
  vec2 px = max(logicPx, vec2(1.0e-4));
  vec2 snappedUV = (floor(uv / px) + 0.5) * px;
  vec4 fluid = fluidMeta.y > 0.5
    ? proceduralCurlFluid(snappedUV, fluidMeta.w, velocity)
    : texture2D(fluidTex, snappedUV);
  vec2 fVel = (fluid.rg - 0.5) * 2.0;
  float spd = length(fVel);
  float energy = spd * 0.62 + fluid.b * 0.55;
  float thresh = mix(0.62, 0.24, k) + (ignVal - 0.5) * 0.16 + (1.0 - fiber) * 0.10;
  float sootStep = step(thresh + 0.20, energy);
  float smokeStep = step(thresh, energy) * (1.0 - sootStep);
  float flyingWhite = step(0.30 + (ignVal - 0.5) * 0.16, spd * 0.68 + (fiber - 0.5) * 0.26) *
    step(0.18, energy);
  float vermSpark = step(0.18 + (ignVal - 0.5) * 0.14, fluid.a);
  vec3 outCol = mix(col, vec3(0.46, 0.48, 0.46), smokeStep * 0.72 * k);
  outCol = mix(outCol, vec3(0.06, 0.065, 0.075), sootStep * 0.88 * k);
  outCol = mix(outCol, vec3(0.95, 0.92, 0.85), flyingWhite * (1.0 - sootStep * 0.4) * 0.84 * k);
  return mix(outCol, vec3(0.92, 0.19, 0.13), vermSpark * 0.90 * k);
}
`;
