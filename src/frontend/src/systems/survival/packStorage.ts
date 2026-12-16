export type Stock = Record<string, number>;
type Stack = { id: string; count: number };
export type Slots = (Stack | null)[];

export function syncPack(
  saved: Slots,
  stock: Stock,
  slots: number,
  limit: number,
): Slots {
  const remaining = { ...stock };
  const result: Slots = Array(Math.max(slots, saved.length)).fill(null);
  for (const [i, stack] of saved.entries()) {
    if (!stack || !remaining[stack.id]) continue;
    const count = Math.min(stack.count, remaining[stack.id], limit);
    result[i] = { id: stack.id, count };
    remaining[stack.id] -= count;
  }
  for (const stack of result) {
    if (!stack) continue;
    const added = Math.min(limit - stack.count, remaining[stack.id]);
    stack.count += added;
    remaining[stack.id] -= added;
  }
  let empty = 0;
  for (const [id, count] of Object.entries(remaining)) {
    for (let left = count; left > 0; left -= limit) {
      while (result[empty]) empty++;
      result[empty] = { id, count: Math.min(left, limit) };
    }
  }
  while (result.length > slots && !result.at(-1)) result.pop();
  return result;
}

/** Capacity for one item type after syncPack, without moving existing stacks. */
export function roomInSyncedPack(
  layout: Readonly<Slots>,
  id: string,
  slots: number,
  limit: number,
): number {
  if (layout.length > slots) return 0;
  let room = (slots - layout.length) * limit;
  for (const stack of layout) {
    if (!stack) room += limit;
    else if (stack.id === id) room += limit - stack.count;
  }
  return room;
}

export function splitStack(
  slots: Slots,
  source: number,
  visited: ReadonlySet<number>,
  limit: number,
): boolean {
  const stack = slots[source];
  if (!stack) return false;
  const targets = [...visited].filter((i) => {
    if (i === source || i < 0 || i >= slots.length) return false;
    const target = slots[i];
    return !target || (target.id === stack.id && target.count < limit);
  });
  if (!targets.length) return false;
  let left = stack.count;
  // Water-fill the destinations, leaving any excess at the source.
  let remaining = targets;
  while (left > 0 && remaining.length) {
    const share = Math.max(1, Math.floor(left / remaining.length));
    const open: number[] = [];
    for (const i of remaining) {
      const total = slots[i]?.count ?? 0;
      const count = Math.min(share, limit - total, left);
      slots[i] = { id: stack.id, count: total + count };
      left -= count;
      if (total + count < limit) open.push(i);
      if (!left) break;
    }
    remaining = open;
  }
  slots[source] = left ? { id: stack.id, count: left } : null;
  return true;
}

export function stackIntoChest(
  stock: Stock,
  chest: Stock,
  limit: number,
): number {
  let moved = 0;
  for (const id in chest) {
    if (chest[id] <= 0) continue;
    const count = Math.min(stock[id] ?? 0, Math.max(0, limit - chest[id]));
    if (!count) continue;
    stock[id] -= count;
    chest[id] += count;
    moved += count;
  }
  return moved;
}

export function craftQuantity(
  stock: Stock,
  layout: Slots,
  recipe: { cost: Stock; count: number; unique?: boolean },
  id: string,
  batch: boolean,
  slots: number,
  limit: number,
): number {
  let max = batch && !recipe.unique ? Number.POSITIVE_INFINITY : 1;
  for (const [key, count] of Object.entries(recipe.cost)) {
    max = Math.min(max, Math.floor((stock[key] ?? 0) / count));
  }
  const spentOutput = recipe.cost[id] ?? 0;
  const delta = recipe.count - spentOutput;
  if (delta > 0) {
    max = Math.min(max, Math.floor((slots * limit - (stock[id] ?? 0)) / delta));
  }
  // Try the largest feasible input batch first. Spending an input can free a slot.
  for (let count = max; count > 0; count--) {
    const after = { ...stock };
    for (const [key, cost] of Object.entries(recipe.cost))
      after[key] -= cost * count;
    after[id] = (after[id] ?? 0) + recipe.count * count;
    if (syncPack(layout, after, slots, limit).length <= slots) return count;
  }
  return 0;
}
