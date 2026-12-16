import { type ForestState, type Point, height, width } from "../sim/state";
import { type Layer, geography, roomWalkable } from "../sim/waterState";
import { drawChalkbandIsopod } from "./chalkbandIsopod";
import { drawEmbergillMudpuppy } from "./embergillMudpuppy";
import { drawGhostclawCrayfish } from "./ghostclawCrayfish";
import { makeProps } from "./mapProps";
import { drawOchreporeSponge } from "./ochreporeSponge";
import { center, type makeRect, rand, tileSize } from "./pixelArt";

const borderColors = ["#26322a", "#28382e", "#304036"] as const;
const mudColors = ["#443b2b", "#453e2e", "#534732"] as const;
const waterColors = ["#183e3c", "#204342", "#224946"] as const;

function cavernTiles(layer: Layer) {
  const tiles = [];
  for (let y = 3; y < 18; y++) {
    for (let x = 6; x < 30; x++) {
      const border = x < 9 || x > 26 || y < 6;
      const mud = layer === "low" && y >= 12;
      const colors = border ? borderColors : mud ? mudColors : waterColors;
      tiles.push({
        px: x * tileSize,
        py: y * tileSize,
        color: colors[Math.floor(rand(x, y, 2) * colors.length)],
        floor: roomWalkable(layer, { x, y }),
        wave: !border && !mud,
        phase: x * 7 + y * 4,
      });
    }
  }
  return tiles;
}

const tilesByLayer: Partial<Record<Layer, ReturnType<typeof cavernTiles>>> = {};

// The arch geometry is shared by both water levels.
const arch = Array.from({ length: 17 }, (_, i) => ({
  x: (9 + i) * tileSize,
  y: (9 - Math.round(Math.sin((i / 16) * Math.PI) * 3)) * tileSize,
}));

export function makeCavern(
  rect: ReturnType<typeof makeRect>,
  body: "deer" | "hero" = "hero",
) {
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
    const waveTick = Math.floor(tick * 6);
    let tiles = tilesByLayer[layer];
    if (!tiles) {
      tiles = cavernTiles(layer);
      tilesByLayer[layer] = tiles;
    }
    for (const tile of tiles) {
      const { px, py } = tile;
      rect(tile.color, px, py, T, T);
      if (tile.floor) {
        rect(low ? "#74654b" : "#97947a", px, py, T, T);
        rect(low ? "#60513c" : "#6b7560", px, py + 13, T, 3);
        rect(low ? "#8b7758" : "#b1a68b", px + 2, py + 2, 10, 2);
      } else if (tile.wave) {
        const wave = (tile.phase + waveTick) % 9;
        rect("#356363", px + wave, py + 7, 6);
      }
    }
    for (const { x, y } of arch) {
      rect("#46594d", x, y - 12, T, 5);
      rect("#86917a", x, y - 8, T - 1, 3);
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
    if (!low) {
      drawGhostclawCrayfish(rect, tick);
      drawOchreporeSponge(rect, tick);
      drawEmbergillMudpuppy(rect, at, tick);
    }
    if (low) drawChalkbandIsopod(rect, tick);
    if (target) rect("#f2d99d", target.x * T + 1, target.y * T + 13, T - 2, 2);
    sprite(body, at, tick);
  };
}
