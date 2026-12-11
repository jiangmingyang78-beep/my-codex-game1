import assert from "node:assert/strict";
import test from "node:test";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import { InkRadiancePass } from "@/features/ink/view/lighting/InkRadiancePass";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import {
  INK_RADIANCE_GRID_SIZE,
  computeRadianceGridSignature,
  mapPolarityCell,
  packInkRadianceGrid,
} from "@/features/ink/sim/inkRadianceGrid";

function makeGlMock() {
  const c = { tex: 0, fbo: 0, prog: 0, buf: 0, uploads: 0, draws: 0, fTex: 0, fFbo: 0, fProg: 0, fBuf: 0 };
  const cascadeDraws: Array<{ size: number; upper: boolean }> = [];
  let currentSize = 0;
  let hasUpper: boolean | undefined;
  let id = 1;
  const base: Record<string, unknown> = {
    FRAMEBUFFER_COMPLETE: 0x8cd5, COMPILE_STATUS: 0x8b81, LINK_STATUS: 0x8b82,
    TEXTURE0: 0x84c0, createShader: () => ({ id: id++ }), getShaderParameter: () => true,
    createProgram: () => ({ id: id++ }), getProgramParameter: () => true,
    getAttribLocation: () => 0, getUniformLocation: (_p: unknown, name: string) => ({ id: id++, name }),
    createTexture: () => (++c.tex, { id: id++ }), deleteTexture: (t: unknown) => { if (t) c.fTex++; },
    createFramebuffer: () => (++c.fbo, { id: id++ }), deleteFramebuffer: (f: unknown) => { if (f) c.fFbo++; },
    deleteProgram: (p: unknown) => { if (p) c.fProg++; },
    createBuffer: () => (++c.buf, { id: id++ }), deleteBuffer: (b: unknown) => { if (b) c.fBuf++; },
    checkFramebufferStatus: () => 0x8cd5,
    getParameter: () => assert.fail("Radiance step queried GL state"),
    isEnabled: () => assert.fail("Radiance step queried GL state"),
    texSubImage2D: () => c.uploads++,
    viewport: (_x: number, _y: number, width: number) => { currentSize = width; },
    uniform1f: (location: { name: string }, value: number) => {
      if (location.name === "uHasUpper") hasUpper = value === 1;
    },
    drawArrays: () => {
      c.draws++;
      if (hasUpper === undefined) return;
      cascadeDraws.push({ size: currentSize, upper: hasUpper });
      hasUpper = undefined;
    },
  };
  let next = 1000;
  const map = new Map<string, number>();
  const gl = new Proxy(base, {
    get(t, p) {
      if (typeof p !== "string") return undefined;
      if (p in t) return t[p];
      if (/^[A-Z0-9_]+$/.test(p)) {
        if (!map.has(p)) map.set(p, next++);
        return map.get(p);
      }
      return () => undefined;
    },
  }) as unknown as WebGLRenderingContext;
  return { gl, c, cascadeDraws };
}

test("packInkRadianceGrid encodes emitters, occluders, seal rim, and signature changes", () => {
  const sys = getSystems();
  const state = createRun({ seed: 7, systems: sys });
  const ink = getInkState(state);
  ink.stage = 4;
  const tx = Math.floor(state.hero.x / sys.world.tileSize);
  const ty = Math.floor(state.hero.y / sys.world.tileSize);
  ink.seal = { tx, ty, x: state.hero.x, y: state.hero.y, radiusTiles: 3, active: true };

  const buf = new Uint8Array(INK_RADIANCE_GRID_SIZE * INK_RADIANCE_GRID_SIZE * 4);
  const bounds = { originX: 0, originY: 0, worldW: 1, worldH: 1, centerTx: 0, centerTy: 0, signature: "" };
  packInkRadianceGrid(state, sys, buf, bounds);

  const heroIdx = (64 * INK_RADIANCE_GRID_SIZE + 64) * 4;
  assert.equal(buf[heroIdx], 255);
  assert.ok(buf[heroIdx + 1] >= 196);
  let rimMarks = 0;
  for (let i = 0; i < buf.length; i += 4) if (buf[i] === 255 && buf[i + 1] === 52 && buf[i + 3] === 128) rimMarks++;
  assert.ok(rimMarks > 0);

  const s0 = computeRadianceGridSignature(state, sys, tx, ty);
  state.hero.x += 1;
  assert.equal(computeRadianceGridSignature(state, sys, tx, ty), s0);
  assert.notEqual(computeRadianceGridSignature(state, sys, tx + 1, ty), s0);
  ink.seal.active = false;
  assert.notEqual(computeRadianceGridSignature(state, sys, tx, ty), s0);
  ink.inverted = true;
  assert.notEqual(computeRadianceGridSignature(state, sys, tx, ty), s0);
});

