import assert from "node:assert/strict";
import { RadianceGridUpload } from "@/features/ink/view/lighting/radianceGridUpload";
import { it } from "./fixtures/it";

it("uploads only changed radiance texels and rebakes the whole surface after reset", () => {
  const writes: { x: number; y: number; w: number; h: number; bytes: number[] }[] = [];
  const gl = {
    activeTexture() {},
    bindTexture() {},
    texSubImage2D(
      _target: number, _level: number, x: number, y: number, w: number, h: number,
      _format: number, _type: number, pixels: Uint8Array,
    ) {
      writes.push({ x, y, w, h, bytes: [...pixels.subarray(0, w * h * 4)] });
    },
  } as unknown as WebGLRenderingContext;
  const texture = {} as WebGLTexture;
  const upload = new RadianceGridUpload(4);
  const pixels = new Uint8Array(4 * 4 * 4);
  upload.write(gl, texture, pixels);
  upload.write(gl, texture, pixels);
  pixels[(1 * 4 + 2) * 4 + 1] = 7;
  pixels[(2 * 4 + 3) * 4 + 3] = 9;
  upload.write(gl, texture, pixels);
  upload.write(gl, texture, pixels);
  upload.reset();
  upload.write(gl, texture, pixels);

  assert.equal(writes.length, 3);
  assert.deepEqual(writes[1], {
    x: 2, y: 1, w: 2, h: 2,
    bytes: [0, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9],
  });
  assert.deepEqual(writes[2], { x: 0, y: 0, w: 4, h: 4, bytes: [...pixels] });
});
