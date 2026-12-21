import type { Page } from "@playwright/test";
import { test, expect } from "./browser-fixture";

test("Camp trace graph is absent by default and read-only in the enabled fixture", async ({ page }) => {
  const graph = page.getByRole("button", { name: "Trace graph", exact: true });
  await page.goto("./?launch=new_world");
  await page.getByText("Four Signs Dais", { exact: true }).waitFor();
  await expect(graph).toHaveCount(0);
  // Only this Playwright page receives the enabled Vite module. No client override.
  await page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const graph = false");
    await route.fulfill({ response, body: source.replace("const graph = false", "const graph = true") });
  });
  await page.reload();
  await graph.waitFor();
  const history = () => page.evaluate(async () => {
    const { recent, worldKey } = await import("/src/adapters/worldMenu.ts");
    const id = localStorage.getItem(recent);
    if (!id) throw new Error("Missing camp world");
    const raw = localStorage.getItem(worldKey(id) + ":manifest");
    if (!raw) throw new Error("Missing camp manifest");
    return JSON.parse(raw).data.events;
  });
  const before = await history();
  await page.setViewportSize({ width: 740, height: 360 });
  await graph.click();
  const panel = page.getByRole("dialog", { name: "Trace graph" });
  await expect(panel.getByRole("heading", { name: "Trace graph", level: 2 })).toBeVisible();
  await expect(panel.getByText("Undiscovered")).toHaveCount(3);
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: /Past.*Undiscovered/ })).toHaveCSS("outline-style", "solid");
  const future = panel.getByRole("button", { name: /Future.*Undiscovered/ });
  await expect(future).toHaveCSS("border-top-style", "dashed");
  await future.click();
  await expect(future).toHaveAttribute("aria-pressed", "true");
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(panel.getByRole("listitem")).toHaveText("No entry yet.");
  await panel.getByRole("listitem").scrollIntoViewIfNeeded();
  await expect(panel.getByRole("button", { name: "Close" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await graph.click();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
  await graph.click();
  await panel.getByRole("heading").click();
  await expect(panel).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(panel).toHaveCount(0);
  expect(await history()).toEqual(before);
  // Felling and a separate canal record must not create a solid causal link.
  // Use the camp menu's keydown boundary so Escape reaches the native dialog.
  await page.locator("[data-world-menu]").evaluate(async bar => {
    const { showTraceGraph } = await import("/src/adapters/traceGraphPanel.ts");
    const { newWorld, dispatch, commitDescent } = await import("/src/timeline/events.ts");
    const camp = { era: "present", kind: "survivor" } as const;
    const deer = { era: "future", kind: "deer" } as const;
    const device = { unlockedHeroes: [], metaUnlocks: [] };
    const base = { worldId: "bank", zone: "valley", presentDay: 1 } as const;
    const home = dispatch(newWorld(base.worldId), [{ ...base, kind: "present.fell", commandId: "tree", amount: 1 }]);
    const away = commitDescent(home, { txId: "east", route: { activeForm: camp, targetForm: deer } }, device);
    const seen = dispatch(away, [{ ...base, kind: "future.observe", landmark: "canal", commandId: "observe:east" }]);
    showTraceGraph(bar, commitDescent(seen, {
      txId: "back", route: { activeForm: deer, targetForm: camp },
    }, device));
  });
  await expect(panel.getByText("Recorded", { exact: true })).toHaveCount(2);
  const separators = panel.locator("button[data-status] + div");
  await expect(separators).toHaveCount(2);
  for (const line of await separators.all()) await expect(line).toHaveCSS("border-left-style", "dashed");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

async function start(page: Page, fallback = false) {
  await page.route("**/storage-v6", (r) =>
    r.fulfill({ contentType: "text/html", body: "<!doctype html><title>V6</title>" }),
  );
  await page.goto("/storage-v6");
  await page.evaluate(async (fallback) => {
    if (fallback) Object.defineProperty(navigator, "locks", { value: undefined });
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("v6 must not open IndexedDB");
      },
    });
    const { openWorld } = await import("/src/adapters/storage/world.ts");
    const { sourceFrozen } = await import("/src/adapters/storage/freeze.ts");
    const { freshForest } = await import("/src/features/forestEdge/sim/state.ts");
    const { parseForestSave } = await import("/src/features/forestEdge/sim/save.ts");
    const forest = (raw: string) => {
      const state = parseForestSave(JSON.parse(raw));
      if (!state) throw new Error("invalid forest");
      return JSON.stringify(state);
    };
    const fresh = () =>
      openWorld({
        env: "e2e",
        worldId: "race",
        device: { unlockedHeroes: [], metaUnlocks: [] },
        codecs: { adventure: forest, forest, survival: (s: string) => s },
      });
    const p = fresh(),
      raw = JSON.stringify(freshForest());
    Object.assign(window, { v6: { fresh, p, raw, sourceFrozen } });
  }, fallback);
}
for (const fallback of [false, true]) {
  test("two writers and stale page, fallback=" + fallback, async ({ context, page }) => {
    const b = await context.newPage();
    await Promise.all([start(page, fallback), start(b, fallback)]);
    await page.evaluate(() =>
      (window as any).v6.p.write(
        { kind: "create", expectedRev: 0, shard: "survival", txId: "start" },
        "base",
      ),
    );
    await b.evaluate(() => (window as any).v6.p.load());
    const compete = (p: Page, txId: string) =>
      p.evaluate(async (txId) => {
        const { p } = (window as any).v6;
        try {
          await p.write({ kind: "autosave", shard: "survival", txId, expectedRev: 1 }, txId);
          return true;
        } catch (e) {
          if (!/busy|stale|lease/.test(String(e))) throw e;
          return false;
        }
      }, txId);
    const results = await Promise.all([compete(page, "a"), compete(b, "b")]);
    expect(results.filter(Boolean).length).toBeLessThanOrEqual(1);
    if (!results.some(Boolean)) {
      expect(fallback).toBe(true);
      expect(await compete(page, "a")).toBe(true);
    }
    const old = results[1] ? page : b;
    expect(await old.evaluate(() => (window as any).v6.p.load().raw)).toBe(results[1] ? "b" : "a");
    await expect(
      old.evaluate(() =>
        (window as any).v6.p.write(
          { kind: "autosave", shard: "survival", txId: "late", expectedRev: 2 },
          "bad",
        ),
      ),
    ).rejects.toThrow(/stale/);
  });
}
test("source freezes, target previews, reload after commit redisplays one receipt", async ({
  page,
  context,
}) => {
  const b = await context.newPage();
  await start(page);
  const tx = await page.evaluate(async () => {
    const { p, raw, sourceFrozen } = (window as any).v6;
    await p.write({ kind: "create", expectedRev: 0, shard: "survival", txId: "start" }, "base");
    const staged = await p.write(
      {
        kind: "transfer",
        expectedRev: 1,
        shard: "forest",
        txId: "go",
        descent: {
          txId: "go",
          route: {
            activeForm: { era: "present", kind: "survivor" },
            targetForm: { era: "future", kind: "deer" },
          },
          relic: { kind: "acquire", slot: 0, instanceId: "unique", txId: "go", itemId: "bud" },
        },
      },
      raw,
    );
    return { ...staged, frozen: sourceFrozen() };
  });
  expect(tx.frozen).toBe(true);
  await start(b);
  const before = await b.evaluate(async (tx) => {
    const { p } = (window as any).v6;
    const view = p.target("go", tx.ticket, 1);
    const source = p.load();
    await view.confirm(true);
    return [view.status, source.raw, source.current.receipts.length];
  }, tx);
  expect(before).toEqual(["preview", "base", 0]);
  await start(b);
  expect(
    await b.evaluate((tx) => {
      const { p } = (window as any).v6;
      const { current } = p.load();
      return [
        p.target("go", tx.ticket, 1).replayed,
        current.active,
        current.cursor,
        current.relics.receipts.length,
      ];
    }, tx),
  ).toEqual([true, "forest", 1, 1]);
});
test("Chromium localStorage write and cold-open samples", async ({ page }) => {
  await start(page);
  const metrics = await page.evaluate(async () => {
    const { p, raw, fresh } = (window as any).v6;
    const writes = [],
      reads = [];
    for (let i = 0; i < 60; i++) {
      const begin = performance.now();
      await p.write({ kind: i ? "autosave" : "create", txId: "b" + i, shard: "forest", expectedRev: i }, raw);
      const middle = performance.now(),
        session = fresh();
      const v = session.load();
      const end = performance.now();
      session.dispose();
      if (v.current.rev !== i + 1) throw new Error("bad revision");
      if (i >= 10) {
        writes.push(middle - begin);
        reads.push(end - middle);
      }
    }
    function stats(times: number[]) {
      times.sort((a, b) => a - b);
      return { p50: times[24], p95: times[47] };
    }
    return { bytes: raw.length, writes: stats(writes), reads: stats(reads) };
  });
  const cold = [];
  for (let i = 0; i < 20; i++) {
    await start(page);
    const sample = await page.evaluate(() => {
      const { fresh } = (window as any).v6;
      const before = performance.now(),
        saved = fresh().load();
      return { elapsed: performance.now() - before, rev: saved.current.rev };
    });
    expect(sample.rev).toBe(60);
    cold.push(sample.elapsed);
  }
  cold.sort((a, b) => a - b);
  console.log("v6 Chromium", JSON.stringify({ ...metrics, reload: { p50: cold[9], p95: cold[18] } }));
});

