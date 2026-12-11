import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlan, interact } from "@/features/forestEdge/sim/commands";
import { freshForest, landmarks } from "@/features/forestEdge/sim/state";
import { distance } from "@/features/forestEdge/sim/terrain";
import { makeDetails } from "@/features/forestEdge/view/mapDetails";

test("A replacement track snapshot indexes the six garden beds in one pass, with G77-equivalent marks", () => {
  const state = freshForest();
  state.player = landmarks.board;
  assert.ok(choosePlan(state, "window"));
  state.player = landmarks.home;
  assert.ok(interact(state, "dusk"));
  assert.ok(interact(state, "sleep"));
  const actualTracks = state.tracks;
  const cells = Array.from({ length: 6 }, (_, i) => ({
    x: 19 + (i % 3),
    y: 14 + Math.floor(i / 3),
  }));
  let visits = 0;
  const marks: string[] = [];
  const { farm } = makeDetails((color, x, y) => {
    if (color === "#c1ad7e") marks.push(`${x},${y}`);
  });
  function snap(tracks: typeof actualTracks) {
    return new Proxy([...tracks], {
      get(target, key, receiver) {
        if (typeof key === "string" && /^\d+$/.test(key)) visits++;
        return Reflect.get(target, key, receiver);
      },
    });
  }
  let g77Visits = 0;
  function g77(crops: number, tracks: typeof actualTracks) {
    return cells.flatMap((cell, i) =>
      i >= crops &&
      tracks.some((track) => {
        g77Visits++;
        return track.kind === "deer" && distance(track, cell) <= 2;
      })
        ? [`${cell.x * 16 + 7},${cell.y * 16 + 7}`]
        : [],
    );
  }

  const expected = g77(0, actualTracks);
  assert.ok(expected.length > 0);
  let previousTracks = snap(actualTracks);
  for (let i = 0; i < 24; i++) {
    marks.length = 0;
    previousTracks = snap(actualTracks);
    farm({ ...state, crops: 0, tracks: previousTracks });
    assert.deepEqual(marks, expected);
  }
  assert.ok(visits <= actualTracks.length * 24);
  assert.ok(visits < g77Visits * 24);
  console.log(`garden-track-reads G77 ${g77Visits * 24} candidate ${visits}`);

  const before = visits;
  for (let crops = 1; crops <= 6; crops++) {
    marks.length = 0;
    farm({ ...state, crops, tracks: previousTracks });
    assert.deepEqual(marks, g77(crops, actualTracks));
  }
  assert.equal(visits, before);
  marks.length = 0;
  farm({ ...state, crops: 0, tracks: snap([]) });
  assert.deepEqual(marks, []);
  const unopened = freshForest();
  const beforeFull = visits;
  farm({ ...unopened, crops: 6, tracks: snap(actualTracks) });
  assert.equal(visits, beforeFull);
});
