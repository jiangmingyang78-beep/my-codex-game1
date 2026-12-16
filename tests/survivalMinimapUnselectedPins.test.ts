import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { drawSurvivalMapMark } from "@/game/ui/survivalLandmarkMap";

test("unselected off-map pins skip bearing math and selected arrows still render", ({
  mock,
}) => {
  const commands: unknown[][] = [];
  const canvas = { width: 150, height: 96 };
  const ctx = new Proxy(
    { canvas },
    {
      set(_target, key, value) {
        commands.push(["set", key, value]);
        return true;
      },
      get(_target, key) {
        return key === "canvas"
          ? canvas
          : (...args: unknown[]) => commands.push([key, ...args]);
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  const origin = { x: 0, y: 0 };
  const player = { x: 75, y: 48 };
  const left = { kind: "mine", x: -2, y: 15 } as const;
  const right = { kind: "shelter", x: 50, y: 20 } as const;
  const border = { kind: "crossing", x: 49, y: 31 } as const;
  const angle = mock.method(Math, "atan2");
  try {
    for (let i = 0; i < 24; i++) {
      drawSurvivalMapMark(ctx, left, origin, player, false);
      drawSurvivalMapMark(ctx, right, origin, player, false);
    }
    assert.deepEqual(commands, []);
    assert.equal(
      angle.mock.callCount(),
      process.env.EMBERWOOD_MAP_OFFSCREEN_BASELINE ? 48 : 0,
    );
    const count = angle.mock.callCount();
    drawSurvivalMapMark(ctx, left, origin, player, true);
    drawSurvivalMapMark(ctx, right, origin, player, true);
    drawSurvivalMapMark(ctx, border, origin, player, false);
    drawSurvivalMapMark(ctx, border, origin, player, true);
    assert.equal(angle.mock.callCount() - count, 2);
  } finally {
    angle.mock.restore();
  }
  const digest = createHash("sha256")
    .update(JSON.stringify(commands))
    .digest("hex");
  if (process.env.EMBERWOOD_MAP_OFFSCREEN_BASELINE) console.log({ digest });
  else
    assert.equal(
      digest,
      "3720ef86de86a5b84d2b5ddc4d6c197565b1b1e09df75dc954e6cace28a77767",
    );
});
