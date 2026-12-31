import { describe, expect, it } from "vitest";
import { ATLAS, type Atlas, LANDMARKS, REGION, Surface } from "../../shared/contracts";
import { createWalk, PAST_SIZE_TILES, stepWalk } from "./walk";

function makeAtlas(water: { x: number; y: number; surface: number }[] = []): Atlas {
  const cells = ATLAS.width * ATLAS.height;
  const surface = new Uint8Array(cells);
  for (const cell of water) surface[cell.y * ATLAS.width + cell.x] = cell.surface;
  return {
    heightCm: new Int16Array(cells),
    biome: new Uint8Array(cells),
    surface,
    tree: new Uint8Array(cells),
  };
}

describe("past walking", () => {
  it("starts at the centre tile of the camp cell", () => {
    let state = createWalk(makeAtlas(), LANDMARKS.camp);
    expect(state).toEqual({ x: 67, y: 109 });
  });

  it("fresh water blocks", () => {
    const atlas = makeAtlas([{ x: LANDMARKS.camp.x + 1, y: LANDMARKS.camp.y, surface: Surface.Fresh }]);
    let state = createWalk(atlas, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) state = stepWalk(state, atlas, { x: 1, y: 0 }, 0.05);
    // Camp tile x=67 is the centre of its cell; the next cell starts at 69.
    expect(state.x).toBeLessThan(69);
    expect(state.x).toBeGreaterThan(67);
  });

  it("sea blocks", () => {
    const atlas = makeAtlas([{ x: LANDMARKS.camp.x, y: LANDMARKS.camp.y + 1, surface: Surface.Sea }]);
    let state = createWalk(atlas, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) state = stepWalk(state, atlas, { x: 0, y: 1 }, 0.05);
    expect(state.y).toBeLessThan(111);
    expect(state.y).toBeGreaterThan(109);
  });

  it("slides along a shoreline", () => {
    const wall = Array.from({ length: 12 }, (_, i) => ({
      x: LANDMARKS.camp.x + 1,
      y: LANDMARKS.camp.y + i,
      surface: Surface.Sea,
    }));
    const atlas = makeAtlas(wall);
    let state = createWalk(atlas, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) state = stepWalk(state, atlas, { x: 1, y: 1 }, 0.05);
    expect(state.x).toBeLessThan(69);
    expect(state.y).toBeGreaterThan(115);
  });

  it("clamps at the region edge", () => {
    const atlas = makeAtlas();
    let state = { x: 1, y: 1 };
    for (let i = 0; i < 40; i++) state = stepWalk(state, atlas, { x: -1, y: -1 }, 0.05);
    expect(state.x).toBe(0);
    expect(state.y).toBe(0);
    let far = { x: PAST_SIZE_TILES - 1, y: PAST_SIZE_TILES - 1 };
    for (let i = 0; i < 40; i++) far = stepWalk(far, atlas, { x: 1, y: 1 }, 0.05);
    expect(far.x).toBeLessThan(PAST_SIZE_TILES);
    expect(far.y).toBeLessThan(PAST_SIZE_TILES);
    expect(REGION.size).toBe(64);
  });

  it("diagonal speed equals straight speed", () => {
    const atlas = makeAtlas();
    let straight = createWalk(atlas, LANDMARKS.camp);
    let diagonal = createWalk(atlas, LANDMARKS.camp);
    straight = stepWalk(straight, atlas, { x: 1, y: 0 }, 0.05);
    diagonal = stepWalk(diagonal, atlas, { x: 1, y: 1 }, 0.05);
    const straightDistance = Math.hypot(straight.x - 67, straight.y - 109);
    const diagonalDistance = Math.hypot(diagonal.x - 67, diagonal.y - 109);
    expect(diagonalDistance).toBeCloseTo(straightDistance, 10);
    expect(straightDistance).toBeCloseTo(0.3, 10);
  });

  it("clamps dt and ignores zero direction", () => {
    const atlas = makeAtlas();
    let state = createWalk(atlas, LANDMARKS.camp);
    state = stepWalk(state, atlas, { x: 1, y: 0 }, 10);
    expect(state.x).toBeCloseTo(67.3, 10);
    state = stepWalk(state, atlas, { x: 0, y: 0 }, 0.05);
    expect(state.x).toBeCloseTo(67.3, 10);
    state = stepWalk(state, atlas, { x: 1, y: 0 }, -1);
    expect(state.x).toBeCloseTo(67.3, 10);
  });

  it("does not mutate its input state", () => {
    const atlas = makeAtlas();
    const state = createWalk(atlas, LANDMARKS.camp);
    const before = { ...state };
    const next = stepWalk(state, atlas, { x: 1, y: 1 }, 0.05);
    expect(state).toEqual(before);
    expect(next).not.toBe(state);
  });
});
