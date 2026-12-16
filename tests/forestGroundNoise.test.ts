import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { drawGround } from "@/features/forestEdge/view/drawGround";

test("Forest Edge ground noise keeps every baseline drawing command", () => {
  const hash = createHash("sha256");
  let commands = 0;
  const context = {
    fillStyle: "",
    fillRect(x: number, y: number, width: number, height: number) {
      commands++;
      hash.update([this.fillStyle, x, y, width, height].join("|") + "\n");
    },
  };
  drawGround({ getContext: () => context } as unknown as HTMLCanvasElement);
  assert.equal(commands, 19198);
  assert.equal(
    hash.digest("hex"),
    "52fe55623154b435849ac13a03a653aaeb9d20fe96e12833be25c5f58f9fc785",
  );
});
