import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fencePosts,
  freshForest,
  landmarks,
  plantKinds,
} from "@/features/forestEdge/sim/state";
import { makeDetails } from "@/features/forestEdge/view/mapDetails";
import { center } from "@/features/forestEdge/view/pixelArt";

type Paint = [string, number, number, number, number];

test("Fixed garden centers preserve fence and forage strokes across changing snapshots", () => {
  const drawn: Paint[] = [];
  const painter = makeDetails((color, x, y, w, h = 1) => {
    drawn.push([color, x, y, w, h]);
  });
  for (let i = 0; i < 24; i++) {
    const state = freshForest();
    state.crops = 0;
    state.fence = i !== 0;
    const fence = state.fence
      ? fencePosts.flatMap((point): Paint[] => {
          const [x, y] = center(point);
          return [
            ["#493a2c", x - 8, y - 4, 16, 2],
            ["#b2945f", x - 8, y - 8, 16, 2],
            ["#856442", x - 2, y - 9, 3, 12],
            ["#c2a772", x - 1, y - 9, 1, 10],
          ];
        })
      : [];
    painter.farm(state);
    assert.deepEqual(drawn.splice(30), fence);
    assert.equal(drawn.splice(0).length, 30);
    const plants: Paint[] = [];
    for (const kind of plantKinds) {
      const [x, y] = center(landmarks[kind]);
      const item = state.plants[kind];
      item.age = i % 4;
      item.ready = i % 2;
      for (let j = 0; j < 3 + item.age; j++) {
        const px = x - 7 + j * 3;
        const py = y - 2 + (j % 3);
        plants.push(["#354b37", px - 1, py, 4, 2]);
        plants.push([
          kind === "fern" ? "#6d985f" : "#809c54",
          px,
          py - 2,
          2,
          item.age + 2,
        ]);
        if (item.age > 0) plants.push(["#b7b87a", px - 1, py - 2, 3, 1]);
        if (item.ready > 0)
          plants.push([
            kind === "fern" ? "#c9cf90" : "#cb746b",
            px + 1,
            py - 3,
            2,
            2,
          ]);
      }
    }
    painter.plants(state);
    assert.deepEqual(drawn.splice(0), plants);
  }
});
