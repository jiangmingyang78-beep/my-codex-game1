import assert from "node:assert/strict";
import { test } from "node:test";

import type { TextureGenerator } from "@/game/textures/registerTextures";
import { registerWildlifePoses } from "@/game/world/registerWildlifePoses";

test("wildlife pose registration preserves frame order and skips live keys", () => {
  const keys = ["cached", "rest", "turn"] as const;
  const palette = Object.freeze({ x: "#baac82" });
  const rows = [["ignored"], [".x", "xx"], ["xx", "x."]];
  const canvas = { width: 2, height: 2 };
  const cached = new Set<string>(["cached"]);
  const trace: unknown[] = [];
  const textures = {
    exists: (key: string) => cached.has(key),
    addCanvas(key: string, value: unknown) {
      cached.add(key);
      assert.equal(value, canvas);
      trace.push(key);
      return { getSourceImage: () => value };
    },
  };
  const scene = { textures } as unknown as Parameters<
    typeof registerWildlifePoses
  >[0];
  const gen = {
    generate(input: unknown) {
      trace.push(input);
      return { canvas };
    },
  } as unknown as TextureGenerator;

  registerWildlifePoses(scene, gen, keys, { frames: rows, palette });
  registerWildlifePoses(scene, gen, keys, { poses: rows, palette });
  assert.deepEqual(trace, [
    { key: "rest", pattern: ".x\nxx", palette, refine: false },
    "rest",
    { key: "turn", pattern: "xx\nx.", palette, refine: false },
    "turn",
  ]);

  cached.delete("turn");
  registerWildlifePoses(scene, gen, keys, { poses: rows, palette });
  assert.deepEqual(trace.slice(-2), [
    { key: "turn", pattern: "xx\nx.", palette, refine: false },
    "turn",
  ]);
});
