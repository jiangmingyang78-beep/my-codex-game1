import type { NightVisitor } from "@/systems/survival/raidSpawn";

const shapes = {
  snow_guest: [
    ".....hhh.....",
    "....hhsbh....",
    "...hshsssh...",
    "..hsshshssh..",
    ".hhsssssbbhh.",
    ".hbssssssbhh.",
    "..bsssssbbh..",
    "...b..bb.....",
  ],
  night_owl: [
    "...b.....b...",
    "...bhsdhhb...",
    "....shshs....",
    "...b.sxs.b...",
    "....bsssb....",
    "....sshsb....",
    ".....bb......",
  ],
  dusk_ptarmigan: [
    ".........bb..",
    "........hhdx.",
    ".......hhss..",
    ".d..hhhhhbs..",
    ".bshhsbhhsb..",
    "..bbssssbb...",
    "....bbbd.....",
    ".....b.b.....",
  ],
};
const palette: Record<string, string> = {
  h: "#edf9fa",
  s: "#a9ccd7",
  b: "#627f93",
  d: "#1f2638",
  x: "#edbd81",
};

function occupiedPixels(rows: readonly string[]) {
  const pixels: { column: number; row: number; color: string }[] = [];
  for (const [y, row] of rows.entries())
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color) pixels.push({ column: x - 6, row: y, color });
    }
  return { pixels, height: rows.length };
}

const visitors = {
  snow_guest: occupiedPixels(shapes.snow_guest),
  night_owl: occupiedPixels(shapes.night_owl),
  dusk_ptarmigan: occupiedPixels(shapes.dusk_ptarmigan),
};

export function drawNightVisitor(
  rect: (color: string, x: number, y: number, w: number, h: number) => void,
  guest: NightVisitor,
  age: number,
  campX: number,
): void {
  const { pixels, height } = visitors[guest.kind];
  const bob = Math.sin(age * 2.4 + guest.id) > 0.72 ? 1 : 0;
  const direction = campX < guest.x ? -1 : 1;
  rect("#435569", guest.x - 5, guest.y + 3, 10, 1);
  for (const { color, column, row } of pixels)
    rect(
      color,
      guest.x + column * direction,
      guest.y + row - height + 2 - bob,
      1,
      1,
    );
}
