import type { GameEvent } from "@/core/types";
import { elementMark } from "@/core/vfxBridge";
import {
  type GridBounds,
  type GridCell,
  insideGrid,
} from "@/systems/world/dualGrid";
import { type PaintRect, drawTerrainEmbers } from "../textures/terrainTileArt";

type Mark = NonNullable<ReturnType<typeof elementMark>>;
const key = (x: number, y: number) => `${x},${y}`;

/** Presentation-only cache of element overrides, including the initial replay on load. */
export class ElementMarks {
  private readonly marks = new Map<string, Mark>();

  constructor(
    private readonly tileSize = 16,
    private readonly bounds?: GridBounds,
  ) {}

  apply(e: GameEvent): GridCell | null {
    const mark = elementMark(e);
    if (!mark) return null;
    const { tx, ty } = e.payload;
    const x = typeof tx === "number" ? tx : Math.floor(mark.x / this.tileSize);
    const y = typeof ty === "number" ? ty : Math.floor(mark.y / this.tileSize);
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
    if (this.bounds && !insideGrid(x, y, this.bounds)) return null;
    const id = key(x, y);
    const previous = this.marks.get(id)?.surface ?? "clear";
    if (previous === mark.surface) return null;
    if (mark.surface === "clear") this.marks.delete(id);
    else this.marks.set(id, mark);
    return { x, y };
  }

  at(x: number, y: number): Mark["surface"] | undefined {
    return this.marks.get(key(x, y))?.surface;
  }

  draw(rect: PaintRect): void {
    for (const { x, y, surface } of this.marks.values()) {
      if (surface === "burning" || surface === "scorched")
        drawTerrainEmbers(surface, rect, x, y);
    }
  }
}
