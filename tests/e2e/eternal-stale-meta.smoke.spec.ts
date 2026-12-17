import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { advanceEternalScene, observeEternalScene } from "./eternal-scene-fixture";
import { launchAdventure } from "./launch";

const key = "emberwood-torch:meta:v1";

test("An older Eternal session keeps the other tab's progress when it settles", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const other = await context.newPage();
  await other.goto("/env.json");
  await page.goto("/");
  await launchAdventure(page);
  await observeEternalScene(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await advanceEternalScene(page, 1500);
  const id = await page.evaluate(() => Reflect.get(window, "eternalTestScene").session.state.runId);
  const newer = {
    schemaVersion: 1,
    unlockedHeroes: ["lin_tinder", "gale_smith"],
    settledRunIds: ["other-tab"],
    eternalBestSec: 900,
    eternalBestKills: 70,
    progress: { totalKills: 100, totalConsumablesCrafted: 23, defeatedBossIds: [] },
  };
  await other.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(newer)]);
  await page.evaluate(() => {
    Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
  });
  await expect(page.getByRole("region", { name: "Run results" })).toBeVisible();
  const read = () => other.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
  // Require the local commit as well as the remote fields. A skipped write fails.
  await expect.poll(async () => (await read()).settledRunIds).toContain(id);
  const stored = await read();
  expect(stored).toMatchObject({
    ...newer,
    unlockedHeroes: expect.arrayContaining(newer.unlockedHeroes),
    settledRunIds: expect.arrayContaining(["other-tab", id]),
  });
  expect(stored.settledRunIds.filter((item: string) => item === id)).toHaveLength(1);
  await page.reload();
  expect(await read()).toEqual(stored);
});

test("Two overlapping Eternal results each settle once in shared storage", async ({
  page,
  context,
}) => {
  test.setTimeout(75_000);
  const pages = [page, await context.newPage()];
  const ids = await Promise.all(pages.map(async tab => {
    await tab.goto("/");
    await launchAdventure(tab);
    await observeEternalScene(tab);
    await tab.locator('[data-ocid="title.eternal_button"]').click();
    await button(tab, "Start fighting").click();
    await advanceEternalScene(tab, 1500);
    return tab.evaluate(() => Reflect.get(window, "eternalTestScene").session.state.runId);
  }));
  expect(new Set(ids).size).toBe(2);
  await Promise.all(pages.map(async tab => {
    await tab.evaluate(() => {
      Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
    });
    await expect(tab.getByRole("region", { name: "Run results" })).toBeVisible();
  }));
  const receipts = () => page.evaluate(k =>
    JSON.parse(localStorage.getItem(k) ?? "{}").settledRunIds ?? [], key);
  await expect.poll(receipts).toEqual(expect.arrayContaining(ids));
  expect(await receipts()).toHaveLength(2);
  await pages[1].reload();
  expect(await receipts()).toHaveLength(2);
});

test("Eternal preserves shared bytes when browser lock coordination is absent", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => Object.defineProperty(navigator, "locks", { value: undefined }));
  await page.goto("/env.json");
  const before = JSON.stringify({ schemaVersion: 1, eternalBestSec: 0, eternalBestKills: 5 });
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, before]);
  await page.goto("/");
  await launchAdventure(page);
  await observeEternalScene(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await advanceEternalScene(page, 1500);
  await page.evaluate(() => {
    Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
  });
  const result = page.getByRole("region", { name: "Run results" });
  await expect(result.getByText("New record not saved. Check browser storage.")).toBeVisible();
  await page.reload();
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(before);
});

test("A failed Eternal settlement can be retried without losing the other tab's result", async ({
  page, context,
}) => {
  test.setTimeout(60_000);
  const other = await context.newPage();
  await other.goto("/env.json");
  await page.goto("/");
  await launchAdventure(page);
  await observeEternalScene(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await advanceEternalScene(page, 1500);
  const id = await page.evaluate(k => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === k && !Reflect.get(window, "quotaRestored"))
        throw new DOMException("Test storage full", "QuotaExceededError");
      return write.call(this, name, value);
    };
    const session = Reflect.get(window, "eternalTestScene").session;
    session.state.hero.hp = 0;
    return session.state.runId;
  }, key);
  const retry = button(page, "Retry saving progress");
  await retry.click();
  await expect(page.getByRole("region", { name: "Run results" })).toContainText("Save failed.");
  const newer = JSON.stringify({schemaVersion: 1, settledRunIds:["another"], eternalBestKills: 10});
  await other.evaluate(([k, v]) => localStorage.setItem(k, v), [key, newer]);
  await page.evaluate(() => Reflect.set(window, "quotaRestored", true));
  await retry.press("Enter");
  await expect(page.getByText("Device progress saved.", { exact: true })).toBeVisible();
  await expect(retry).toHaveCount(0);
  await page.reload();
  const saved = await other.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
  expect(saved.settledRunIds).toEqual(["another", id]);
  expect(saved.eternalBestKills).toBe(10);
  expect(saved.eternalBestSec).toBeGreaterThanOrEqual(1);
});

test("The title reads existing device records even when the storage probe cannot write", async ({ page }) => {
  await page.goto("/env.json");
  const before = JSON.stringify({ schemaVersion: 1, eternalBestSec: 900, eternalBestKills: 70 });
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, before]);
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === "emberwood-torch:probe")
        throw new DOMException("Test quota full", "QuotaExceededError");
      return write.call(this, name, value);
    };
  });
  await page.goto("/");
  await launchAdventure(page);
  await expect(page.locator('[data-ocid="title.eternal_button"]')).toContainText(
    "Best survival 15:00 · Most kills 70",
  );
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(before);
});
