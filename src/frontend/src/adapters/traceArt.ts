// Small silhouettes identify eras. No water, tracks or changing habitat
// are drawn here: a journal entry cannot establish what the player saw.
export function traceArt(era: "cellar" | "camp" | "bank") {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 32;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const ink = "#101d2b";
  const stone = "#38516a";
  const frost = "#9acadd";
  const pine = "#236059";
  const sage = "#86cab2";
  const ember = "#ffc078";
  function box(x: number, y: number, w: number, h: number, color: string) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function fir(x: number, y: number, h: number) {
    box(x, y, 1, h, ink);
    for (let i = 0; i < h - 2; i++) {
      const r = Math.floor(i / 3);
      box(x - r, y + i, 1 + 2 * r, 1, i % 5 === 0 ? pine : ink);
    }
  }
  box(0, 0, 48, 32, "#233b53");
  box(34, 4, 5, 5, frost);
  box(33, 5, 7, 3, frost);
  for (let x = 0; x < 48; x++) {
    const y = 10 + Math.floor(Math.abs(((x + 4) % 23) - 11) * 0.75);
    box(x, y, 1, 22, stone);
    if (y < 14) box(x, y, 1, 2, frost);
  }
  box(0, 24, 48, 8, ink);
  fir(4, 10, 17);
  fir(43, 12, 16);
  if (era === "cellar") {
    box(10, 16, 27, 11, ink);
    for (let i = 0; i < 5; i++)
      box(10 + 2 * i, 16 - 2 * i, 27 - 4 * i, 2, frost);
    box(12, 18, 23, 8, stone);
    box(19, 17, 9, 10, ink);
    for (let i = 0; i < 3; i++) box(18 - i, 26 + 2 * i, 11 + 2 * i, 1, frost);
    box(14, 20, 2, 3, ember);
  } else if (era === "camp") {
    for (let i = 0; i < 12; i++) {
      box(19 - i, 15 + i, 2 * i + 1, 1, sage);
      box(19, 15 + i, i + 1, 1, pine);
    }
    box(18, 20, 2, 7, ink);
    box(31, 27, 8, 1, stone);
    box(32, 23, 6, 4, "#d6683d");
    box(34, 20, 2, 6, ember);
    box(35, 17, 1, 1, ember);
    box(33, 14, 1, 1, ember);
  } else {
    fir(13, 7, 22);
    fir(32, 12, 16);
    fir(39, 17, 13);
    for (let i = 0; i < 6; i++) {
      box(21 + i, 21 + 2 * i, 4 + i, 1, sage);
      box(18 - i * 2, 22 + 2 * i, 4, 1, pine);
    }
  }
  return canvas;
}
