import type { ChunkLightLevels } from "@/core/chunkLightLevels";

export function visitLitTiles(
  size: number,
  cells: ReadonlyMap<
    number | string,
    { tx: number; ty: number; level: number }
  >,
  levels: ChunkLightLevels,
  view: { x: number; y: number; width: number; height: number },
  visit: (x: number, y: number, level: number) => void,
) {
  if (!(view.width > 0 && view.height > 0)) return;
  const left = Math.floor(view.x / size);
  const top = Math.floor(view.y / size);
  const right = Math.ceil((view.x + view.width) / size);
  const bottom = Math.ceil((view.y + view.height) / size);
  if ((right - left) * (bottom - top) > cells.size) {
    for (const { tx, ty, level } of cells.values()) {
      if (tx >= left && tx < right && ty >= top && ty < bottom)
        visit(tx * size, ty * size, level);
    }
    return;
  }
  for (let ty = top; ty < bottom; ty++) {
    for (let tx = left; tx < right; tx++) {
      const level = levels.get(tx, ty);
      if (level) visit(tx * size, ty * size, level);
    }
  }
}
