import assert from "node:assert/strict";
import test from "node:test";
import { InkFluidField } from "@/features/ink/view/lighting/InkFluidField";

function makeMockGl(opts: {
  halfFloat?: boolean;
  halfLinear?: boolean;
  fboComplete?: boolean;
  shaderCompile?: boolean;
} = {}) {
  const counts = { tex: 0, fbo: 0, prog: 0, buf: 0, draws: 0, freedTex: 0, freedFbo: 0, freedProg: 0, freedBuf: 0 };
  let id = 1;
  const base: Record<string, unknown> = {
    FRAMEBUFFER_COMPLETE: 0x8cd5,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    TEXTURE0: 0x84c0,
    TEXTURE2: 0x84c2,
    BLEND: 0x0be2,
    getExtension: (n: string) =>
      n === "OES_texture_half_float" && opts.halfFloat !== false
        ? { HALF_FLOAT_OES: 0x8d61 }
        : n === "OES_texture_half_float_linear" && opts.halfLinear !== false
          ? {}
          : null,
    createShader: () => ({ id: id++ }),
    createProgram: () => ({ id: id++ }),
    getProgramParameter: () => opts.shaderCompile !== false,
    getAttribLocation: () => 0,
    getUniformLocation: () => ({ id: id++ }),
    createTexture: () => (++counts.tex, { id: id++ }),
    deleteTexture: (t: unknown) => { if (t) counts.freedTex++; },
    createFramebuffer: () => (++counts.fbo, { id: id++ }),
    deleteFramebuffer: (f: unknown) => { if (f) counts.freedFbo++; },
    deleteProgram: (p: unknown) => { if (p) counts.freedProg++; },
    createBuffer: () => (++counts.buf, { id: id++ }),
    deleteBuffer: (b: unknown) => { if (b) counts.freedBuf++; },
    checkFramebufferStatus: () => (opts.fboComplete === false ? 0 : 0x8cd5),
    getParameter: () => assert.fail("Fluid step queried GL state"),
    isEnabled: () => assert.fail("Fluid step queried GL state"),
    drawArrays: () => counts.draws++,
  };
  let nextConst = 1000;
  const consts = new Map<string, number>();
  const gl = new Proxy(base, {
    get(target, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop in target) return target[prop];
      if (/^[A-Z0-9_]+$/.test(prop)) {
        if (!consts.has(prop)) consts.set(prop, nextConst++);
        return consts.get(prop);
      }
      return () => undefined;
    },
  }) as unknown as WebGLRenderingContext;
  return { gl, counts };
}

test("InkFluidField sizes grids, allocates Half-Float ping-pong FBOs, steps, and destroys cleanly", () => {
  const low = new InkFluidField(false, false);
  assert.deepEqual([low.width, low.height], [160, 90]);
  const high = new InkFluidField(true, false);
  assert.deepEqual([high.width, high.height], [240, 135]);

  const { gl, counts } = makeMockGl({ halfFloat: true, halfLinear: true });
  for (let i = 0; i < 18; i++) high.queueSplat(0.5, 0.5, 0.08, 0.2, -0.1, 0.4, 0.5, 0.2, 0.1);
  assert.equal(high.queuedCount, high.maxSplats);
  high.setFrameParams(1 / 60, 0.01, -0.02);
  high.step(gl);
  assert.equal(high.format, "halfFloat");
  assert.equal(high.vramBytes, 2 * 240 * 135 * 8);
  assert.equal(high.stepCount, 1);
  assert.equal(high.queuedCount, high.maxSplats - 4);
  assert.equal(counts.draws, 1); // single-pass divergence-free Curl + Advection + Splat
  assert.ok(high.getTexture());

  high.destroy(gl);
  assert.equal(high.vramBytes, 0);
  assert.equal(counts.freedTex, counts.tex);
  assert.equal(counts.freedFbo, counts.fbo);
  assert.equal(counts.freedProg, 1);
  assert.equal(counts.freedBuf, counts.buf);
});

test("InkFluidField falls back cleanly to RGBA8 and curlFallback on driver limits or compile failure", () => {
  const rgbaField = new InkFluidField(false, false);
  const noHalf = makeMockGl({ halfFloat: false });
  rgbaField.step(noHalf.gl);
  assert.equal(rgbaField.format, "rgba8");
  assert.equal(rgbaField.vramBytes, 2 * 160 * 90 * 4);
  rgbaField.destroy(noHalf.gl);

  const failField = new InkFluidField(false, false);
  const broken = makeMockGl({ shaderCompile: false });
  failField.step(broken.gl);
  assert.equal(failField.mode, "curlFallback");
  assert.equal(failField.getTexture(), null);
  assert.equal(broken.counts.freedTex, broken.counts.tex);
  assert.equal(broken.counts.freedFbo, broken.counts.fbo);
});

test("InkFluidField adaptive quality degrades full -> halfRate -> curlFallback and recovers", () => {
  const f = new InkFluidField(false, false);
  const { gl } = makeMockGl();
  f.step(gl);
  assert.equal(f.mode, "full");

  for (let i = 0; i < 12; i++) f.updateQuality(7.2, 58);
  assert.equal(f.mode, "halfRate");
  const before = f.stepCount;
  f.step(gl);
  f.step(gl);
  assert.equal(f.stepCount, before + 1);

  for (let i = 0; i < 24; i++) f.updateQuality(null, 42);
  assert.equal(f.mode, "curlFallback");
  assert.equal(f.getTexture(), null);

  for (let i = 0; i < 90; i++) f.updateQuality(2.1, 60);
  assert.equal(f.mode, "halfRate");
  for (let i = 0; i < 90; i++) f.updateQuality(2.1, 60);
  assert.equal(f.mode, "full");
  f.destroy(gl);
});

test("InkFluidField rebuilds its GPU state after a context is lost in curl fallback", () => {
  const f = new InkFluidField(false, false);
  const oldContext = makeMockGl();
  f.step(oldContext.gl);
  for (let i = 0; i < 36; i++) f.updateQuality(null, 42);
  assert.equal(f.mode, "curlFallback");

  f.discardLostContext();
  assert.equal(oldContext.counts.freedBuf, 0);
  assert.equal(f.getTexture(), null);

  const restored = makeMockGl();
  f.step(restored.gl);
  assert.equal(f.mode, "full");
  assert.equal(restored.counts.buf, 1);
  assert.equal(restored.counts.draws, 1);
  f.destroy(restored.gl);
});
