const flame = ["...d.", "..dhd", ".dhhd", "dhmhd", "dhmhd", ".dhd.", "..d.."];
const colors = { d: "#342331", h: "#f68d50", m: "#ffe0a0" };

export function drawBurnStatus(rect, enemy, age) {
  if (enemy.hp <= 0 || (enemy.thermal?.burnUntil ?? 0) <= age) return;
  const left = Math.round(enemy.x) - 2;
  const top = Math.round(enemy.y) - 24;
  for (let y = 0; y < flame.length; y++)
    for (let x = 0; x < flame[y].length; x++) {
      const color = colors[flame[y][x]];
      if (color) rect(color, left + x, top + y, 1, 1);
    }
}
