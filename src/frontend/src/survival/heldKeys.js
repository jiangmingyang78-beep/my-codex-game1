// One logical hold can be shared by the keyboard and several pointers.
export function createHeldKeys(keys) {
  const byKey = new Map();
  return {
    press(key, source) {
      const first = !keys.has(key);
      let sources = byKey.get(key);
      if (!sources) {
        sources = new Set();
        byKey.set(key, sources);
      } else if (first) {
        // Other controls can reset the shared key set between input events.
        sources.clear();
      }
      sources.add(source);
      keys.add(key);
      return first;
    },
    release(key, source) {
      const sources = byKey.get(key);
      if (!sources?.delete(source)) return;
      if (!sources.size) keys.delete(key);
    },
    clear() {
      keys.clear();
      byKey.clear();
    },
  };
}
