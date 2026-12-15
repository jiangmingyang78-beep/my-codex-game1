import type { Page } from "@playwright/test";
import type { StoragePort } from "../../src/frontend/src/timeline/storagePort";
import { expect, test } from "./browser-fixture";

async function setup(page: Page) {
  await page.route("**/timeline-test", (r) =>
    r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Timeline</title>" }),
  );
  await page.goto("/timeline-test");
  await page.evaluate(async () => {
    const root = "/src/game/runtime/timeline/";
    const { openTimeline } = await import(root + "session.ts");
    const { browserStorage, databaseName } = await import(root + "browserStorage.ts");
    const device = { metaUnlocks: [], unlockedHeroes: [] };
    const store = browserStorage(device);
    const request = {
      txId: "tx",
      route: {
        activeForm: { era: "present", kind: "survivor" },
        targetForm: { era: "future", kind: "deer" },
      },
      relic: { kind: "acquire", instanceId: "i", slot: 0, itemId: "bud", txId: "tx" },
    };
    const session = openTimeline("w", device);
    Object.assign(window, { h: { device, store, request, session, openTimeline, databaseName } });
  });
}

test("two tabs serialize duplicate commits and reject stale or conflicting requests", async ({
  page,
  context,
}) => {
  const b = await context.newPage();
  await Promise.all([setup(page), setup(b)]);
  const go = (p: Page) =>
    p.evaluate(async () => {
      const { session, request } = (window as any).h;
      return (await session.descend(request, 1)).replayed;
    });
  expect((await Promise.all([go(page), go(b)])).sort()).toEqual([false, true]);
  expect(
    await b.evaluate(async () => {
      const { session } = (window as any).h;
      const { machine, revision } = await session.load();
      return [revision, machine.phase, machine.receipts.length, machine.relics.receipts.length];
    }),
  ).toEqual([5, "ACTIVE", 1, 1]);
  await expect(page.evaluate(() => (window as any).h.session.apply([], 1))).rejects.toThrow(
    /revision conflict/,
  );
  await expect(
    b.evaluate(() => {
      const { session, request } = (window as any).h;
      return session.descend({ ...request, relic: { ...request.relic, itemId: "other" } }, 5);
    }),
  ).rejects.toThrow(/txId conflict/);
});

for (const phase of ["PREPARE", "STAGE", "COMMIT", "ACTIVE"]) {
  test("closing the writer at " + phase + " releases the lock and recovers exactly once", async ({
    page,
    context,
  }) => {
    const other = await context.newPage();
    await Promise.all([setup(page), setup(other)]);
    await page.evaluate((stop) => {
      const { store, openTimeline, device, request } = (window as any).h;
      const session = openTimeline("w", device, {
        ...store,
        async compareAndSwap(...args: Parameters<StoragePort["compareAndSwap"]>) {
          const done = await store.compareAndSwap(...args);
          if (args[2].machine.phase === stop) {
            document.title = "durable";
            await new Promise(() => {});
          }
          return done;
        },
      });
      void session.descend(request, 1);
    }, phase);
    await expect(page).toHaveTitle("durable");
    expect(
      await other.evaluate(async () => {
        return (await navigator.locks.query()).held?.some((l) => l.name?.endsWith(":w"));
      }),
    ).toBe(true);
    await page.close();
    const result = await other.evaluate(async () => {
      const { session, request } = (window as any).h;
      const { machine, revision } = await session.load();
      await session.descend(request, revision);
      const final = await session.load();
      return [
        machine.phase,
        machine.receipts.length,
        final.machine.relics.receipts.length,
        final.machine.journal.events.length,
      ];
    });
    expect(result).toEqual(
      ["COMMIT", "ACTIVE"].includes(phase) ? ["ACTIVE", 1, 1, 1] : ["IDLE", 0, 1, 1],
    );
  });
}

test("CAS alone excludes a racing writer and abort after put preserves the old row", async ({
  page,
  context,
}) => {
  const b = await context.newPage();
  await Promise.all([setup(page), setup(b)]);
  await page.evaluate(async () => {
    await (window as any).h.session.load();
  });
  const race = (p: Page) =>
    p.evaluate(async () => {
      const { store } = (window as any).h;
      return store.compareAndSwap("w", 1, { ...(await store.read("w")), revision: 2 });
    });
  expect((await Promise.all([race(page), race(b)])).sort()).toEqual([false, true]);
  await expect(
    page.evaluate(async () => {
      const { store } = (window as any).h;
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        const req = put.apply(this, args);
        req.onsuccess = () => this.transaction.abort();
        return req;
      };
      return store.compareAndSwap("w", 2, { ...(await store.read("w")), revision: 3 });
    }),
  ).rejects.toThrow(/abort/i);
  expect(await b.evaluate(async () => (await (window as any).h.session.load()).revision)).toBe(2);
});

test("missing storage or lock fails closed and preserves unrelated saves", async ({ page }) => {
  await setup(page);
  await page.evaluate(() => {
    localStorage.setItem("emberwood:forest-edge:v1", "untouched");
    Object.defineProperty(navigator, "locks", { value: undefined, configurable: true });
  });
  await expect(page.evaluate(() => (window as any).h.session.load())).rejects.toThrow(/Web Locks/);
  await page.evaluate(() => {
    delete (navigator as any).locks;
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await expect(page.evaluate(() => (window as any).h.session.load())).rejects.toThrow();
  expect(await page.evaluate(() => localStorage.getItem("emberwood:forest-edge:v1"))).toBe(
    "untouched",
  );
});

test("corrupt world remains untouched while another world can advance", async ({ page }) => {
  await setup(page);
  await page.evaluate(async () => {
    const { session, databaseName } = (window as any).h;
    await session.load();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(databaseName);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("worlds", "readwrite");
        tx.objectStore("worlds").put("{broken", "w");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      };
    });
  });
  await expect(page.evaluate(() => (window as any).h.session.load())).rejects.toThrow();
  const result = await page.evaluate(async () => {
    const { openTimeline, device } = (window as any).h;
    const other = openTimeline("w2", device);
    const command = {
      kind: "present.replant",
      amount: 3,
      worldId: "w2",
      zone: "ridge",
      commandId: "seed",
      presentDay: 1,
    };
    await other.apply([command], 1);
    const { ecology, revision } = await other.load();
    return [ecology.zones.ridge.cover, revision];
  });
  expect(result).toEqual([53, 2]);
  await expect(page.evaluate(() => (window as any).h.session.load())).rejects.toThrow();
});
