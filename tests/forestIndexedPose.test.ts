import assert from "node:assert/strict";
import test from "node:test";
import { compileIndexedPose } from "../src/frontend/src/features/forestEdge/view/pixelArt.ts";

test("indexed poses retain transparent columns and opaque drawing order", () => {
  assert.deepEqual(
    compileIndexedPose(
      [".ab", "", "b🟠?a", "a"],
      {
        a: "#000000",
        b: "#fff",
        "🟠": "#f80",
      },
      -2,
      4,
    ),
    [
      { x: -1, y: 4, color: "#000000" },
      { x: 0, y: 4, color: "#fff" },
      { x: -2, y: 6, color: "#fff" },
      { x: -1, y: 6, color: "#f80" },
      { x: 1, y: 6, color: "#000000" },
      { x: -2, y: 7, color: "#000000" },
    ],
  );
  assert.deepEqual(compileIndexedPose(["..", ""], { a: "#fff" }), []);
});
