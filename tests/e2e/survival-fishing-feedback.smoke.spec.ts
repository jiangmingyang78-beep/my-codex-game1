import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

// The version 8 save records canonical catalog IDs, not runtime aliases.
const lootItems = ["shiwu-0014", "cailiao-0039", "cailiao-0040", "cailiao-0041"];

async function atIceFishingHole(page: Page) {
  const start = () => page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start().click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    return key;
  });
  await page.goto("/");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.iceFishingLayout = { spots: [{ x: 4, y: 16, dx: -1, dy: 0 }] };
    localStorage.setItem(key, JSON.stringify(save));
  }, key);

  const action = page.locator("#iceFishingAction");
  const message = page.locator("#message");
  const enter = async () => {
    await start().click();
    await expect(action).toHaveAttribute("data-phase", "idle");
    await expect(action).toBeVisible();
  };
  const stock = () =>
    page.evaluate(({ key, lootItems }) => {
      const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
      return lootItems.map((item) => survival.stock[item] ?? 0);
    }, { key, lootItems });
  await enter();
  return { action, message, enter, stock };
}

test("Early reeling explains what to wait for without restarting the cast", async ({ page }) => {
  const { action, message, stock } = await atIceFishingHole(page);
  const before = await stock();
  await action.click();
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await action.click();
  await expect(message).toHaveText("Wait for the float to dip before reeling in.");
  await expect(action).toHaveAttribute("data-phase", "waiting");
  expect(await stock()).toEqual(before);
});

test("A missed bite keeps the same line cast and the next catch saves once", async ({ page }) => {
  const { action, message, enter, stock } = await atIceFishingHole(page);
  const before = await stock();
  await action.click();
  await expect(action).toHaveAttribute("data-phase", "bite", { timeout: 7000 });
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await expect(message).toHaveText("The fish got away. Your line is still cast.");
  expect(await stock()).toEqual(before);
  await expect(action).toHaveAttribute("data-phase", "bite", { timeout: 7000 });
  await action.click();
  await expect(message).toHaveText(/^Caught .+\.$/);
  const delta = async () => (await stock()).map((count, i) => count - before[i]);
  await expect.poll(async () => (await delta()).sort()).toEqual([0, 0, 0, 1]);
  const after = await stock();
  await page.goto("/");
  await enter();
  expect(await stock()).toEqual(after);
});

test("Leaving the fishing hole cancels the line and reports why", async ({ page }) => {
  const { action, message } = await atIceFishingHole(page);
  await expect(action).toHaveText("E · Cast line");
  await page.keyboard.press("e");
  await expect(action).toHaveAttribute("data-phase", "waiting");
  await page.keyboard.down("s");
  try {
    await expect(action).toBeHidden();
  } finally {
    await page.keyboard.up("s");
  }
  await expect(message).toHaveText("Fishing canceled: you moved out of reach.");
  await expect(action).toHaveAttribute("aria-keyshortcuts", "E");
});

test.describe("Touch fishing", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Fishing offers a clear tap action and a 44px touch target", async ({ page }) => {
    const { action, message } = await atIceFishingHole(page);
    await expect(action).toHaveText("Cast line");
    const box = await action.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
    await action.tap();
    await expect(action).toHaveAttribute("data-phase", "waiting");
    await expect(action).toHaveAttribute("data-phase", "bite", { timeout: 7000 });
    await expect(action).toHaveText("Reel in!");
    await action.tap();
    await expect(message).toHaveText(/^Caught .+\.$/);
  });
});
