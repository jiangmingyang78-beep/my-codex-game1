import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";
import { makeCavern } from "@/features/forestEdge/view/cavernArt";
import { drawChalkbandIsopod } from "@/features/forestEdge/view/chalkbandIsopod";
import { drawEmbergillMudpuppy } from "@/features/forestEdge/view/embergillMudpuppy";
import { drawGhostclawCrayfish } from "@/features/forestEdge/view/ghostclawCrayfish";
import { drawOchreporeSponge } from "@/features/forestEdge/view/ochreporeSponge";
import type { makeRect } from "@/features/forestEdge/view/pixelArt";

test("cavern paints the same ordered rectangles across tides, waves and pickups", () => {
  const calls: unknown[] = [];
  const paint = makeCavern((color, x, y, width, height = 1) => {
    calls.push([color, Math.floor(x), Math.floor(y), width, height]);
  });
  const { chamber } = freshForest().water;
  const frames = [];
  for (const layer of ["low", "high"] as const) {
    for (const gathered of [false, true]) {
      Object.assign(chamber, {
        wood: gathered,
        seeds: gathered,
        rope: gathered,
      });
      const { x, y } = geography.chamber[layer].entry;
      const visit = { layer, at: { x, y } };
      for (const tick of [0, 0.125, 0.67, 2.375]) {
        const wildlife: unknown[] = [];
        const drawWildlife =
          layer === "low" ? drawChalkbandIsopod : drawGhostclawCrayfish;
        const record: ReturnType<typeof makeRect> = (
          color,
          x,
          y,
          width,
          height = 1,
        ) => {
          wildlife.push([color, Math.floor(x), Math.floor(y), width, height]);
        };
        drawWildlife(record, tick);
        if (layer === "high") {
          drawOchreporeSponge(record, tick);
          drawEmbergillMudpuppy(record, visit.at, tick);
        }
        calls.length = 0;
        paint(visit, chamber, gathered ? { x: x + 1, y } : null, tick);
        const start = calls.findIndex((call) =>
          isDeepStrictEqual(call, wildlife[0]),
        );
        assert.ok(start >= 0);
        assert.deepEqual(calls.splice(start, wildlife.length), wildlife);
        frames.push(calls.slice());
      }
    }
  }
  assert.equal(frames.length, 16);
  assert.equal(
    createHash("sha256").update(JSON.stringify(frames)).digest("hex"),
    "336339bad0bf02315e351e876d6e4cfa78141cb7923a71d0f3df6baa48d8e720",
  );
});
