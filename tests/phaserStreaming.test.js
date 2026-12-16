import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { compileFunction } from "node:vm";
import {
  phaserSource,
  phaserSourceBuild,
} from "../src/frontend/phaser-source-build.mjs";

const packageRequire = createRequire(phaserSource);
const filename = packageRequire.resolve("./renderer/webgl/WebGLPipeline");
const module = { exports: {} };
const source = phaserSourceBuild().transform(readFileSync(filename, "utf8"), filename);
compileFunction(source, ["module", "require"], { filename })(
  module,
  createRequire(filename),
);
const { flush, restoreContext } = module.exports.prototype;

test("Phaser streaming batches advance across frames, wrap, and restart after restore", () => {
  const calls = [];
  const gl = {
    ARRAY_BUFFER: 1,
    STREAM_DRAW: 2,
    TEXTURE0: 3,
    bufferData: (_, size, usage) => calls.push(["allocate", size, usage]),
    bufferSubData: (_, offset, bytes) => calls.push(["write", offset, bytes.length]),
    drawArrays: (_, first, count) => calls.push(["draw", first, count]),
    activeTexture() {},
    bindTexture() {},
  };
  const texture = { webGLTexture: {} };
  const emit = () => {};
  const pipe = {
    gl,
    active: true,
    forceZero: false,
    streamByteCapacity: 64,
    writeByteOffset: 0,
    currentShader: { vertexSize: 4 },
    vertexCapacity: 8,
    bytes: new Uint8Array(32),
    batch: [],
    activeTextures: [],
    shaders: [],
    emit,
    onBeforeFlush: emit,
    onAfterFlush: emit,
    setVertexBuffer: emit,
  };
  function drawBatch(count) {
    pipe.vertexCount = count;
    pipe.batch.push({ start: 0, count: 2, texture: [texture], maxUnit: 0 });
    pipe.batch.push({ start: 2, count: count - 2, texture: [texture], maxUnit: 0 });
    flush.call(pipe);
  }

  drawBatch(5);
  pipe.forceZero = true;
  pipe.currentShader.vertexSize = 8;
  drawBatch(4);
  drawBatch(4);
  restoreContext.call(pipe);
  drawBatch(3);

  assert.deepEqual(calls, [
    ["write", 0, 20], ["draw", 0, 2], ["draw", 2, 3],
    ["write", 24, 32], ["draw", 3, 2], ["draw", 5, 2],
    ["allocate", 64, gl.STREAM_DRAW],
    ["write", 0, 32], ["draw", 0, 2], ["draw", 2, 2],
    ["write", 0, 24], ["draw", 0, 2], ["draw", 2, 1],
  ]);
});

test("Adventure keeps Arcade without importing the unused Matter runtime", () => {
  const path = packageRequire.resolve("./physics");
  const code = phaserSourceBuild().transform(readFileSync(path, "utf8"), path);
  const physics = { exports: {} };
  const imports = [];
  compileFunction(code, ["module", "require"])(physics, (name) => {
    imports.push(name);
    return name;
  });
  assert.deepEqual(imports, ["./arcade"]);
  assert.equal(physics.exports.Arcade, "./arcade");
});
