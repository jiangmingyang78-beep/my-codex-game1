// The pile art depends on item kinds and their order, not stack counts.
const groundPileKinds = new WeakMap();

export function groundPileItemKinds(items) {
  let kinds = groundPileKinds.get(items);
  if (!kinds) {
    kinds = Object.keys(items);
    groundPileKinds.set(items, kinds);
  }
  return kinds;
}

export function invalidateGroundPileItemKinds(items) {
  groundPileKinds.delete(items);
}
