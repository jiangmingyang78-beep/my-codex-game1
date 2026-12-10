import { type ForestState, type Point, height, width } from "../sim/state";
import { geography, roomWalkable } from "../sim/waterState";
import { makeProps } from "./mapProps";
import { center, type makeRect, rand, tileSize } from "./pixelArt";

export function makeCavern(rect: ReturnType<typeof makeRect>) {
  const { sprite } = makeProps(rect);
  return (
    visit: NonNullable<ForestState["water"]["chamber"]["visit"]>,
    chamber: ForestState["water"]["chamber"],
    target: Point | null,
    tick: number,
  ) => {
    const { layer, at } = visit;
    const low = layer === "low";
    const T = tileSize;
    rect("#182622", 0, 0, width * T, height * T);
    for (let y = 3; y < 18; y++) {
      for (let x = 6; x < 30; x++) {
        const border = x < 9 || x > 26 || y < 6;
        const mud = low && y >= 12;
        const color = border
          ? ["#26322a", "#28382e", "#304036"]
          : mud
            ? ["#443b2b", "#453e2e", "#534732"]
            : ["#183e3c", "#204342", "#224946"];
        rect(
          color[Math.floor(rand(x, y, 2) * color.length)],
          x * T,
          y * T,
          T,
          T,
        );
        if (roomWalkable(layer, { x, y })) {
          rect(low ? "#74654b" : "#97947a", x * T, y * T, T, T);
          rect(low ? "#60513c" : "#6b7560", x * T, y * T + 13, T, 3);
          rect(low ? "#8b7758" : "#b1a68b", x * T + 2, y * T + 2, 10, 2);
        } else if (!border && !mud) {
          const wave = (x * 7 + y * 4 + Math.floor(tick * 6)) % 9;
          rect("#356363", x * T + wave, y * T + 7, 6);
        }
      }
    }
    // The arch and the chipped crown stay in place on both water levels.
    for (let x = 9; x <= 25; x++) {
      const rise = Math.round(Math.sin(((x - 9) / 16) * Math.PI) * 3);
      const y = 9 - rise;
      rect("#46594d", x * T, y * T - 12, T, 5);
      rect("#86917a", x * T, y * T - 8, T - 1, 3);
    }
    rect("#16211e", 17 * T + 2, 6 * T - 14, 3, 8);
    rect("#16211e", 17 * T + 5, 6 * T - 9, 4, 3);
    for (const [x, y] of geography.chamber.pillars) {
      rect("#36483c", x * T + 3, y * T - 8, 10, 20);
      rect("#596452", x * T + 4, y * T - 8, 5, 18);
    }
    if (chamber.rope)
      rect("#c6a975", 17 * T + 8, 6 * T - 8, 2, low ? 6 * T : 2 * T);
    const [ex, ey] = center(geography.chamber[layer].entry);
    rect(low ? "#d4a675" : "#ba995e", ex - 8, ey + 3, 17, 4);
    if (low && !chamber.wood) {
      const [x, y] = center(geography.chamber.wood);
      rect("#25231d", x - 8, y, 17, 6);
      rect("#b68852", x - 7, y - 2, 15, 3);
      rect("#93643c", x - 6, y + 2, 15, 3);
    } else if (!low) {
      const [x, y] = center(geography.chamber.shelf);
      rect("#4b574b", x - 8, y - 2, 16, 8);
      if (!chamber.seeds) {
        rect("#d8cd90", x - 2, y - 8, 2, 9);
        rect("#d8cd90", x - 6, y - 5, 10, 2);
      }
    }
    if (target) rect("#f2d99d", target.x * T + 1, target.y * T + 13, T - 2, 2);
    sprite("hero", at, tick);
  };
}
