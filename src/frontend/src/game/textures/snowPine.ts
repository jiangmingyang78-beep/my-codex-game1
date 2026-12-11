export const SNOW_PINE_FORMS = ["woodland", "camp", "deep", "shore"] as const;
export type SnowPineForm = (typeof SNOW_PINE_FORMS)[number];

const crowns: Record<SnowPineForm, readonly string[]> = {
  woodland: [
    "..........h..........",
    ".........hhs.........",
    ".........hlss........",
    "........hhlsd........",
    ".......hhhlsd........",
    "......hhlssss........",
    ".......sdssdsd.......",
    ".......hhlsd.........",
    "......hhhllsd........",
    ".....hhhllsssd.......",
    "...shhllssssssd......",
    "....sllssddssdsd.....",
    "...ssdssdd.ddssd.....",
    "......dhhlssd........",
    ".....hhhllsss........",
    "...shhhllllsssd......",
    "..hhlllsllssssssd....",
    ".shllssddssssdsssd...",
    "..sssddssdddsddssd...",
    ".sdd..sdd.ddd..ddd...",
    "......dd...dd........",
  ],
  camp: [
    ".........h.........",
    "........hls........",
    ".......hlssd.......",
    "......hlsnsd.......",
    ".....hlssnnsd......",
    "....hlsnnnssdd.....",
    "....ldddnnndd......",
    ".......dnn.........",
    "......hlssn........",
    ".....hlsnnsd.......",
    "...hhlssnnssd......",
    "..hlssnnnnnssd.....",
    ".hlsnnddddnnssdd...",
    "..ddddd.nnddd..d...",
    "......hlsnn........",
    ".....hlssnssd......",
    "...hhlssnnnssd.....",
    "..hlssnnnndnssd....",
    ".hlsnndddnnnnssdd..",
    "ldddd..dddddd...d..",
  ],
  deep: [
    "......h......",
    "......hs.....",
    ".....hls.....",
    ".....hlsd....",
    "....hhlsd....",
    ".....dssd....",
    ".....hlss....",
    "....hhllss...",
    "...hhllsssd..",
    "....dsdssd...",
    ".....hlssd...",
    "....hhllssd..",
    "...hhhllsssd.",
    "..hlssddsssd.",
    "....ddsssdd..",
    "....hhllss...",
    "...hhhllsss..",
    "..hhhllssssd.",
    ".hllsssdssssd",
    "..ddssddssd..",
    "...hhllsss...",
    "..hhhllssssd.",
    ".hllssssssssd",
    "ssddsd.dssddd",
  ],
  shore: [
    "...............hh....",
    ".............hhlsd...",
    "...........hhhllss...",
    "..........hhlsssssd..",
    ".........hllssdd.sd..",
    "........hlssdd.......",
    ".......hlss..........",
    "......hhlllss........",
    ".....hhlllsssss......",
    "....hhllssddssssdd...",
    "...hllssdd...dssssd..",
    "..ssssd........dssd..",
    "......hlsd...........",
    ".....hhhllss.........",
    "...hhhllsssssss......",
    "..hhllssssddssssd....",
    ".hlssddd.....dsssd...",
    "ssd............dd....",
  ],
};

const palette: Record<string, string> = {
  h: "#c4d4dc",
  l: "#94b0c4",
  s: "#607e95",
  n: "#415968",
  d: "#303f57",
};

const crownStamps = Object.fromEntries(
  SNOW_PINE_FORMS.map((form) => {
    const rows = crowns[form];
    const offsetY = Math.max(0, 22 - rows.length);
    const lines = rows.map((row, y) => {
      const pixels: { x: number; color: string }[] = [];
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (color) pixels.push({ x, color });
      }
      return {
        y: offsetY + y,
        shifts: y < 7,
        halfWidth: Math.floor(row.length / 2),
        lastX: row.length - 1,
        pixels,
      };
    });
    return [form, lines];
  }),
);

export function paintSnowPine(
  g: CanvasRenderingContext2D,
  center: number,
  form: SnowPineForm,
  variant: number,
): void {
  const lines = crownStamps[form];
  const shift = variant >> 1;
  g.fillStyle = "#2a2c3d";
  g.fillRect(center - 2, 18, 4, 6);
  g.fillStyle = "#776474";
  g.fillRect(center - 1, 20, 1, 3);
  const mirrored = variant % 2;
  for (const { y, shifts, halfWidth, lastX, pixels } of lines) {
    const left = center - halfWidth + (shifts ? shift : 0);
    for (const { color, x } of pixels) {
      g.fillStyle = color;
      g.fillRect(left + (mirrored ? lastX - x : x), y, 1, 1);
    }
  }
}
