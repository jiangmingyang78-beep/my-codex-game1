import { describe, expect, it } from "vitest";
import { ATLAS, type Atlas, LANDMARKS, Surface } from "../../shared/contracts";
import { createWalk, PRESENT_SIZE_BLOCKS, screenToWorld, stepWalk, turnHeading } from "./walk";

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

describe("present walking", () => {
  it("starts inside the camp cell", () => {
    let state = createWalk(makeAtlas(), LANDMARKS.camp);
    expect(state).toEqual({ x: 44.5, y: 72.5 });
  });

  it("fresh water and sea block", () => {
    const fresh = makeAtlas([
      { x: LANDMARKS.camp.x + 1, y: LANDMARKS.camp.y, surface: Surface.Fresh },
    ]);
    let state = createWalk(fresh, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) state = stepWalk(state, fresh, { x: 1, y: 0 }, 0.05);
    expect(state.x).toBeLessThan(46);
    expect(state.x).toBeGreaterThan(44.5);

    const sea = makeAtlas([{ x: LANDMARKS.camp.x, y: LANDMARKS.camp.y - 1, surface: Surface.Sea }]);
    let north = createWalk(sea, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) north = stepWalk(north, sea, { x: 0, y: -1 }, 0.05);
    expect(north.y).toBeGreaterThanOrEqual(72);
    expect(north.y).toBeLessThan(72.5);
  });

  it("slides along a shoreline and clamps at the region edge", () => {
    const wall = Array.from({ length: 12 }, (_, i) => ({
      x: LANDMARKS.camp.x + 1,
      y: LANDMARKS.camp.y + i,
      surface: Surface.Sea,
    }));
    const atlas = makeAtlas(wall);
    let state = createWalk(atlas, LANDMARKS.camp);
    for (let i = 0; i < 40; i++) state = stepWalk(state, atlas, { x: 1, y: 1 }, 0.05);
    expect(state.x).toBeLessThan(46);
    expect(state.y).toBeGreaterThan(76);

    let edge = { x: 0.5, y: PRESENT_SIZE_BLOCKS - 0.5 };
    for (let i = 0; i < 40; i++) edge = stepWalk(edge, makeAtlas(), { x: -1, y: 1 }, 0.05);
    expect(edge.x).toBe(0);
    expect(edge.y).toBeLessThan(PRESENT_SIZE_BLOCKS);
  });

  it("diagonal speed equals straight speed, dt is clamped", () => {
    const atlas = makeAtlas();
    let straight = createWalk(atlas, LANDMARKS.camp);
    let diagonal = createWalk(atlas, LANDMARKS.camp);
    straight = stepWalk(straight, atlas, { x: 1, y: 0 }, 10);
    diagonal = stepWalk(diagonal, atlas, { x: 1, y: 1 }, 10);
    expect(Math.hypot(straight.x - 44.5, straight.y - 72.5)).toBeCloseTo(0.2, 10);
    expect(Math.hypot(diagonal.x - 44.5, diagonal.y - 72.5)).toBeCloseTo(0.2, 10);
  });

  it("four turns in either direction return to the starting heading", () => {
    let heading = turnHeading(0, 1);
    heading = turnHeading(heading, 1);
    heading = turnHeading(heading, 1);
    heading = turnHeading(heading, 1);
    expect(heading).toBe(0);
    expect(turnHeading(turnHeading(turnHeading(turnHeading(0, -1), -1), -1), -1)).toBe(0);
  });

  it("W moves away from the camera at every heading", () => {
    expect(screenToWorld({ x: 0, y: -1 }, 0)).toEqual({ x: 0, y: -1 });
    expect(screenToWorld({ x: 0, y: -1 }, 1)).toEqual({ x: 1, y: 0 });
    expect(screenToWorld({ x: 0, y: -1 }, 2)).toEqual({ x: 0, y: 1 });
    expect(screenToWorld({ x: 0, y: -1 }, 3)).toEqual({ x: -1, y: 0 });
    expect(screenToWorld({ x: 1, y: 0 }, 1)).toEqual({ x: 0, y: 1 });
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
