import { type Cell, REGION, SCALE } from "../../shared/contracts";

/**
 * Draw-only terrain margin beyond REGION, in blocks on each side.
 * 56 fills the below-horizon hole at the lighthouse at all four
 * headings at 844x390 and 1280x720 (asserted in graybox.spec.ts).
 * It is not a proven minimum and does not remove all sky: at 844x390
 * some sky remains above the horizon in the top corners (reviewer
 * measured ~1305 px at heading 0, ~397 px at heading 2). The far
 * terrain edge sits about 63 blocks past the lighthouse target, and
 * 76+ blocks at the view corners, because the target is above sea
 * level. Owner decision 2026-12-31: keep 56; a coarse ring beyond
 * REGION is deferred to formal terrain work.
 */
export const PRESENT_MARGIN_BLOCKS = 56;

/**
 * Convert a Present block (counted from REGION's north-west corner,
 * possibly outside REGION) to its atlas cell. Inside REGION this must
 * agree with presentBlockToCell in shared/coords.ts, which rightly
 * throws outside REGION; draw-only terrain beyond the edge converts
 * manually through REGION/SCALE here. Walking never uses this.
 */
export function drawBlockToCell(block: { x: number; y: number }): Cell {
  return {
    x: REGION.x + Math.floor(block.x / SCALE.presentBlocks),
    y: REGION.y + Math.floor(block.y / SCALE.presentBlocks),
  };
}
