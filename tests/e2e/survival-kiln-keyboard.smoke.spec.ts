import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";
const kiln = "804";
const charcoal = "cailiao-0038";

async function openKiln(page: Page, fullPack: boolean) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, kiln, charcoal, fullPack }) => {
      const bytes = localStorage.getItem(key);
      if (!bytes) throw new Error("Missing Survival fixture save");
      const slot = JSON.parse(bytes);
      const world = slot.survival;
      if (fullPack) {
        for (const item of Object.keys(world.stock)) world.stock[item] = 0;
        world.stock["cailiao-0001"] = 48 * 99;
        world.packSlots = [];
      }
      world.builds[kiln] = "jianzhu-0015";
      world.facilityStates[kiln] = {
        hp: 100,
        job: "ready",
        progress: 8,
        stock: { [charcoal]: 99 },
      };
      localStorage.setItem(key, JSON.stringify(slot));
    },
    { key, kiln, charcoal, fullPack },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Survival canvas did not render");
  await page.mouse.click(
    box.x + (176 * box.width) / 384,
    box.y + box.height / 2,
  );
  await expect(page.locator("#storageTitle")).toHaveText(
    "Automatic Charcoal Kiln",
  );
  const collect = page.locator("#storageCollectOutput");
  await expect(collect).toBeVisible();
  await expect(collect).toHaveText("Collect Kiln Charcoal ×1");
  await collect.focus();
  return collect;
}

const inventory = (page: Page) =>
  page.evaluate(
    ({ key, kiln, charcoal }) => {
      const bytes = localStorage.getItem(key);
      if (!bytes) throw new Error("Missing Survival fixture save");
      const { survival: world } = JSON.parse(bytes);
      return {
        count: world.stock[charcoal] ?? 0,
        job: world.facilityStates[kiln].job,
        stored: world.facilityStates[kiln].stock[charcoal],
      };
    },
    { key, kiln, charcoal },
  );

test("Keyboard collection moves focus to Return to game when the kiln action disappears", async ({
  page,
}) => {
  const collect = await openKiln(page, false);
  await expect(collect).toHaveAccessibleDescription(
    "Your pack has room for this output.",
  );
  await expect(collect).toBeFocused();
  const before = await inventory(page);
  await page.keyboard.press("Enter");
  await expect(collect).toBeHidden();
  const status = page.locator("#storageStatus");
  await expect(status).toHaveText("Collected Kiln Charcoal ×1 into your pack.");
  await expect(status).toHaveAttribute("role", "status");
  await expect(page.locator("#closePack")).toBeFocused();
  await expect(page.locator("#closePack")).toBeInViewport();
  const collected = { count: before.count + 1, job: undefined, stored: 99 };
  expect(await inventory(page)).toEqual(collected);
  await page.keyboard.press("Enter");
  await expect(page.locator("#packDialog")).toBeHidden();
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  expect(await inventory(page)).toEqual(collected);
});

test("A blocked kiln collection names the held output and can retry after freeing a slot", async ({
  page,
}) => {
  const collect = await openKiln(page, true);
  await expect(collect).toHaveAccessibleDescription(
    "Need 1 more pack slot to collect this output.",
  );
  const before = await inventory(page);
  await page.keyboard.press("Enter");
  await expect(collect).toBeFocused();
  const status = page.locator("#storageStatus");
  await expect(status).toHaveAttribute("role", "status");
  await expect(status).toHaveText(
    "Pack is full. Kiln Charcoal ×1 is still in the machine.",
  );
  await expect(collect).toHaveAccessibleDescription(
    "Need 1 more pack slot to collect this output.",
  );
  expect(await inventory(page)).toEqual(before);
  await page
    .locator('#packStackSlots [data-lookup-item="wood"]')
    .first()
    .click({ modifiers: ["Shift"] });
  await expect(
    page.locator('#storageSlots [data-storage-item="wood"]'),
  ).toContainText("Wood ×99");
  await collect.focus();
  await page.keyboard.press("Enter");
  await expect(collect).toBeHidden();
  await expect(page.locator("#closePack")).toBeFocused();
  const collected = { count: before.count + 1, job: undefined, stored: 99 };
  expect(await inventory(page)).toEqual(collected);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  expect(await inventory(page)).toEqual(collected);
});

test("Kiln collection reports the item even when saving fails, then persists it once", async ({
  page,
}) => {
  const collect = await openKiln(page, false);
  const before = await inventory(page);
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key)
        throw new DOMException("Test quota", "QuotaExceededError");
      write.call(this, name, value);
    };
    Object.defineProperty(window, "restoreKilnSave", {
      value: () => {
        Storage.prototype.setItem = write;
      },
    });
  }, key);
  await page.keyboard.press("Enter");
  await expect(collect).toBeHidden();
  const status = page.locator("#storageStatus");
  await expect(status).toContainText(
    "Collected Kiln Charcoal ×1 into your pack.",
  );
  await expect(status).toContainText("only in the current tab");
  await expect(status).toHaveAttribute("role", "status");
  expect(await inventory(page)).toEqual(before);
  await page.keyboard.press("Enter");
  await expect(page.locator("#packDialog")).toBeHidden();
  await page.evaluate(() => Reflect.get(window, "restoreKilnSave")());
  await page.locator("#saveFarm").click();
  const collected = { count: before.count + 1, job: undefined, stored: 99 };
  expect(await inventory(page)).toEqual(collected);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  expect(await inventory(page)).toEqual(collected);
});
