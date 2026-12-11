import type { ElementGrid } from "@/core/elementGrid";

export function drawChemistry(
  grid: ElementGrid,
  view: { x: number; y: number; width: number; height: number },
  rect: (color: string, x: number, y: number, w: number, h: number) => void,
): void {
  const { tileSize: size, chemistry } = grid;
  const time = chemistry.time;
  const tile = (v: number) => Math.floor(v / size);
  chemistry.visitPhases(
    tile(view.x),
    tile(view.y),
    tile(view.x + view.width),
    tile(view.y + view.height),
    (cell) => {
      const x = Math.round((cell.x + 0.5) * size);
      const y = Math.round((cell.y + 0.5) * size);
      if (cell.crystal > time) {
        rect("#246478", x - 4, y, 8, 2);
        rect("#57bfc3", x - 1, y - 5, 3, 6);
        rect("#c9f5e9", x, y - 6, 1, 4);
        rect("#449caa", x - 4, y - 3, 2, 3);
        rect("#81dae0", x + 3, y - 2, 2, 2);
      } else if (cell.ice > time) {
        rect("#64a6c9", x - 5, y, 11, 1);
        rect("#b6e4fb", x - 3, y - 3, 1, 3);
        rect("#e1f3f7", x + 2, y - 4, 1, 4);
      } else if (cell.water > time) {
        rect("#648da3", x - 5, y, 10, 1);
        rect("#92becb", x - 3, y + 2, 6, 1);
      }
    },
  );
}
