import { expect, test } from "./browser-fixture";

test("Swapping occupied quick slots names both destinations and preserves stock", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const save = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (entry) =>
          entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
      );
      if (!key) throw new Error("Missing temporary Survival save");
      const { stock, quickbar } = JSON.parse(
        localStorage.getItem(key) ?? "null",
      ).survival;
      return { stock, quickbar };
    });
  const before = await save();
  const wood = "cailiao-0001";
  const stone = "cailiao-0002";
  const barSlot = (index: number) =>
    page.locator(`#quickSlots [data-quick-slot="${index}"]`);
  const empty = /^8 .*Empty slot$/;
  await expect(barSlot(7)).toHaveAccessibleName(empty);
  await expect(barSlot(7)).toHaveAttribute("title", empty);
  await page.locator("#openPack").click();
  await expect(
    page.locator('#packQuickSlots [data-quick-slot="7"]'),
  ).toHaveAccessibleName(empty);
  const item = page.locator("#packQuickItem");
  await page.locator('#packQuickSlots [data-quick-slot="4"]').click();
  expect(before.quickbar.slice(3, 5)).toEqual([wood, stone]);
  await expect(item).toHaveValue(stone);
  await item.focus();
  await item.selectOption(wood);
  await expect(page.locator("#packStatus")).toHaveText(
    "Swapped: Slot 5 · Wood; Slot 4 · Stone.",
    { timeout: 4000 },
  );
  await expect(item).toBeFocused();
  const after = await save();
  expect(after.quickbar.slice(3, 5)).toEqual([stone, wood]);
  expect(after.stock).toEqual(before.stock);
  await page.locator("#closePack").click();
  await expect(barSlot(3)).toHaveAccessibleName(/^4 .*Stone/);
  await expect(barSlot(4)).toHaveAccessibleName(/^5 .*Wood/);
  await page.reload();
  await expect(barSlot(3)).toHaveAccessibleName(/^4 .*Stone/);
  await expect(barSlot(4)).toHaveAccessibleName(/^5 .*Wood/);
  expect(await save()).toEqual(after);

  await page.locator("#openPack").click();
  await page.locator('#packQuickSlots [data-quick-slot="7"]').click();
  await item.selectOption("");
  await item.focus();
  await item.selectOption(wood);
  await expect(page.locator("#packStatus")).toHaveText(
    "Moved Wood to slot 8. Slot 5 is empty.",
  );
  await expect(item).toBeFocused();
  const moved = await save();
  expect(moved.quickbar[4]).toBeNull();
  expect(moved.quickbar[7]).toBe(wood);
  expect(moved.stock).toEqual(before.stock);
  await page.reload();
  await expect(barSlot(4)).toHaveAccessibleName(/^5 .*Empty slot$/);
  await expect(barSlot(7)).toHaveAccessibleName(/^8 .*Wood/);
  expect(await save()).toEqual(moved);
});
