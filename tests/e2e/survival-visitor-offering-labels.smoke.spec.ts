import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const woodId = "cailiao-0001";
const berriesId = "shiwu-0004";
const owl = "Curious Night Owl";

async function besideGuest(page: Page, wood: number, berries: number) {
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(
    ({ wood, berries, woodId, berriesId }) => {
      const key = Object.keys(localStorage).find((id) =>
        /^emberwood-survival-1:g\d+-52$/.test(id),
      );
      if (!key) throw new Error("Missing Survival seed 52");
      const file = JSON.parse(localStorage.getItem(key)!);
      const { survival } = file;
      Object.assign(survival, {
        age: 2 * 192 + 160,
        winterDay: 3,
        peacefulNight: true,
        fuel: 120,
        peacefulVisit: {
          day: 3,
          visitors: [{ id: 0, kind: "night_owl", x: 72, y: 264 }],
        },
      });
      survival.stock[woodId] = wood;
      survival.stock[berriesId] = berries;
      survival.quickbar[4] = woodId;
      localStorage.setItem(key, JSON.stringify(file));
      return key;
    },
    { wood, berries, woodId, berriesId },
  );

  const enter = async () => {
    await start.click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16", {
      timeout: 12_000,
    });
  };
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        stock: survival.stock as Record<string, number>,
        visitors: survival.peacefulVisit.visitors.length,
      };
    }, key);
  await enter();
  return { offer: page.locator("#visitorOffer"), enter, read };
}

test("A quiet visitor shows the exact stocked offering and spends one held Wood", async ({
  page,
}) => {
  test.setTimeout(75_000);
  const { offer, enter, read } = await besideGuest(page, 2, 2);
  await expect(offer).toHaveText(`E · Offer Wild Berries ×1 to ${owl}`);
  const before = await read();
  await page
    .locator("#quickSlots")
    .getByRole("button", { name: /Wood/ })
    .click();
  await expect(offer).toHaveText(`E · Offer Wood ×1 to ${owl}`);
  await page.keyboard.press("e");
  const message = page.locator("#message");
  await expect(message).toHaveText(/^Curious Night Owl left you .+\.$/, {
    timeout: 10_000,
  });
  await expect(offer).toBeHidden();
  const after = await read();
  expect(after.stock[woodId]).toBe(1);
  expect(after.stock[berriesId]).toBe(2);
  expect(after.visitors).toBe(0);
  const gains = Object.entries(after.stock).filter(
    ([id, count]) => count > (before.stock[id] ?? 0),
  );
  expect(gains).toHaveLength(1);
  expect(gains[0][1] - (before.stock[gains[0][0]] ?? 0)).toBe(1);
  await page.goto("/");
  await enter();
  await expect(offer).toBeHidden();
  expect(await read()).toEqual(after);
});

test("With no offerings, the visitor names the usable inventory items", async ({
  page,
}) => {
  test.setTimeout(70_000);
  const { offer, read } = await besideGuest(page, 0, 0);
  await expect(offer).toHaveText(`${owl} · Bring Wild Berries or Wood`);
  await offer.click();
  await expect(page.locator("#message")).toHaveText(
    "Bring Wild Berries or Wood for the visitor.",
  );
  expect((await read()).visitors).toBe(1);
});

test.describe("Touch Survival offering", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("A touch player can offer Wood without a desktop E hint", async ({
    page,
  }) => {
    test.setTimeout(75_000);
    const { offer, read } = await besideGuest(page, 1, 0);
    await expect(offer).toHaveText(`Offer Wood ×1 to ${owl}`);
    await offer.scrollIntoViewIfNeeded();
    await offer.tap();
    await expect(page.locator("#message")).toHaveText(
      /^Curious Night Owl left you .+\.$/,
      { timeout: 10_000 },
    );
    const after = await read();
    expect(after.stock[woodId]).toBe(0);
    expect(after.visitors).toBe(0);
  });
});
