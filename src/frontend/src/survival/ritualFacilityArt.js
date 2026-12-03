export function drawEarlyRitualFacility(rect, kind, state, x, y, age) {
  if (kind === "kamakura_dome") {
    rect("#475e78", x - 8, y - 4, 16, 9);
    rect("#b8d1e0", x - 7, y - 8, 14, 11);
    rect("#e2edf0", x - 5, y - 10, 10, 7);
    rect("#30364b", x - 3, y - 4, 6, 7);
    if (state?.embersUntilAgeSec > age) rect("#f0a068", x - 2, y + 1, 4, 2);
    return true;
  }
  if (kind !== "taiping_vat") return false;
  rect("#303945", x - 7, y - 5, 14, 10);
  rect("#677b86", x - 6, y - 2, 12, 6);
  rect("#9cb4b7", x - 7, y - 7, 14, 3);
  rect(state?.water > 0 ? "#4e9cb5" : "#292d36", x - 5, y - 6, 10, 3);
  return true;
}
