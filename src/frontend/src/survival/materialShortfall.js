export function materialShortfall(cost, stock, labels) {
  let needed = "";
  for (const [id, total] of Object.entries(cost)) {
    const missing = total - (stock[id] ?? 0);
    if (missing > 0) {
      needed += `${needed ? " · " : "Need "}${labels[id]} ×${missing}`;
    }
  }
  return needed;
}