test("mapPolarityCell swaps occluder/open semantics on inversion while preserving glyph markers", () => {
  assert.deepEqual(mapPolarityCell(255, 0, 0, false), { occluder: true, glyph: false });
  assert.deepEqual(mapPolarityCell(255, 0, 0, true), { occluder: false, glyph: false });
  assert.deepEqual(mapPolarityCell(0, 255, 0, false), { occluder: false, glyph: false });
  assert.deepEqual(mapPolarityCell(0, 255, 0, true), { occluder: true, glyph: false });
  assert.deepEqual(mapPolarityCell(255, 128, 255, true), { occluder: false, glyph: true });
});

test("InkRadiancePass amortizes dirty JFA/RC over 2 frames, flushes polarity in 1 frame, and degrades 3 tiers", () => {
  const pass = new InkRadiancePass(true, false);
  const { gl, c, cascadeDraws } = makeGlMock();
  const data = new Uint8Array(INK_RADIANCE_GRID_SIZE * INK_RADIANCE_GRID_SIZE * 4);

  pass.uploadGrid(data, false);
  pass.step(gl);
  assert.equal(pass.bakeCount, 0);
  assert.equal(pass.lastPassCount, 5); // Frame 1: 1 seed + 4 JFA steps (64..8)
  assert.equal(c.uploads, 1);
  assert.equal(pass.getSdfTexture(), null);
  assert.equal(pass.getRadianceTexture(), null);
  assert.equal(pass.occlusionReady, false);

  pass.step(gl);
  assert.equal(pass.bakeCount, 1);
  assert.equal(pass.lastPassCount, 8); // Frame 2: 3 JFA (4..1) + 1 SDF + 4 cascades
  assert.ok(pass.getSdfTexture());
  assert.ok(pass.getRadianceTexture());
  assert.equal(pass.occlusionReady, true);
  assert.deepEqual(cascadeDraws.splice(0), [
    { size: 32, upper: false },
    { size: 64, upper: true },
    { size: 64, upper: true },
    { size: 128, upper: true },
  ]);

  pass.step(gl);
  assert.equal(pass.bakeCount, 1); // steady frame -> 0 passes

  pass.setPolarityInvert(true);
  pass.step(gl);
  assert.equal(pass.bakeCount, 2);
  assert.equal(pass.lastPassCount, 13); // 1-frame immediate flush on polarity flip
  assert.equal(c.uploads, 1); // no grid re-upload needed
  assert.equal(cascadeDraws.splice(0)[0].upper, false);

  for (let i = 0; i < 12; i++) pass.updateQuality(7.2, 58);
  assert.equal(pass.cascadeCount, 3);
  assert.equal(pass.tier, "medium");
  pass.step(gl);
  assert.equal(pass.lastPassCount, 12);
  assert.deepEqual(cascadeDraws.splice(0), [
    { size: 64, upper: false },
    { size: 64, upper: true },
    { size: 128, upper: true },
  ]);

  for (let i = 0; i < 24; i++) pass.updateQuality(null, 40);
  assert.equal(pass.disabled, true);
  assert.equal(pass.tier, "low");

  for (let i = 0; i < 90; i++) pass.updateQuality(2.0, 60);
  assert.equal(pass.disabled, false);
  assert.equal(pass.tier, "medium");

  for (let i = 0; i < 90; i++) pass.updateQuality(2.0, 60);
  assert.equal(pass.cascadeCount, 4);
  assert.equal(pass.tier, "high");

  pass.destroy(gl);
  assert.equal(c.fTex, c.tex);
  assert.equal(c.fFbo, c.fbo);
  assert.equal(c.fProg, 4);
  assert.equal(c.fBuf, c.buf);
});
