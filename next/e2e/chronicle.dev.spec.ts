import { expect, type Page, test } from "@playwright/test";
import type { Chronicle, ChronicleDraft, StoredRecord } from "../shared/contracts";

type TestApi = Chronicle & { read(worldId: string): Promise<StoredRecord | null> };
declare global {
  interface Window {
    __CHRONICLE_TEST__?: TestApi;
  }
}

const WORLD = "0123456789abcdef0123456789abcdef";
const OLD_KEY = "emberwood-survival-1";
const OLD_VALUE = '{"old":"save"}';

const found = (key: string): ChronicleDraft => ({
  key,
  at: 1,
  body: { type: "past.knowledge_found", knowledgeId: key },
});

const ready = (page: Page) => page.waitForFunction(() => window.__CHRONICLE_TEST__ !== undefined);

async function open(page: Page): Promise<void> {
  await page.goto("/e2e/chronicle.html");
  await ready(page);
}

const append = (page: Page, drafts: ChronicleDraft[]) =>
  page.evaluate(([world, list]) => window.__CHRONICLE_TEST__!.append(world, list), [WORLD, drafts] as const);
const load = (page: Page) => page.evaluate((world) => window.__CHRONICLE_TEST__!.load(world), WORLD);
const read = (page: Page) => page.evaluate((world) => window.__CHRONICLE_TEST__!.read(world), WORLD);

/** Puts text in the database without going through the chronicle. */
const writeRaw = (page: Page, text: string) =>
  page.evaluate(
    async ([key, value]) => {
      const path = "/shared/platform/indexedDbStorage.ts";
      const { createIndexedDbStorage } = await import(/* @vite-ignore */ path);
      return createIndexedDbStorage().write(key, value, null);
    },
    [`emberwood:next:chronicle:${WORLD}`, text] as const,
  );

const oldSave = (page: Page) => page.evaluate((key) => localStorage.getItem(key), OLD_KEY);

test.beforeEach(async ({ context }) => {
  // Seeds an old-game save once per tab; a reload must not restore it.
  await context.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(key, value);
        sessionStorage.setItem("seeded", "1");
      }
    },
    [OLD_KEY, OLD_VALUE] as const,
  );
});

test("exposes exactly the three test functions", async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => Object.keys(window.__CHRONICLE_TEST__!).sort())).toEqual([
    "append",
    "load",
    "read",
  ]);
});

test("data survives a reload and the old save is untouched", async ({ page }) => {
  await open(page);
  expect(await read(page)).toBeNull();
  expect(await append(page, [found("a")])).toEqual({ ok: true, added: 1 });
  const stored = await read(page);
  await page.reload();
  await ready(page);
  expect(await read(page)).toEqual(stored);
  expect(await load(page)).toMatchObject({ ok: true, facts: { knowledge: ["a"] } });
  expect(await append(page, [found("a")])).toEqual({ ok: true, added: 0 });
  expect(await read(page)).toEqual(stored);
  expect(await oldSave(page)).toBe(OLD_VALUE);
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name))).toEqual([
    "emberwood:next",
  ]);
});

test("two tabs writing together lose nothing", async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await open(first);
  await open(second);
  const rounds = 20;
  // Both tabs start each round at the same wall-clock moment.
  const race = (page: Page, key: string, start: number) =>
    page.evaluate(
      async ([world, entry, at]) => {
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, at - Date.now())));
        return window.__CHRONICLE_TEST__!.append(world, [entry]);
      },
      [WORLD, found(key), start] as const,
    );
  for (let round = 0; round < rounds; round++) {
    const start = Date.now() + 20;
    const results = await Promise.all([race(first, `a${round}`, start), race(second, `b${round}`, start)]);
    expect(results).toEqual([
      { ok: true, added: 1 },
      { ok: true, added: 1 },
    ]);
  }
  const result = await load(first);
  if (!result.ok) throw new Error(result.detail);
  expect(result.events.map((event) => event.seq)).toEqual(Array.from({ length: rounds * 2 }, (_, i) => i));
  expect(new Set(result.events.map((event) => event.key)).size).toBe(rounds * 2);
  expect(await oldSave(first)).toBe(OLD_VALUE);
});

test("storage compare-and-set refuses a used revision", async ({ page }) => {
  await open(page);
  const outcomes = await page.evaluate(async () => {
    const path = "/shared/platform/indexedDbStorage.ts";
    const { createIndexedDbStorage } = await import(/* @vite-ignore */ path);
    const storage = createIndexedDbStorage();
    const key = "emberwood:next:test:cas";
    return [
      await storage.write(key, "one", null),
      await storage.write(key, "two", null),
      await storage.write(key, "two", 1),
      await storage.write(key, "three", 1),
      await storage.read(key),
    ];
  });
  expect(outcomes).toEqual(["ok", "stale", "ok", "stale", { rev: 2, text: "two" }]);
});

test("damaged stored text is reported and left as it was", async ({ page }) => {
  await open(page);
  expect(await writeRaw(page, "not json")).toBe("ok");
  expect(await load(page)).toMatchObject({ ok: false, reason: "corrupt", raw: "not json" });
  expect(await append(page, [found("a")])).toMatchObject({ ok: false, reason: "corrupt" });
  expect(await read(page)).toEqual({ rev: 1, text: "not json" });
  expect(await oldSave(page)).toBe(OLD_VALUE);
});
