import { Surface, noise, threshold } from "./PixelDrawPrimitives";
export type Overlay =
  | "wet"
  | "burning"
  | "scorched"
  | "frost"
  | "melt"
  | "coverage";
export function overlay(kind: Overlay, frame: number, mask = 15) {
  const s = new Surface(32);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const grain = noise(x, y, 13);
      const edge = Math.min(x, y, 31 - x, 31 - y);
      switch (kind) {
        case "wet":
          s.dot(
            x,
            y,
            "ice",
            grain > 0.94 && y % 5 === 0 ? 5 : 0,
            grain > 0.94 ? 85 : 55,
          );
          break;
        case "burning": {
          const dx = (x % 10) - 5;
          const base = 24 - (Math.floor(x / 10) % 2) * 5;
          const height =
            7 + Math.round(3 * Math.sin((frame * Math.PI) / 2 + x * 0.6));
          if (
            y <= base &&
            y >= base - height &&
            Math.abs(dx) < (y - base + height) * 0.52
          )
            s.dot(
              x,
              y,
              "fire",
              y > base - 3 ? 5 : Math.abs(dx) < 2 ? 4 : 2,
              225,
            );
          break;
        }
        case "scorched":
          if (Math.hypot(x - 16, y - 17) < 12 + grain * 4)
            s.dot(x, y, "metal", grain > 0.87 ? 1 : 0, 165);
          break;
        case "frost":
          if (edge < 5 && ((x + y) % 5 === 0 || edge < 2))
            s.dot(x, y, "ice", 5, 175);
          break;
        case "melt":
          s.dot(x, y, "ice", threshold(x, y, 4) < (frame + 1) / 5 ? 2 : 5, 95);
          break;
        case "coverage": {
          const border =
            (mask & 1 && y === 0) ||
            (mask & 2 && x === 31) ||
            (mask & 4 && y === 31) ||
            (mask & 8 && x === 0);
          if (border && (x + y) % 6 < 4) s.dot(x, y, "fire", 5, 220);
          else if (x % 4 === 0 && y % 4 === 0) s.dot(x, y, "fire", 4, 85);
          break;
        }
      }
    }
  return s.image;
}
