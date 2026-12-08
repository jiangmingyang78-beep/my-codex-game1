import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function besideOwl(page: Page) {
  const survival = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await survival.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing disposable Survival save");
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    Object.assign(file.survival, {
      age: 2 * 192 + 160,
      winterDay: 3,
      peacefulNight: true,
      fuel: 120,
      peacefulVisit: {
        day: 3,
        visitors: [{ id: 0, kind: "night_owl", x: 72, y: 264 }],
      },
    });
    file.survival.stock["shiwu-0004"] = 2;
    localStorage.setItem(key, JSON.stringify(file));
    return key;
  });
  await survival.click();
  await expect(page.locator("#visitorOffer")).toBeVisible();
  const read = () => page.evaluate((id) => localStorage.getItem(id), key);
  const offer = page.locator("#visitorOffer");
  const message = page.locator("#message");
  return { key, offer, message, read };
}

function checkOneExchange(before: string | null, after: string | null) {
  const original = JSON.parse(before ?? "null").survival;
  const result = JSON.parse(after ?? "null").survival;
  expect(result.peacefulVisit).toEqual({ day: 3, visitors: [] });
  expect(result.stock["shiwu-0004"]).toBe(1);
  const changes = Object.entries<number>(result.stock)
    .map(([id, count]) => count - (original.stock[id] ?? 0))
    .filter((change) => change !== 0);
  expect(changes.sort((a, b) => a - b)).toEqual([-1, 1]);
}

test("A successful quiet visitor exchange saves one gift without a warning", async ({
  page,
}) => {
  const { offer, message, read } = await besideOwl(page);
  const before = await read();
  await offer.click();
  await expect(message).toHaveText(/^Curious Night Owl left you .+\.$/);
  await expect(offer).toBeHidden();
  checkOneExchange(before, await read());
});

test("A quiet visitor gift with a denied save explains how to retry without trading twice", async ({
  page,
}) => {
  const { key, offer, message, read } = await besideOwl(page);
  const before = await page.evaluate((id) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === id)
        throw new DOMException("Test checkpoint is full", "QuotaExceededError");
      write.call(this, key, value);
    };
    Reflect.set(window, "restoreVisitorWrites", () => {
      Storage.prototype.setItem = write;
    });
    return localStorage.getItem(id);
  }, key);
  await offer.click();
  await expect(message).toContainText(/^Curious Night Owl left you /);
  await expect(message).toContainText("only in the current tab");
  await expect(message).toContainText("then save again before leaving");
  await expect(offer).toBeHidden();
  expect(await read()).toBe(before);

  await page.evaluate(() => Reflect.get(window, "restoreVisitorWrites")());
  await page.locator("#saveFarm").click();
  await expect(message).toHaveText("Survival progress saved.");
  const finished = await read();
  checkOneExchange(before, finished);
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await expect(offer).toBeHidden();
  checkOneExchange(before, await read());
});
