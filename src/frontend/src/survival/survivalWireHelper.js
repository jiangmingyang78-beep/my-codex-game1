/**
 * Builds a factory deps object from `run` without invoking getters on `run`.
 * Already-wired methods are passed directly (zero wrapper closure);
 * methods wired later receive a lazy forwarder; `getState` defaults to `() => run`.
 *
 * @template {object} T
 * @template {Record<string, unknown>} [E=Record<string, never>]
 * @param {T} run
 * @param {readonly string[]} [forwardKeys]
 * @param {E} [extra]
 * @returns {T & E & { getState: () => T } & Record<string, unknown>}
 */
export function wireDeps(run, forwardKeys = [], extra = /** @type {E} */ ({})) {
  const deps = { getState: () => run };
  for (const key of Object.keys(run)) {
    const desc = Object.getOwnPropertyDescriptor(run, key);
    if (!desc || !("value" in desc)) continue;
    const val = desc.value;
    deps[key] =
      typeof val === "function" && Object.keys(val).length === 0
        ? (...args) => run[key](...args)
        : val;
  }
  Object.assign(deps, extra);
  for (const key of forwardKeys) {
    if (typeof deps[key] !== "function") {
      deps[key] = (...args) => run[key](...args);
    }
  }
  return /** @type {T & E & { getState: () => T } & Record<string, unknown>} */ (
    /** @type {unknown} */ (deps)
  );
}

/**
 * Lazily layers computed getters onto `run` without per-frame object allocation.
 *
 * @template {object} T
 * @template {Record<string, () => unknown>} G
 * @param {T} run
 * @param {G} getters
 * @returns {T & { [K in keyof G]: ReturnType<G[K]> }}
 */
export function stateView(run, getters) {
  const props = {};
  for (const [key, get] of Object.entries(getters)) {
    props[key] = { get, enumerable: true };
  }
  return Object.create(run, props);
}
