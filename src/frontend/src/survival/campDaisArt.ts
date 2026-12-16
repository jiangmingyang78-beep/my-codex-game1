import { campProgress, cells } from "@/adapters/campActions";
import { liveWorld } from "@/adapters/liveWorld";
import type { Manifest } from "@/adapters/storage/manifest";
import { point } from "./config.js";

const dais = point(cells.dais.x, cells.dais.y);
const canal = point(cells.canal.x, cells.canal.y);
const sockets = [
  [-7, -5],
  [3, -5],
  [-7, 1],
  [3, 1],
];
let previous: Manifest | undefined;
let progress: ReturnType<typeof campProgress>;

export function drawCampDais(
  rect: (color: string, x: number, y: number, w: number, h: number) => void,
) {
  const current = liveWorld?.current;
  if (!current) return;
  if (previous !== current) {
    previous = current;
    progress = campProgress(current);
  }
  const { x, y } = dais;
  rect("#293446", x - 10, y - 8, 20, 18);
  rect("#798590", x - 9, y - 7, 18, 13);
  rect("#b6bdba", x - 8, y - 7, 16, 1);
  const rune = progress.dais ? "#ffe2a2" : "#454553";
  rect(rune, x - 1, y - 6, 2, 12);
  rect(rune, x - 8, y - 1, 16, 2);
  for (const [dx, dy] of sockets) {
    rect("#37414c", x + dx, y + dy, 4, 4);
    rect("#9a907d", x + dx + 1, y + dy + 1, 2, 2);
  }
  if (!progress.dais) rect("#293446", x + 1, y, 4, 2);

  rect("#44424b", canal.x - 8, canal.y - 6, 16, 12);
  rect("#949386", canal.x - 8, canal.y - 6, 16, 2);
  rect("#949386", canal.x - 8, canal.y + 4, 16, 2);
  if (progress.canal) {
    rect("#398899", canal.x - 8, canal.y - 3, 16, 6);
    rect("#c5eceb", canal.x - 6, canal.y - 2, 5, 1);
    rect("#c5eceb", canal.x + 1, canal.y + 1, 6, 1);
  } else {
    rect("#786354", canal.x - 4, canal.y - 4, 3, 7);
    rect("#9a907d", canal.x + 1, canal.y, 5, 4);
  }
}