test("revoked fallback lease after candidate write never reaches publication", async ({ page }) => {
  await start(page, true);
  await page.evaluate(async () => {
    const { p } = (window as any).v6;
    await p.write({ kind: "create", shard: "survival", expectedRev: 0, txId: "new" }, "source");
    const put = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      put.call(this, key, value);
      if (key.endsWith(":survival:B")) {
        const lease = Object.keys(localStorage).find((k) => k.includes(":lease:"));
        if (lease) localStorage.removeItem(lease);
      }
    };
  });
  await expect(
    page.evaluate(() =>
      (window as any).v6.p.write(
        { kind: "autosave", shard: "survival", expectedRev: 1, txId: "lost" },
        "new",
      ),
    ),
  ).rejects.toThrow(/lease/);
  await start(page, true);
  expect(await page.evaluate(() => (window as any).v6.p.load().raw)).toBe("source");
});

test("Root Veins follows valley cover only in the enabled deer view", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const deer = button("Future · Deer");
  const back = button("Return to present");
  const card = page.locator("aside section[data-variant]");
  await page.goto("./?launch=new_world");
  const repair = button("Repair dais · 1 wood");
  await repair.or(deer).first().waitFor();
  if (await repair.isVisible()) await repair.click();
  await deer.click();
  await back.waitFor();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Root Veins")).toHaveCount(0);

  await page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const ancientTree = false");
    await route.fulfill({ response, body: source.replace("const ancientTree = false", "const ancientTree = true") });
  });
  await page.reload();
  await page.setViewportSize({ width: 740, height: 360 });
  for (const [variant, detail, amount] of [
    ["baseline", "Narrow growth rings", 0],
    ["halfDry", "Half the crown", -4],
    ["seedlings", "Seedlings", 5],
  ] as const) {
    if (amount) {
      await back.click();
      await deer.waitFor();
      await page.evaluate(async amount => {
        const { liveWorld: world } = await import("/src/adapters/liveWorld.ts");
        if (!world?.raw || !await world.save(world.raw, [{
          worldId: world.worldId, presentDay: world.presentDay, zone: "valley",
          commandId: "fixture:" + amount, amount: Math.abs(amount),
          kind: amount < 0 ? "present.fell" : "present.replant",
        }])) throw new Error("Camp fixture save failed");
      }, amount);
      await deer.click();
    }
    await expect(card).toHaveAttribute("data-variant", variant);
    await expect(card.getByRole("heading", { name: "Root Veins" })).toBeVisible();
    await expect(card).toContainText(detail);
    await expect(card).toContainText("hand-laid stone ring");
    await expect(card).toContainText("Narrow growth rings recur at even intervals.");
    await expect(card.locator("svg [stroke-dasharray]")).toBeVisible();
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test("Eastern beacon retains both carvings as its light fades", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const deer = button("Future · Deer");
  const back = button("Return to present");
  const card = page.locator('aside [data-beacon="final_beacon"]');
  await page.goto("./?launch=new_world");
  const repair = button("Repair dais · 1 wood");
  await repair.or(deer).first().waitFor();
  if (await repair.isVisible()) await repair.click();
  await deer.click();
  await back.waitFor();
  await expect(card).toHaveCount(0);

  await page.route("**/core/features/flags.ts*", async route => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("const lighthouse = false");
    await route.fulfill({ response, body: source.replace("const lighthouse = false", "const lighthouse = true") });
  });
  await page.reload();
  for (const light of ["steady", "dimmed"]) {
    if (light === "dimmed") {
      await back.click();
      await deer.waitFor();
      await page.evaluate(async () => {
        const { liveWorld: world } = await import("/src/adapters/liveWorld.ts");
        if (!world?.raw || !await world.save(world.raw, [{
          worldId: world.worldId, presentDay: world.presentDay, zone: "valley",
          commandId: "fixture:beacon", amount: 4, kind: "present.fell",
        }])) throw new Error("Camp fixture save failed");
      });
      await deer.click();
    }
    const lamp = card.locator(`svg [data-light="${light}"]`);
    await expect(lamp).toBeVisible();
    const opacity = await lamp.evaluate(el => Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThan(0);
    if (light === "dimmed") expect(opacity).toBeLessThan(1);
    else expect(opacity).toBe(1);
    await expect(card).toContainText("Fresh mortar");
    await expect(card).toContainText("Two layers of carving");
    const layers = card.locator("svg [data-layer]");
    await expect(layers).toHaveCount(2);
    await expect(layers.first()).toHaveAttribute("data-layer", "observatory");
    await expect(layers.last()).toHaveAttribute("data-layer", "fireWatch");
  }
});
