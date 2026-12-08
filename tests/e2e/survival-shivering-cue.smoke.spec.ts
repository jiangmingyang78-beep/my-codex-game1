import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function coldCamp(page: Page, lit: boolean) {
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate((lit) => {
    const key = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    );
    if (!key) throw new Error("Missing disposable Survival save");
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    Object.assign(data.survival, {
      cozyMode: true,
      age: 10,
      fuel: lit ? 120 : 0,
      hunger: 70,
      shivering: false,
      temperature: 0,
      warmUntil: 0,
      weather: { weatherId: "clear", remainingSec: 100 },
      survivalCondition: {
        wetness: 0,
        temperature: 0,
        sanity: 100,
        tier: 0,
        warmCharge: 0,
        coldCharge: 0,
      },
    });
    data.survival.stock["shiwu-0011"] = 1;
    localStorage.setItem(key, JSON.stringify(data));
    return key;
  }, lit);
  await start.click();
  await expect(page.locator("#message")).toHaveText(
    "You're shivering. Stay beside a lit campfire or use a hot provision, such as Pine Needle Tea.",
  );
  const read = () =>
    page.evaluate(
      (id) => JSON.parse(localStorage.getItem(id) ?? "null").survival,
      key,
    );
  expect((await read()).shivering).toBe(true);
  return { read };
}

test("A cold camper can use the named tea without needing a fire", async ({
  page,
}) => {
  const { read } = await coldCamp(page, false);
  await page.locator("#openPack").click();
  await page.locator('#packStock [data-use="pineTea"]').click();
  await expect(page.locator("#packStatus")).toContainText("Shivering cleared");
  let world = await read();
  expect(world.shivering).toBe(false);
  expect(world.stock["shiwu-0011"]).toBe(0);
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  world = await read();
  expect(world.shivering).toBe(false);
  expect(world.stock["shiwu-0011"]).toBe(0);
});

test("Staying beside the lit campfire clears shivering without spending tea", async ({
  page,
}) => {
  const { read } = await coldCamp(page, true);
  await expect(page.locator("#message")).toHaveText(
    "You warmed up. Shivering cleared.",
    { timeout: 18000 },
  );
  await expect.poll(async () => (await read()).shivering).toBe(false);
  expect((await read()).stock["shiwu-0011"]).toBe(1);
});
