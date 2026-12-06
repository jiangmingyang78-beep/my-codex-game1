import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Guest = { id: number; kind: string; x: number; y: number };

async function openNight(page: Page, peaceful: boolean) {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() =>
    Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    ),
  );
  if (!key) throw new Error("Missing disposable Survival save");
  await page.goto("/");
  await page.evaluate(({ key, peaceful }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    Object.assign(file.survival, {
      age: 2 * 192 + 160,
      winterDay: 3,
      peacefulNight: peaceful,
      fuel: 120,
    });
    file.survival.stock["shiwu-0004"] = 2;
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, peaceful });
  await title.click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  const read = () => page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key) ?? "null").survival, key);
  const revisit = async (guest: Guest) => {
    await page.goto("/");
    await page.evaluate(({ key, guest }) => {
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      Object.assign(file.hero, { x: guest.x, y: guest.y });
      localStorage.setItem(key, JSON.stringify(file));
    }, { key, guest });
    await title.click();
    await expect(page.locator("#worldSeed")).toContainText("52");
  };
  return { read, revisit };
}

test("the Dusk Ptarmigan spawns, renders and accepts one offering across reload", async ({ page }, testInfo) => {
  const { read, revisit } = await openNight(page, true);
  await expect.poll(async () => (await read()).peacefulVisit.day).toBe(3);
  const before = await read();
  const guests: Guest[] = before.peacefulVisit.visitors;
  expect(guests[0]).toMatchObject({ id: 0, kind: "dusk_ptarmigan" });
  const bird = guests[0];
  const frame = testInfo.outputPath("ptarmigan-at-hearth.png");
  await page.locator("#game").screenshot({ path: frame });
  await testInfo.attach("Dusk Ptarmigan at game scale", {
    path: frame,
    contentType: "image/png",
  });
  await revisit(bird);
  const offer = page.locator("#visitorOffer");
  await expect(offer).toHaveText("E · Offer Wild Berries ×1 to Dusk Ptarmigan");
  await offer.click();
  const message = page.locator("#message");
  await expect(message).toHaveText(/^Dusk Ptarmigan left you .+\.$/);
  const after = await read();
  expect(after.stock["shiwu-0004"]).toBe(1);
  expect(after.peacefulVisit.visitors).toEqual(guests.slice(1));
  const gains = Object.entries(after.stock).filter(
    ([id, count]) => count !== before.stock[id] && id !== "shiwu-0004",
  );
  expect(gains).toHaveLength(1);
  const [gift, amount] = gains[0];
  expect(amount).toBe(before.stock[gift] + 1);
  await revisit(bird);
  await expect(offer).toBeHidden();
  expect((await read()).stock[gift]).toBe(amount);
});

test("standard Survival does not spawn peaceful guests", async ({ page }) => {
  const { read } = await openNight(page, false);
  await expect(page.locator("#visitorOffer")).toBeHidden();
  await page.locator("#saveFarm").click();
  expect((await read()).peacefulVisit.visitors).toEqual([]);
});
