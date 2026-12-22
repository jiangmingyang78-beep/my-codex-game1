import type { RunState } from "@/core/types";
import { TILE, type World } from "@/systems/world/worldTypes";
import { RENDER_DEPTH } from "../renderDepth";
import { tileHash } from "../textures/winterTrailArt";
import {
  BATCH_CELLS,
  type GrassPaint,
  GroundBatch,
  GroundTuft,
} from "./GroundTuft";
import type { WaterPixelQuery } from "./SnowFootprintLayer";

type View = { x: number; y: number; width: number; height: number };
type Frame = Pick<RunState, "runId" | "elapsedSec" | "elements" | "hero">;
const HZ = 20;
const STRIDE = 8;
const DEPTH = RENDER_DEPTH.snowAccents;

export class GroundResponseLayer {
  private world?: World;
  private state?: Frame;
  private runId?: string;
  private elapsed = -1;
  private lastTick = -1;
  private reduced = false;
  private disposed = false;
  private rows: GroundTuft[][] = [];
  private batches: GroundBatch[] = [];
  private left = -1;
  private right = -1;
  private top = -1;
  private bottom = -1;

  constructor(
    private readonly makePaint: (depth: number) => GrassPaint,
    private readonly eternal: boolean,
  ) {}

  // Match the baked roots and lean in worldTexture. The original undergrowth stays put.
  private index(world: World): void {
    this.rows = [];
    const {
      tileSize: size,
      tiles,
      widthTiles: width,
      heightTiles: height,
    } = world;
    const rate = this.eternal ? 0.06 : 0.025;
    for (let y = 0; y < height; y++) {
      const row: GroundTuft[] = [];
      for (let x = 0; x < width; x++) {
        if (tiles[y * width + x] !== TILE.snow || tileHash(x, y, 7) >= rate)
          continue;
        row.push(
          new GroundTuft(
            x * size + 7,
            y * size + 13,
            Math.round(tileHash(x, y, 9) * 4) - 2,
          ),
        );
      }
      this.rows.push(row);
    }
  }

  // Quantize the padded view, retaining row order across camera motion.
  private bind(view: View, size: number, reset: boolean): boolean {
    const span = size * STRIDE;
    const left = Math.floor((view.x - size) / span) * span;
    const right = Math.ceil((view.x + view.width + size) / span) * span;
    const top = Math.max(0, Math.floor((view.y - size) / span) * STRIDE);
    const bottom = Math.min(
      this.rows.length,
      Math.ceil((view.y + view.height + size) / span) * STRIDE,
    );
    if (
      !reset &&
      left === this.left &&
      right === this.right &&
      top === this.top &&
      bottom === this.bottom
    )
      return false;
    this.left = left;
    this.right = right;
    this.top = top;
    this.bottom = bottom;
    const visible: GroundTuft[] = [];
    for (let y = top; y < bottom; y++) {
      for (const cell of this.rows[y]) {
        if (cell.x >= right) break;
        if (cell.x >= left) visible.push(cell);
      }
    }
    let count = 0;
    for (let i = 0; i < visible.length; i += BATCH_CELLS) {
      const cells = visible.slice(i, i + BATCH_CELLS);
      const batch = this.batches[count];
      if (batch) batch.bind(cells);
      else this.batches.push(new GroundBatch(this.makePaint(DEPTH), cells));
      count++;
    }
    while (this.batches.length > count) this.batches.pop()?.destroy();
    return true;
  }

  private readonly covered = (cell: GroundTuft): boolean => {
    if (!this.state || !this.world) return false;
    const size = this.world.tileSize;
    const surface = this.state.elements.surfaceAt(
      Math.floor(cell.x / size),
      Math.floor(cell.y / size),
      false,
    );
    return surface === "ice" || surface === "burning" || surface === "scorched";
  };

  // The simulation clock freezes on pause. A rewind discards all outstanding bends.
  sync(
    state: Frame,
    world: World,
    view: View,
    water: WaterPixelQuery,
    reduced: boolean,
  ): void {
    if (this.disposed) return;
    const now = state.elapsedSec;
    const reset =
      world !== this.world ||
      state.runId !== this.runId ||
      now < this.elapsed ||
      reduced !== this.reduced;
    if (reset) this.index(world);
    this.world = world;
    this.state = state;
    this.runId = state.runId;
    this.elapsed = now;
    this.reduced = reduced;
    const phase = now * HZ;
    const tick = Math.floor(phase);
    const rebound = this.bind(view, world.tileSize, reset);
    const sample = rebound || tick !== this.lastTick;
    this.lastTick = tick;
    const { x, y } = state.hero;
    const tx = Math.floor(x / world.tileSize);
    const ty = Math.floor(y / world.tileSize);
    const ice = world.tiles[ty * world.widthTiles + tx] === TILE.ice;
    const still =
      reduced ||
      (sample &&
        (ice ||
          state.elements.surfaceAt(tx, ty, false) === "ice" ||
          water(Math.floor(x), Math.floor(y))));
    for (const batch of this.batches)
      batch.sync(
        sample ? tick : undefined,
        phase - tick,
        x,
        y,
        still,
        water,
        this.covered,
      );
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const batch of this.batches) batch.destroy();
    this.batches = [];
    this.rows = [];
    this.state = undefined;
    this.world = undefined;
  }
}
