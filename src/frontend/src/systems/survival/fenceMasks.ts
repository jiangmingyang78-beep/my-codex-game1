import { survivalCellKey } from "./survivalBiomes";

type Key = ReturnType<typeof survivalCellKey>;
type Buildings = Readonly<Record<string | number, string | undefined>>;
const sides = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const connects = (kind: string | undefined) =>
  kind === "fence" || kind === "gate";

/** Only the four adjacent masks depend on a changed connection. */
export class FenceMasks {
  private readonly masks = new Map<Key, number>();
  private buildings?: Buildings;
  changed(x: number, y: number, before?: string, after?: string) {
    if (connects(before) === connects(after)) return;
    for (const [dx, dy] of sides)
      this.masks.delete(survivalCellKey(x + dx, y + dy));
  }

  get(buildings: Buildings, x: number, y: number, cache = true) {
    if (this.buildings !== buildings) {
      this.buildings = buildings;
      this.masks.clear();
    }
    const key = survivalCellKey(x, y);
    const saved = cache ? this.masks.get(key) : undefined;
    if (saved !== undefined) return saved;
    let mask = 0;
    for (const [i, [dx, dy]] of sides.entries())
      if (connects(buildings[survivalCellKey(x + dx, y + dy)])) mask |= 1 << i;
    if (cache && this.masks.size < 4096) this.masks.set(key, mask);
    return mask;
  }
}
