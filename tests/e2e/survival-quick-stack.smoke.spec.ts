import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const wood = "cailiao-0001";
const stone = "cailiao-0002";
const cell = "804";

async function openChest(
  page: Page,
  chestWood = 97,
  packWood = 5,
  chestStone = 0,
) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, cell, wood, stone, chestWood, packWood, chestStone }) => {
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Missing disposable seed 52");
      const save = JSON.parse(raw);
      save.survival.builds[cell] = "jianzhu-0012";
      save.survival.facilityStates[cell] = {
        hp: 40,
        stock: {
          ...(chestWood ? { [wood]: chestWood } : {}),
          ...(chestStone ? { [stone]: chestStone } : {}),
        },
      };
      Object.assign(save.survival.stock, { [wood]: packWood, [stone]: 2 });
      localStorage.setItem(slot, JSON.stringify(save));
    },
    { slot, cell, wood, stone, chestWood, packWood, chestStone },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const reopen = async () => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Survival canvas is missing");
    await page.mouse.click(
      box.x + (176 * box.width) / 384,
      box.y + box.height / 2,
    );
    await expect(page.locator("#storagePanel")).toBeVisible();
  };
  await reopen();
  const read = () => page.evaluate((key) => localStorage.getItem(key), slot);
  return {
    status: page.locator("#storageStatus"),
    quick: page.locator("#stackIntoChest"),
    inChest: page.locator('#storageSlots [data-storage-item="wood"]'),
    read,
    reopen,
  };
}

test("Quick stack reports exactly the items moved and explains a no-op", async ({
  page,
}) => {
  const { status, quick, inChest, read, reopen } = await openChest(page);
  await quick.click();
  await expect(inChest).toContainText("99");
  const saved = await read();
  if (!saved) throw new Error("Missing saved Quick Stack result");
  const { survival } = JSON.parse(saved);
  expect(survival.stock[wood]).toBe(3);
  expect(survival.stock[stone]).toBe(2);
  expect(survival.facilityStates[cell].stock).toEqual({ [wood]: 99 });
  await expect(status).toHaveText("Moved into chest: Wood ×2.");
  await expect(status).toHaveAttribute("role", "status");
  await quick.click();
  await expect(status).toHaveText(
    "Nothing moved. Matching chest stacks are full.",
  );
  expect(await read()).toBe(saved);
  await page.reload();
  await reopen();
  await expect(inChest).toContainText("99");
  expect(JSON.parse((await read()) ?? "null").survival.stock[wood]).toBe(3);
});

test("A refused save keeps the Quick Stack receipt and retry warning", async ({
  page,
}) => {
  const { status, quick, inChest, read } = await openChest(page);
  const before = await read();
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Reflect.set(window, "refuseQuickStackWrite", true);
    Storage.prototype.setItem = function (name, value) {
      if (
        this === localStorage &&
        name === key &&
        Reflect.get(window, "refuseQuickStackWrite")
      )
        throw new DOMException("Test quota", "QuotaExceededError");
      write.call(this, name, value);
    };
  }, slot);

  await quick.click();
  await expect(inChest).toContainText("99");
  await expect(status).toContainText("Moved into chest: Wood ×2.");
  await expect(status).toContainText("only in the current tab");
  expect(await read()).toBe(before);

  await quick.click();
  await expect(status).toContainText("Nothing moved");
  await expect(status).toContainText("only in the current tab");
  expect(await read()).toBe(before);

  await page.evaluate(() =>
    Reflect.set(window, "refuseQuickStackWrite", false),
  );
  await page.locator("#closePack").click();
  await page.locator("#saveFarm").click();
  const confirmed = JSON.parse((await read()) ?? "null").survival;
  expect(confirmed.facilityStates[cell].stock[wood]).toBe(99);
  expect(confirmed.stock[wood]).toBe(3);
});

for (const [chestWood, packWood, message] of [
  [0, 5, "Nothing moved. Chest is empty. Deposit an item to start a stack."],
  [97, 0, "Nothing moved. No pack items match this chest."],
] as const) {
  test(`Quick Stack explains: ${message}`, async ({ page }) => {
    const { status, quick, read } = await openChest(page, chestWood, packWood);
    const before = await read();
    await quick.click();
    await expect(status).toHaveText(message);
    await expect(status).toHaveAttribute("role", "status");
    expect(await read()).toBe(before);
    await page.locator("#closePack").click();
    await page.locator("#saveFarm").click();
    const after = JSON.parse((await read()) ?? "null").survival;
    expect(after.stock[wood] ?? 0).toBe(packWood);
    expect(after.stock[stone]).toBe(2);
    expect(after.facilityStates[cell].stock).toEqual(
      chestWood ? { [wood]: chestWood } : {},
    );
  });
}

test("Quick stack names both moved items and does not include a full or untouched stack", async ({
  page,
}) => {
  const { status, quick, read, reopen } = await openChest(page, 98, 5, 72);
  await quick.click();
  await expect(status).toHaveText(
    /^Moved into chest: (Wood ×1 · Stone ×2|Stone ×2 · Wood ×1)\.$/,
  );
  await expect(status).toHaveAttribute("role", "status");
  const saved = JSON.parse((await read()) ?? "null").survival;
  expect(saved.stock[wood]).toBe(4);
  expect(saved.stock[stone]).toBe(0);
  expect(saved.facilityStates[cell].stock).toEqual({ [wood]: 99, [stone]: 74 });
  await quick.click();
  await expect(status).toHaveText(
    "Nothing moved. Matching chest stacks are full.",
  );
  await page.reload();
  await reopen();
  expect(
    JSON.parse((await read()) ?? "null").survival.facilityStates[cell].stock,
  ).toEqual({ [wood]: 99, [stone]: 74 });
});
