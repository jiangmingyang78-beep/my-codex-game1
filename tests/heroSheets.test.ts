import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import heroSprites from "@/data/heroSprites.json";
import { PNG } from "pngjs";
import sharp from "sharp";

const SIZE = 32;
const SHEET = SIZE * 4;
const ROOT = "src/frontend/public/assets/sprites/heroes/";

for (const [id, spec] of Object.entries(heroSprites)) {
  it(`${id} preserves aligned body, normal and emissive frames`, async () => {
    assert.deepEqual([spec.frameWidth, spec.frameHeight], [SIZE, SIZE]);
    assert.deepEqual([spec.originX, spec.originY], [0.5, 0.875]);
    assert.deepEqual(
      Object.values(spec.anims).map(({ start, end }) => [start, end]),
      [
        [0, 3],
        [4, 7],
        [8, 11],
        [12, 13],
        [14, 14],
        [15, 15],
      ],
    );
    const read = (name: string) => {
      const image = PNG.sync.read(readFileSync(ROOT + name));
      assert.deepEqual([image.width, image.height], [SHEET, SHEET], name);
      return image.data;
    };
    const body = read(spec.file);
    const { data: normals, info } = await sharp(ROOT + spec.normalFile)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [SHEET, SHEET]);
    const emissive = read(spec.emissiveFile);
    const foot = Array<number>(16).fill(-1);
    let detachedEffects = 0;
    let tiltedPixels = 0;
    for (let y = 0; y < SHEET; y++) {
      for (let x = 0; x < SHEET; x++) {
        const p = (y * SHEET + x) * 4;
        const alpha = body[p + 3];
        if (id === "lin_tinder") {
          assert.ok(
            alpha === 0 || alpha === 255,
            `partial body alpha at ${x},${y}`,
          );
        }
        assert.equal(normals[p + 3], alpha, `normal alpha at ${x},${y}`);
        if (alpha) {
          const frame = Math.floor(y / SIZE) * 4 + Math.floor(x / SIZE);
          foot[frame] = Math.max(foot[frame], y % SIZE);
          if (normals[p] !== 128) tiltedPixels++;
        } else {
          assert.equal(normals[p], 128);
          assert.equal(normals[p + 1], 128);
          assert.equal(normals[p + 2], 255);
          if (emissive[p + 3]) detachedEffects++;
        }
      }
    }
    assert.ok(
      foot.every((y) => y === 27),
      "foot baseline in all 16 poses",
    );
    assert.ok(tiltedPixels > 0, "surface relief");
    assert.ok(detachedEffects > 0, "FX outside the diffuse silhouette");
  });
}
