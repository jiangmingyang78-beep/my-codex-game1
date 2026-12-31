import { describe, expect, it } from "vitest";
import { REGION } from "../../shared/contracts";
import { presentBlockToCell } from "../../shared/coords";
import { drawBlockToCell, PRESENT_MARGIN_BLOCKS } from "./terrain";

describe("drawBlockToCell", () => {
  it("agrees with presentBlockToCell inside REGION, including the seam", () => {
    const size = REGION.size * 2;
    for (const block of [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: size - 1, y: 0 },
      { x: 0, y: size - 1 },
      { x: size - 1, y: size - 1 },
      { x: 64, y: 37 },
    ]) {
      expect(drawBlockToCell(block)).toEqual(presentBlockToCell(block));
    }
  });

  it("converts beyond REGION without a one-cell shift", () => {
    // West/north of the edge: floor division, so -1 and -2 share the
    // cell just outside, -3 is one further.
    expect(drawBlockToCell({ x: -1, y: 0 })).toEqual({ x: REGION.x - 1, y: REGION.y });
    expect(drawBlockToCell({ x: -2, y: 0 })).toEqual({ x: REGION.x - 1, y: REGION.y });
    expect(drawBlockToCell({ x: -3, y: 0 })).toEqual({ x: REGION.x - 2, y: REGION.y });
    expect(drawBlockToCell({ x: 0, y: -1 })).toEqual({ x: REGION.x, y: REGION.y - 1 });
    // East/south: first block past the edge is the first cell past it.
    const size = REGION.size * 2;
    expect(drawBlockToCell({ x: size, y: 0 })).toEqual({
      x: REGION.x + REGION.size,
      y: REGION.y,
    });
    expect(drawBlockToCell({ x: size + 1, y: size + 2 })).toEqual({
      x: REGION.x + REGION.size,
      y: REGION.y + REGION.size + 1,
    });
    // Margin corners stay inside the atlas (448x324).
    const corner = drawBlockToCell({ x: -PRESENT_MARGIN_BLOCKS, y: -PRESENT_MARGIN_BLOCKS });
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeGreaterThanOrEqual(0);
  });
});
