/** Clone rule sidecars together with the actors to preserve identity-keyed maps.
 * Derived caches stay unregistered and rebuild against restored actors. */
const stores: WeakMap<object, unknown>[] = [];
export function checkpointMemory<K extends object, V>(): WeakMap<K, V> {
  const store = new WeakMap<K, V>();
  stores.push(store);
  return store;
}

export function readMemory(owner: object) {
  const values: [number, unknown][] = [];
  for (let i = 0; i < stores.length; i++) {
    const v = stores[i].get(owner);
    if (v !== undefined) values.push([i, v]);
  }
  return values;
}

export function writeMemory(
  owner: object,
  values: ReturnType<typeof readMemory>,
) {
  for (const [i, value] of values) stores[i].set(owner, value);
}

/** Restore sidecars including entries first created by a rejected tick. */
export function replaceMemory(owner: object, source: object) {
  for (const store of stores) store.delete(owner);
  writeMemory(owner, readMemory(source));
}
