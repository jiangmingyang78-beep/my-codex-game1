import { Surface, noise, threshold } from "./PixelDrawPrimitives";
export const frames = [
  "grass",
  "stone",
  "ice",
  "floor",
  "torch",
  "researchDesk",
  "brazier",
] as const;
export function paint(index: number) {
  const s = new Surface(32);
  if (index < 4) {
    const m = (["grass", "stone", "ice", "wood"] as const)[index];
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const grain = noise(x, y, 15 + index);
        const band = Math.sin(((x + (index === 2 ? 2 : 1) * y) * Math.PI) / 8);
        let level = 2 + Number(band * 0.3 + grain * 0.5 > threshold(x, y, 4));
        if (index === 3) level = y % 8 === 0 ? 0 : y % 8 === 1 ? 4 : level;
        s.dot(x, y, m, level);
        if (index === 0 && grain > 0.97) {
          s.dot(x - 1, y - 1, m, 4);
          s.dot(x, y - 2, m, 3);
        }
      }
  } else {
    s.shadow(16, 28, index === 4 ? 5 : 12);
    if (index === 5) {
      s.bevel(5, 16, 4, 11, "wood");
      s.bevel(24, 16, 4, 11, "wood");
      s.bevel(2, 10, 28, 9, "wood");
      s.bevel(8, 8, 14, 6, "stone");
      s.bevel(15, 8, 2, 6, "grass");
    } else {
      if (index === 4) s.bevel(13, 12, 6, 15, "wood");
      else {
        s.bevel(7, 18, 4, 9, "metal");
        s.bevel(22, 18, 4, 9, "metal");
        s.bevel(4, 14, 24, 7, "metal");
      }
      for (let y = 3; y < 16; y++) {
        const width = Math.min(y - 2, 16 - y, 5);
        const cx = 16 + Math.floor((15 - y) / 5);
        for (let dx = -width; dx <= width; dx++)
          s.dot(cx + dx, y, "fire", Math.abs(dx) === width ? 2 : y > 9 ? 5 : 4);
      }
    }
  }
  return s.image;
}
