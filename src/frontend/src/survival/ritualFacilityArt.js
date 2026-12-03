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

export function drawAutomationFacility(rect, kind, active, flame, x, y) {
  if (kind === "agni_altar") {
    rect("#4c3030", x - 7, y - 5, 14, 10);
    rect("#a66d54", x - 8, y - 7, 16, 4);
    rect("#e9a363", x - 5, y - 8, 10, 2);
    rect("#693331", x - 5, y, 10, 3);
    if (active) flame(x, y - 8, "#ffd77f");
  } else if (kind === "baoli_stepwell") {
    rect("#324a56", x - 8, y - 7, 16, 12);
    rect("#b4bba5", x - 8, y - 8, 16, 3);
    rect("#799c9a", x - 6, y - 5, 12, 3);
    rect("#577d80", x - 5, y - 2, 10, 3);
    rect("#72d8cd", x - 4, y + 1, 8, 3);
  } else {
    rect("#652927", x - 7, y - 12, 3, 17);
    rect("#652927", x + 4, y - 12, 3, 17);
    rect("#a43c36", x - 8, y - 14, 16, 3);
    rect("#d85f48", x - 7, y - 8, 14, 2);
    rect(active ? "#fff0b4" : "#97818e", x - 1, y - 6, 2, 5);
  }
}
