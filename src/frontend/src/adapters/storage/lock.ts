import type { StorageLike } from "@/core/storage";

export type Guard = () => void;
export type Exclusive = <T>(work: (guard: Guard) => T) => Promise<T>;

// randomUUID is absent on some origins where Web Locks are unavailable.
export function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

// Separate contender keys prevent an unlucky loser from overwriting the
// winner's lease. Never execute an asynchronous continuation under a lease.
export function browserLock(storage: StorageLike, name: string): Exclusive {
  return async (work) => {
    const locks = navigator.locks;
    const run = async () => {
      // Use the same fence for mixed Web Locks and fallback tabs.
      const area = storage as Storage;
      const prefix = `${name}:lease:`;
      const mine = prefix + token();
      const expires = Date.now() + 15000;
      const value = String(expires);
      let disputed = false;
      function changed(event: StorageEvent) {
        if (
          event.key === null ||
          event.key === mine ||
          (event.key?.startsWith(prefix) && event.newValue !== null)
        )
          disputed = true;
      }
      function alone() {
        for (let i = area.length - 1; i >= 0; i--) {
          const key = area.key(i);
          if (!key?.startsWith(prefix) || key === mine) continue;
          const until = Number(area.getItem(key));
          if (!Number.isSafeInteger(until) || until > Date.now())
            throw new Error("world busy");
          // Tokens are never renewed or reused.
          area.removeItem(key);
        }
      }
      function guard() {
        alone();
        if (disputed || Date.now() >= expires || area.getItem(mine) !== value)
          throw new Error("lost world lease");
      }
      if (!Number.isInteger(area.length) || typeof area.key !== "function")
        throw new Error("cannot coordinate storage");
      window.addEventListener("storage", changed);
      try {
        alone();
        area.setItem(mine, value);
        // Yield so simultaneous claims and storage invalidations can arrive.
        await new Promise((resolve) => setTimeout(resolve, locks ? 0 : 40));
        guard();
        return work(guard);
      } finally {
        window.removeEventListener("storage", changed);
        if (area.getItem(mine) === value) area.removeItem(mine);
      }
    };
    return locks ? locks.request(name, { mode: "exclusive" }, run) : run();
  };
}
