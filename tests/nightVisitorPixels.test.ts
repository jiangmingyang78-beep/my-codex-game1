import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { drawNightVisitor } from "@/game/textures/nightVisitorArt";
import type { NightVisitor } from "@/systems/survival/raidSpawn";
import { it } from "./fixtures/it";

// Reference draw calls for both directions and both animation heights.
const samples = [
  ["snow_guest", "61df1cef904170a5f045b30715fa6075d1a893f16ceeddb82e9f28913bd98377"],
  ["night_owl", "4416d386a3bfead5018ed80e201920af4fcde9b63c6353c9dab70936902248e7"],
  ["dusk_ptarmigan", "f4f77588db0cd2c2ccc1f25c8092f50a75f0c37758f7ee52d7b9ddc66bf8eb24"],
] as const;

for (const [kind, digest] of samples) {
  it(`preserves the ${kind} pixel colors, positions and draw order`, () => {
    const calls: Parameters<Parameters<typeof drawNightVisitor>[0]>[] = [];
    const guest: NightVisitor = { x: 0, y: 0, id: 0, kind };
    for (const age of [0, 0.65]) {
      for (const camp of [-1, 1]) {
        drawNightVisitor((...args) => calls.push(args), guest, age, camp);
      }
    }
    const hash = createHash("sha256").update(JSON.stringify(calls));
    assert.equal(hash.digest("hex"), digest);
  });
}
