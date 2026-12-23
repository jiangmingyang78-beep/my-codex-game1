import { checkTraceFeedback } from "./traceFeedback";
import type { Page } from "@playwright/test";
import type { StoragePort } from "../../src/frontend/src/timeline/storagePort";
import { expect, test } from "./browser-fixture";

async function setup(page: Page) {
  await page.route("**/timeline-test", (r) =>
    r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Timeline</title>" }),
  );
  await page.goto("/timeline-test");
  await page.evaluate(async () => {
    const { openTimeline } = await import("/src/game/runtime/timeline/session.ts");
    const { browserStorage, databaseName } = await import("/src/game/runtime/timeline/browserStorage.ts");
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

test("Trace graph explores eight facts without writing a timeline or changing flags", async ({page}) => {
  // A real Vite document keeps the local WebSocket origin. Mount only the panel.
  await page.route("**/src/main.tsx*", route => route.fulfill({
    contentType: "text/javascript", body: 'document.querySelector("#root").id="bar";',
  }));
  await page.goto("/");
  await page.setViewportSize({width:740,height:360});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(async () => {
    const {showTraceGraph} = await import("/src/adapters/traceGraphPanel.ts");
    const {newWorld,commitDescent,dispatch} = await import("/src/timeline/events.ts");
    const camp = {era:"present",kind:"survivor"} as const;
    const past = {era:"past",kind:"hero",heroId:"lin_tinder"} as const;
    const device = {unlockedHeroes:[],metaUnlocks:[]};
    const away = commitDescent(newWorld("graph"), {txId:"out",route:{activeForm:camp,targetForm:past}},device);
    const found = dispatch(away, [{worldId:"graph",zone:"valley",presentDay:1,kind:"past.knowledge_discovered",
      commandId:"plan",knowledgeId:"sluice",visualEcho:{canal:"damaged"}}]);
    const home = commitDescent(found,{txId:"back",route:{activeForm:past,targetForm:camp}},device);
    const before = JSON.stringify(home.events);
    Object.assign(window, {
      preview: (ready:boolean) => showTraceGraph(document.querySelector("#bar")!,home,ready),
      intact: () => before === JSON.stringify(home.events),
    });
    showTraceGraph(document.querySelector("#bar")!,home,true);
  });
  const panel = page.getByRole("dialog");
  const eras = panel.locator("[data-status]");
  const facts = panel.locator("[data-fact]");
  await expect(panel.locator("canvas")).toHaveCount(3);
  await expect(panel.locator('[data-status="witnessed"] small')).toHaveCSS("animation-name","none");
  await page.keyboard.press("Tab");
  await expect(eras.first()).toBeFocused();
  await expect(facts).toHaveCount(2);
  await facts.first().click();
  await expect(panel.getByRole("listitem")).toContainText("Record #2");
  await eras.first().press("ArrowDown");
  await expect(eras.nth(1)).toBeFocused();
  await expect(facts).toHaveCount(3);
  const hint = panel.locator(".trace-heading button");
  await expect(hint).toBeInViewport();
  for (const line of ["Camp","Present","complete the repair"]) {
    await hint.click();
    await expect(panel.locator("p")).toContainText(line);
  }
  await hint.click();
  await expect(panel.locator("p")).toBeEmpty();
  await eras.last().click();
  await expect(facts).toHaveCount(3);
  await facts.last().click();
  await expect(panel.getByRole("listitem")).toHaveText("No entry yet.");
  await eras.first().click();
  await facts.first().click();
  const map = panel.locator(".trace-map");
  await panel.getByRole("button",{name:"All 8 traces"}).click();
  const tiles = map.locator("[data-trace-id]");
  await expect(tiles).toHaveCount(8);
  const plan = map.locator('[data-trace-id="aq.obs.blueprint"]');
  await expect(plan).toHaveAttribute("aria-pressed","true");
  await expect(panel.locator("output")).toContainText("Record #2");
  await plan.press("ArrowRight");
  await expect(map.locator('[data-trace-id="aq.obs.repaired"]')).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(panel.locator("output")).toContainText("can repair");
  const mapHint = panel.locator(".trace-hints");
  for (const line of ["Camp","Present","complete the repair"]) {
    await mapHint.getByRole("button").click();
    await expect(mapHint.locator("p")).toContainText(line);
  }
  await map.locator('[data-trace-id="aq.obs.deer_path"]').click();
  await expect(mapHint.locator("p")).toBeEmpty();
  await expect(panel.locator("output")).toHaveText("No entry yet.");
  await panel.getByRole("button",{name:"By era"}).click();
  await expect(map).toBeHidden();
  await expect(eras.last()).toHaveAttribute("aria-pressed","true");
  await expect(facts.last()).toHaveAttribute("aria-pressed","true");
  await facts.first().click();
  await panel.getByRole("button",{name:"All 8 traces"}).click();
  await expect(map.locator('[data-trace-id="aq.obs.future_east_bank"]')).toHaveAttribute("aria-pressed","true");
  await panel.getByRole("button",{name:"By era"}).click();
  await checkTraceFeedback(page);
  await panel.getByRole("checkbox").uncheck();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.setViewportSize({width:320,height:550});
  await page.evaluate(() => {
    document.documentElement.lang="zh";
    Reflect.get(window,"preview")(false);
  });
  await expect(panel.getByRole("checkbox")).not.toBeChecked();
  await eras.nth(1).click();
  await expect(panel.locator('[data-fact="aq.act.can_repair"]')).toContainText("不可行动");
  await expect(panel).not.toContainText("在这里可以修缮水渠");
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await panel.getByRole("button",{name:/全图/}).click();
  await expect(tiles).toHaveCount(8);
  await expect(map.locator('[data-trace-id="aq.act.can_repair"]')).toContainText("不可行动");
  await mapHint.getByRole("button").click();
  await mapHint.getByRole("button").click();
  await expect(mapHint.getByRole("button")).toHaveText("收起提示");
  expect(await tiles.evaluateAll(items => {
    const slots = new Set(items.map(el => getComputedStyle(el).gridArea));
    return slots.size===8 && items.every(el => el.scrollWidth<=el.clientWidth && el.clientHeight>=44);
  })).toBe(true);
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await panel.getByRole("button",{name:"关闭"}).click();
  await expect(panel).toHaveCount(0);
  expect(await page.evaluate(()=>Reflect.get(window,"intact")() && !localStorage.length)).toBe(true);
});
