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

export function drawNightVisitor(
  rect: (color: string, x: number, y: number, w: number, h: number) => void,
  guest: NightVisitor,
  age: number,
  campX: number,
): void {
  const rows = shapes[guest.kind];
  const bob = Math.sin(age * 2.4 + guest.id) > 0.72 ? 1 : 0;
  const direction = campX < guest.x ? -1 : 1;
  rect("#435569", guest.x - 5, guest.y + 3, 10, 1);
  for (const [y, row] of rows.entries())
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color)
        rect(
          color,
          guest.x + (x - 6) * direction,
          guest.y + y - rows.length + 2 - bob,
          1,
          1,
        );
    }
}
