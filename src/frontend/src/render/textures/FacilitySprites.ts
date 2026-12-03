import { Surface } from "./PixelDrawPrimitives";
import { type Sprite, cached, finish, line, oval } from "./SpritePaint";
const cache = cached<Sprite>(320);
export function facilitySprite(
  id: string,
  on: boolean,
  frame: number,
  progress = 0,
  port: "input" | "output" | "both" = "both",
) {
  const f = on ? frame & 3 : 0;
  const gems = Math.max(0, Math.min(4, Math.floor(progress)));
  return cache([id, on, f, gems, port].join("/"), () => {
    const s = new Surface(32);
    s.shadow(16, 28, 12);
    const fire = (x: number, y: number) => {
      for (let i = -3; i <= 3; i++) {
        const h = on ? 6 - Math.abs(i) + ((i + f + 4) % 3) : 1;
        for (let j = 0; j < h; j++)
          s.dot(x + i, y - j, on ? "fire" : "metal", on ? (j < 2 ? 5 : 3) : 1);
      }
      if (on) s.dot(x + f - 2, y - 9 - f, "fire", 5);
    };
    if (/camp|brazier|torch/i.test(id)) {
      for (let i = 0; i < 9; i++)
        oval(
          s,
          16 + Math.round(10 * Math.cos(i * 0.7)),
          23 + Math.round(4 * Math.sin(i * 0.7)),
          3,
          2,
          "stone",
        );
      for (const d of [-1, 1]) line(s, 16 - d * 7, 24, d * 14, -6, "wood", 4);
      fire(16, 21);
    } else if (/pot|cook/i.test(id)) {
      fire(16, 25);
      for (const x of [5, 25]) s.bevel(x, 12, 2, 15, "wood");
      oval(s, 16, 18, 9, 6, "metal");
      oval(s, 16, 13 - (f % 2), 10, 2, "metal", 4);
      if (on) line(s, 16 + f, 10 - f, 2, -4, "ice", 4);
    } else if (/altar|totem|beacon/i.test(id)) {
      s.bevel(5, 24, 22, 4, "stone");
      s.bevel(9, 5, 14, 20, "stone");
      for (let i = 0; i < 4; i++)
        oval(
          s,
          13 + (i % 2) * 5,
          11 + (i >> 1) * 6,
          2,
          2,
          i < gems ? "fire" : "metal",
          i < gems ? 4 + Number(on && f === i) : 1,
        );
    } else if (/chest|box/i.test(id)) {
      s.bevel(4, 15, 24, 12, "wood");
      s.bevel(4, 12 - f * 2, 24, 5, "wood");
      for (const x of [7, 23]) s.bevel(x, 17, 2, 8, "metal");
      s.dot(22, 19, port === "output" ? "fire" : "ice", 5);
      if (port === "both") s.dot(24, 19, "fire", 5);
    } else {
      s.bevel(4, 12, 24, 15, "stone");
      s.bevel(20, 5, 6, 10, "metal");
      s.bevel(9, 17, 11, 9, "metal");
      if (/furnace|smelt/i.test(id)) fire(15, 23);
      else {
        oval(s, 15, 19, 6, 6, "metal");
        const dx = [4, 3, 0, -3][f];
        const dy = [0, 3, 4, 3][f];
        line(s, 15 - dx, 19 - dy, 2 * dx, 2 * dy, "wood", 5);
      }
      if (on) oval(s, 22 + f, 4 - f, 2, 1, "metal", 4, 140);
    }
    return finish(s);
  });
}
