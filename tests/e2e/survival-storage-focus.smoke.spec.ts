import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const wood = "cailiao-0001";
const stone = "cailiao-0002";
const wool = "cailiao-0007";
const packCapacity = 48 * 99;

async function openChest(page: Page, nearCapacity = false) {
  const enter = async () => {
    await page.goto("/");
    await page.locator('[data-ocid="title.survival_button"]').click();
  };
  await enter();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");

  const key = await page.evaluate(
    ({ wood, stone, wool, nearCapacity, packCapacity }) => {
      const key = Object.keys(localStorage).find((name) =>
        /^emberwood-survival-1:g\d+-52$/.test(name),
      );
      if (!key) throw new Error("Missing disposable seed 52 save");
      const save = JSON.parse(localStorage.getItem(key) ?? "null");
      const { survival } = save;
      survival.builds["804"] = "jianzhu-0012";
      survival.facilityStates["804"] = {
        hp: 40,
        direction: "input",
        stock: nearCapacity
          ? { [wood]: 4 }
          : { [wood]: 4, [stone]: 2, [wool]: 1 },
      };
      if (nearCapacity) {
        for (const id of Object.keys(survival.stock)) survival.stock[id] = 0;
        survival.stock[wood] = packCapacity - 1;
      }
      localStorage.setItem(key, JSON.stringify(save));
      return key;
    },
    { wood, stone, wool, nearCapacity, packCapacity },
  );

  async function reopen() {
    await enter();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    await page.mouse.click(
      box.x + (176 * box.width) / 384,
      box.y + (112 * box.height) / 224,
    );
    await expect(page.locator("#storagePanel")).toBeVisible();
  }
  async function read() {
    return page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
      return {
        pack: survival.stock as Record<string, number>,
        chest: survival.facilityStates["804"].stock as Record<string, number>,
      };
    }, key);
  }
  await reopen();
  return { read, reopen };
}

test("Withdrawing whole stacks keeps keyboard focus in the chest until it is empty", async ({
  page,
}) => {
  const { read, reopen } = await openChest(page);
  const rows = page.locator("#storageSlots [data-storage-item]");
  const timber = rows.filter({ hasText: "Wood" });
  const rock = rows.filter({ hasText: "Stone" });
  const fiber = rows.filter({ hasText: "Wool" });
  const before = await read();
  await expect(rows).toHaveCount(3);

  await rock.focus();
  await page.keyboard.press("Enter");
  await expect(rock).toHaveCount(0);
  await expect(fiber).toBeFocused();
  await page.keyboard.press("Space");
  await expect(fiber).toHaveCount(0);
  await expect(timber).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(0);
  await expect(page.locator("#closePack")).toBeFocused();

  const after = await read();
  expect(after.chest).toEqual({});
  for (const id of [wood, stone, wool])
    expect(after.pack[id]).toBe((before.pack[id] ?? 0) + before.chest[id]);
  await reopen();
  await expect(rows).toHaveCount(0);
  expect(await read()).toEqual(after);
});

test("Partial and rejected withdrawals leave focus on the same storage item", async ({
  page,
}) => {
  const { read } = await openChest(page, true);
  const timber = page.locator('#storageSlots [data-storage-item="wood"]');
  await timber.focus();
  await page.keyboard.press("Enter");
  await expect(timber).toHaveText(/Wood ×3/);
  await expect(timber).toBeFocused();
  const after = await read();
  expect(after.pack[wood]).toBe(packCapacity);
  expect(after.chest[wood]).toBe(3);

  await page.keyboard.press("Space");
  await expect(page.locator("#storageStatus")).toContainText("Pack is full");
  await expect(timber).toBeFocused();
  expect(await read()).toEqual(after);
});
