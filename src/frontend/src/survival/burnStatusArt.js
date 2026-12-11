const burnFlame = [
  "...d.",
  "..dhd",
  ".dhhd",
  "dhmhd",
  "dhmhd",
  ".dhd.",
  "..d..",
];
const burnColors = { d: "#342331", h: "#f68d50", m: "#ffe0a0" };
const burnPixels = burnFlame.flatMap((row, y) =>
  Array.from(row).flatMap((symbol, x) => {
    const color = burnColors[symbol];
    return color ? [{ x, y, color }] : [];
  }),
);

export function drawBurnStatus(rect, enemy, age) {
  if (enemy.hp <= 0 || (enemy.thermal?.burnUntil ?? 0) <= age) return;
  const left = Math.round(enemy.x) - 2;
  const top = Math.round(enemy.y) - 24;
  for (const { x, y, color } of burnPixels)
    rect(color, left + x, top + y, 1, 1);
}
