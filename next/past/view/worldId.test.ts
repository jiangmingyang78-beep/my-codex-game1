import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../../shared/chronicle/memoryStorage";
import type { StoragePort } from "../../shared/contracts";
import { getWorldId, WORLD_KEY } from "../../shared/platform/worldId";

const ID = "0123456789abcdef0123456789abcdef";

describe("getWorldId", () => {
  it("makes 32 hexadecimal characters, stores them, and returns the same ID again", async () => {
    const storage = createMemoryStorage();
    const first = await getWorldId(storage);
    if (!first.ok) throw new Error(first.detail);
    expect(first.worldId).toMatch(/^[0-9a-f]{32}$/);
    expect((await storage.read(WORLD_KEY))?.text).toBe(first.worldId);
    const second = await getWorldId(storage, () => {
      throw new Error("must not make a second ID");
    });
    expect(second).toEqual({ ok: true, worldId: first.worldId });
  });

  it("reports an invalid stored ID and changes nothing", async () => {
    const storage = createMemoryStorage();
    await storage.write(WORLD_KEY, "not-a-world-id", null);
    const before = await storage.read(WORLD_KEY);
    const result = await getWorldId(storage, () => ID);
    expect(result).toMatchObject({ ok: false, reason: "invalid" });
    expect(await storage.read(WORLD_KEY)).toEqual(before);
  });

  it("uses the ID another tab stored first", async () => {
    const inner = createMemoryStorage();
    let writes = 0;
    const racing: StoragePort = {
      read: (key) => inner.read(key),
      write: async (key, text, expectedRev) => {
        writes++;
        if (writes === 1) {
          await inner.write(key, ID, null);
          return "stale";
        }
        return inner.write(key, text, expectedRev);
      },
    };
    const result = await getWorldId(racing, () => "f".repeat(32));
    expect(result).toEqual({ ok: true, worldId: ID });
  });

  it("reports unavailable storage instead of throwing", async () => {
    const broken: StoragePort = {
      read: async () => {
        throw new Error("blocked");
      },
      write: async () => "ok",
    };
    expect(await getWorldId(broken)).toMatchObject({ ok: false, reason: "unavailable" });
  });

  it("reports unavailable instead of throwing when making an ID fails", async () => {
    const storage = createMemoryStorage();
    const result = await getWorldId(storage, () => {
      throw new Error("crypto unavailable");
    });
    expect(result).toMatchObject({ ok: false, reason: "unavailable" });
    expect(await storage.read(WORLD_KEY)).toBeNull();
  });
});
