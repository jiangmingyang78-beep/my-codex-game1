type LookupItem = { id: string; count: number };
export type LookupRow = {
  label: string;
  kind: string;
  items?: readonly LookupItem[];
  amount?: number;
  maxAmount?: number;
  chance?: number;
  tone?: "gain" | "cost";
};
export type LookupDrop = LookupItem & { chance: number; pickupId?: string };
type DropTable = readonly LookupDrop[];
type Costs = Readonly<Record<string, number>>;

const lookupItems = (cost: Costs): LookupItem[] =>
  Object.entries(cost).map(([id, count]) => ({ id, count }));

export class LookupIndex {
  private readonly sources = new Map<string, LookupRow[]>();
  private readonly uses = new Map<string, LookupRow[]>();
  private readonly drops = new Map<string, DropTable>();

  get(id: string, mode: "sources" | "uses"): readonly LookupRow[] {
    return this[mode].get(id) ?? [];
  }

  enemyDrops(id: string): DropTable {
    return this.drops.get(id) ?? [];
  }

  recipe(label: string, cost: Costs, output: Costs, kind = "Crafting"): void {
    const ingredients = lookupItems(cost);
    const products = lookupItems(output);
    for (const { id, count } of products) {
      this.add(this.sources, id, {
        kind,
        label,
        amount: count,
        items: ingredients,
        tone: "cost",
      });
    }
    for (const { id, count } of ingredients) {
      this.add(this.uses, id, {
        kind,
        label,
        amount: count,
        items: products,
        tone: "gain",
      });
    }
  }

  fuel(id: string, label: string, value: number): void {
    this.add(this.uses, id, { kind: "Fuel", label, amount: value });
  }

  usage(id: string, row: LookupRow): void {
    this.add(this.uses, id, row);
  }

  source(id: string, row: LookupRow): void {
    this.add(this.sources, id, row);
  }

  enemy(id: string, label: string, drops: DropTable): void {
    this.drops.set(id, drops);
    for (const drop of drops) {
      this.source(drop.id, {
        kind: "Enemy drop",
        label,
        amount: drop.count,
        chance: drop.chance,
      });
    }
  }

  private add(
    index: Map<string, LookupRow[]>,
    id: string,
    row: LookupRow,
  ): void {
    const rows = index.get(id);
    if (rows) rows.push(row);
    else index.set(id, [row]);
  }
}
