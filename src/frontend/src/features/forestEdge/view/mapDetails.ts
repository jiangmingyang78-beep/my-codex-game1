import { scentAt, wind } from "../sim/ecology";
import {
  type ForestState,
  fencePosts,
  landmarks,
  plantKinds,
} from "../sim/state";
import { distance } from "../sim/terrain";
import { tileSize as S, center, type makeRect, rand } from "./pixelArt";

export function makeDetails(rect: ReturnType<typeof makeRect>) {
  const beds = [
    { x: 19, y: 14 },
    { x: 20, y: 14 },
    { x: 21, y: 14 },
    { x: 19, y: 15 },
    { x: 20, y: 15 },
    { x: 21, y: 15 },
  ];
  function farm(state: ForestState) {
    for (const [i, cell] of beds.entries()) {
      const X = cell.x * S;
      const Y = cell.y * S;
      rect("#3f3e32", X + 1, Y + 1, 14, 14);
      rect("#604b39", X + 2, Y + 1, 12, 13);
      for (let y = 3; y < 15; y += 4) rect("#866445", X + 3, Y + y, 10);
      if (i >= state.crops) {
        if (
          state.tracks.some(
            (track) => track.kind === "deer" && distance(track, cell) <= 2,
          )
        )
          rect("#c1ad7e", X + 7, Y + 7, 3, 2);
        continue;
      }
      for (let j = 0; j < 3; j++) {
        const x = X + 5 + (j % 2) * 5;
        const y = Y + 6 + j * 3;
        rect("#324a32", x - 3, y - 2, 6, 4);
        rect("#698449", x - 2, y - 3, 5, 3);
        rect("#99a963", x - 2, y - 3, 2, 2);
        rect("#b6b77b", x, y - 2, 2, 1);
      }
    }
    if (state.fence)
      for (const cell of fencePosts) {
        const [x, y] = center(cell);
        rect("#493a2c", x - 8, y - 4, 16, 2);
        rect("#b2945f", x - 8, y - 8, 16, 2);
        rect("#856442", x - 2, y - 9, 3, 12);
        rect("#c2a772", x - 1, y - 9, 1, 10);
      }
  }
  function plants(state: ForestState) {
    for (const kind of plantKinds) {
      const at = landmarks[kind];
      const item = state.plants[kind];
      const [x, y] = center(at);
      for (let i = 0; i < 3 + item.age; i++) {
        const X = x - 7 + i * 3;
        const Y = y - 2 + (i % 3);
        rect("#354b37", X - 1, Y, 4, 2);
        rect(
          kind === "fern" ? "#6d985f" : "#809c54",
          X,
          Y - 2,
          2,
          item.age + 2,
        );
        if (item.age > 0) rect("#b7b87a", X - 1, Y - 2, 3, 1);
        if (item.ready > 0)
          rect(kind === "fern" ? "#c9cf90" : "#cb746b", X + 1, Y - 3, 2, 2);
      }
    }
  }
  function windStreaks(state: ForestState, tick: number) {
    const { dx, dy } = wind(state);
    for (let x = 13; x <= 25; x++) {
      const y = 11 + (x % 2);
      const X = x * S + Math.floor(rand(x, y, 260) * 8);
      const Y = y * S + 5;
      const strong =
        scentAt(state, { x: x - dx * 4, y: y - dy * 4 }, { x, y }) >= 11;
      const sway = Math.floor(tick * (strong ? 5 : 2) + x) % 3;
      rect("#8d9a60", X, Y, 1, 3);
      rect(
        "#b3b775",
        X + dx * (sway + 1),
        Y + (dy ? sway - 1 : -1),
        strong ? 4 : 2,
      );
      if (strong && x % 3 === 0)
        rect("#b6b986", X + dx * (4 + sway), Y - 4 + dy * sway, 2, 1);
    }
  }
  return { farm, plants, windStreaks };
}
