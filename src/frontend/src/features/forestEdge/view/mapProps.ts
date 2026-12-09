import { type Point, landmarks } from "../sim/state";
import { center, type makeRect, rand } from "./pixelArt";

const spriteData = {
  hero: [
    "....bb....",
    "...bBbb...",
    "...bssss..",
    "...ssds...",
    "..ngggn...",
    ".nnggygn..",
    ".ngggggn..",
    "..nggyn...",
    "...dccd...",
    "...d.dd...",
    "..dd..dd..",
  ],
  wolf: [
    "........a..a.",
    "........adad.",
    ".a.....aaAaa.",
    ".baaaaaAAaar.",
    "..baAAAAaaa..",
    "...aaaaaaaa..",
    "....a.a..a...",
    "...dd.d..dd..",
  ],
  deer: [
    ".........y.y...",
    ".........y.yy..",
    "..........yya..",
    "........bssb...",
    "..ccccccbbs....",
    ".cCCCccccc.....",
    "..cCCCCcc......",
    "...d..d.d......",
    "...d..d.d......",
  ],
};
const ink: Record<string, string> = {
  b: "#73503c",
  B: "#d7ab69",
  s: "#e2b984",
  d: "#24272b",
  n: "#344243",
  r: "#e5ac6b",
  g: "#587b71",
  y: "#e3b96d",
  c: "#a77852",
  C: "#bf925f",
  a: "#5b6668",
  A: "#899096",
};

export function makeProps(rect: ReturnType<typeof makeRect>) {
  function shadow(x: number, y: number, w = 12) {
    rect("#253029", x - w / 2, y + 2, w, 3);
    rect("#29342a", x - w / 2 + 2, y + 5, w - 3, 1);
  }
  function pine(cell: Point, variant: number, belt = false) {
    const [x, y] = center(cell);
    const h = 19 + Math.floor(rand(cell.x, cell.y, 133) * 12);
    const w = 11 + Math.floor(rand(cell.y, cell.x, 175) * 6);
    const set = belt
      ? ["#334737", "#486247", "#66815a", "#8a9a63"]
      : ["#263b34", "#395344", "#527250", "#77925b"];
    shadow(x + 5, y, w + 8);
    rect("#4f4434", x - 1, y - 7, 3, 11);
    for (let i = 0; i < 3; i++) {
      const yy = y - h + i * 5;
      const wide = w + i * 2;
      for (let j = 0; j < 11; j++) {
        const side = Math.max(1, Math.floor(((j / 10) * wide) / 2));
        rect(set[0], x - side - 1, yy + j, 2 * side + 2);
        rect(set[1], x - side, yy + j, side + Math.floor(side / 2));
        if (j > 2 && j < 9)
          rect(set[2], x - side + 1, yy + j, Math.max(1, side - 2));
        if (j % 3 === variant)
          rect(set[3], x - side + 2, yy + j, Math.max(1, side - 3));
      }
    }
    rect("#91a66c", x, y - h, 1, 2);
    rect("#695642", x, y + 1, 1, 2);
  }
  function stump(cell: Point, age: number, sapling: number) {
    const [x, y] = center(cell);
    shadow(x, y, 9);
    rect("#534734", x - 4, y - 3, 8, 6);
    rect("#b38e54", x - 4, y - 4, 8, 2);
    rect("#d8ae65", x - 2, y - 4, 4, 1);
    if (sapling) {
      rect("#67563a", x + 2, y - 8, 1, 9);
      rect("#749359", x - 1, y - 9, 7, 3);
      rect("#b7b779", x + 2, y - 10, 3, 1);
    } else if (age >= 1) {
      rect("#708350", x + 4, y - 2, 1, 4);
      rect("#a0a667", x + 4, y - 2, 3, 1);
    }
  }
  function rock(cell: Point) {
    const [x, y] = center(cell);
    shadow(x, y);
    rect("#4c524b", x - 5, y - 4, 12, 7);
    rect("#67706a", x - 5, y - 6, 9, 6);
    rect("#899084", x - 3, y - 7, 5, 3);
    rect("#969b87", x - 4, y - 4, 4, 1);
    rect("#555f50", x, y + 1, 5, 2);
  }
  function cabin(day: boolean) {
    const [x, y] = center(landmarks.home);
    shadow(x + 3, y + 7, 28);
    rect("#34312a", x - 12, y - 9, 24, 17);
    rect("#855e3d", x - 11, y - 9, 22, 16);
    for (let i = 0; i < 4; i++) rect("#634733", x - 10, y - 5 + i * 3, 20);
    rect("#41372a", x - 3, y - 5, 6, 12);
    rect("#70513b", x - 2, y - 3, 4, 9);
    for (let j = 0; j < 13; j++) {
      rect("#3b3930", x - j, y - 23 + j, 2 * j + 1);
      rect("#514636", x - j + 1, y - 23 + j, 2 * j - 1);
      if (j > 1 && j % 3 === 0)
        rect("#8b6b49", x - j + 2, y - 23 + j, 2 * j - 2);
    }
    rect("#655145", x + 5, y - 20, 4, 9);
    rect("#91705a", x + 5, y - 21, 5, 2);
    rect(day ? "#a3a97b" : "#ffd280", x + 5, y - 4, 4, 4);
    rect("#5a432e", x + 6, y - 4, 1, 4);
    rect("#aa905a", x - 4, y + 8, 8, 2);
  }
  function post(
    cell: Point,
    color: string,
    flag = false,
    tick = 0,
    wind = { dx: 1, dy: 0 },
  ) {
    const [x, y] = center(cell);
    rect("#4e4232", x - 1, y - 5, 3, 11);
    rect("#947749", x, y - 7, 1, 12);
    if (flag) {
      const sway = Math.floor(tick * 3) % 2;
      const sign = wind.dx < 0 || wind.dy < 0 ? -1 : 1;
      rect(color, x + (sign < 0 ? -8 : 1), y - 7 + (wind.dy ? sway : 0), 8, 3);
      rect("#e6cb90", x + (sign < 0 ? -5 : 3), y - 7 + (wind.dy ? sway : 0), 4);
    } else {
      rect("#503c2d", x - 6, y - 9, 13, 5);
      rect(color, x - 5, y - 8, 11, 3);
      rect("#e0bb7c", x - 4, y - 8, 5);
    }
  }
  function sprite(kind: keyof typeof spriteData, at: Point, tick: number) {
    const pixels = spriteData[kind];
    const [x, y] = center(at);
    const ox = x - Math.floor(pixels[0].length / 2);
    const oy = y - pixels.length + 5;
    const stride = Math.floor(tick * 8) % 2;
    shadow(x, y + 1, kind === "hero" ? 10 : 13);
    for (const [row, line] of pixels.entries())
      for (const [i, color] of [...line].entries())
        if (color !== ".")
          rect(
            ink[color],
            ox + i,
            oy + row + (row > pixels.length - 3 && i % 2 === stride ? 1 : 0),
            1,
          );
  }
  return { pine, stump, rock, cabin, post, sprite };
}
