import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

async function seedCamp(page: Page, scenario: "omens" | "progression") {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(({ slot, scenario }) => {
    const saved = JSON.parse(localStorage.getItem(slot)!);
    const world = saved.survival;
    if (scenario === "omens") {
      const observation = [{ day: 1, x: 5, y: 16 }];
      world.omens.records = {
        "LeyLine.1": observation,
        "LeyLine.in.1": observation,
        "CloudQi.jp.2": observation,
      };
    } else {
      world.bundleProgress.unlocked = ["wildcraft"];
      world.supplyLedger.deliveries.ridge = 5;
      Object.assign(world.stock, {
        "cailiao-0002": 30,
        "cailiao-0006": 6,
        "cailiao-0009": 2,
        "cailiao-0010": 4,
        "cailiao-0044": 1,
        "cailiao-0045": 2,
        "cailiao-0046": 2,
        "cailiao-0047": 2,
        "cailiao-0049": 1,
        "cailiao-0050": 2,
        "cailiao-0051": 2,
        "cailiao-0052": 2,
      });
    }
    localStorage.setItem(slot, JSON.stringify(saved));
  }, { slot, scenario });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
}

test("the observation book filters all three saved traditions with their sources", async ({ page }) => {
  await seedCamp(page, "omens");
  await page.getByRole("button", { name: "Field book" }).click();
  await page.getByRole("button", { name: "Observation book" }).click();
  const book = page.getByRole("dialog");
  await expect(book.getByRole("heading", { name: "Book of witnessed signs · 3 / 48" })).toBeVisible();
  const filters = book.getByRole("group", { name: "Omen tradition" });
  await filters.getByRole("button", { name: "India (印)" }).click();
  await expect(filters.getByRole("button", { name: "India (印)" })).toHaveAttribute("aria-pressed", "true");
  await expect(book.getByRole("heading", { name: "India (印) · 1 / 8" })).toBeVisible();
  await expect(book.getByText(/Waters from Stone/)).toBeVisible();
  await expect(book.getByText(/Snow on Makami Plain/)).toHaveCount(0);
  await expect(book.getByRole("link", { name: /Rigveda 7.49.2/ })).toHaveAttribute("href", /rv07049/);
  await filters.getByRole("button", { name: "Japan (日)" }).click();
  await expect(book.getByText(/Snow on Makami Plain/)).toBeVisible();
  await filters.getByRole("button", { name: "China (中)" }).click();
  await expect(book.getByRole("heading", { name: "China (中) · 1 / 32" })).toBeVisible();
  await expect(book.getByText(/Still Waters/)).toBeVisible();
  await expect(book.getByRole("heading", { name: /Climate notebook/ })).toBeVisible();
});

test("the camp trades a rank-three order, unlocks blueprints per bundle, and saves all three rewards", async ({ page }) => {
  await seedCamp(page, "progression");
  await page.locator("#openTech").click();
  const order = page.locator("#supplyOrders article").filter({ hasText: "Ridge Caravan · Rank 3" });
  await expect(order).toContainText("Snow pass provisions");
  await order.getByRole("button", { name: "Deliver" }).click();
  await expect(page.locator("#techStatus")).toContainText("Ridge Caravan received Snow pass provisions");
  await page.locator("#bundleBoardSummary").click();
  const card = (name: string) => page.locator(".bundle-card").filter({
    has: page.getByRole("heading", { name, exact: true }),
  });
  const india = card("Sacred Fire and Dew");
  await expect(india).toContainText("Baoli Stepwell blueprint");
  await india.getByRole("button", { name: "Donate available" }).click();
  await expect(india).toContainText("Complete");
  await expect(page.locator("#bundleStatus")).toContainText("Bundle complete");
  await page.locator("#closeTech").click();

  await page.keyboard.press("5");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="baoli_stepwell"]').click();
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(box.x + (208 * box.width) / 384, box.y + (128 * box.height) / 224, { button: "right" });
  await expect(page.locator("#message")).toHaveText("Built Baoli Stepwell.");

  await page.locator("#openTech").click();
  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem;
    Reflect.set(window, "bundleWriteBlocked", true);
    Storage.prototype.setItem = function (item, value) {
      if (this === localStorage && item === key && Reflect.get(window, "bundleWriteBlocked")) {
        throw new DOMException("Disposable test quota reached", "QuotaExceededError");
      }
      setItem.call(this, item, value);
    };
  }, slot);
  const emberland = card("Emberland Relics");
  const donate = emberland.getByRole("button", { name: "Donate available" });
  await donate.click();
  await expect(page.locator("#bundleStatus")).toContainText("save again before leaving");
  await expect(emberland).toContainText("Complete");
  await expect(donate).toBeDisabled();
  const beforeRetry = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival.bundleProgress.completed, slot);
  expect(beforeRetry).not.toContain("emberland-relics");
  await page.evaluate(() => Reflect.set(window, "bundleWriteBlocked", false));
  await card("Snow Country Wards").getByRole("button", { name: "Donate available" }).click();
  await expect(page.locator("#bundleStatus")).toContainText("Permanent unlock");
  await page.locator("#closeTech").click();
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!).survival, slot);
  expect(saved.bundleProgress.unlocked).toContain("tri_myth_sanctuary");
  expect(saved.bundleProgress.completed).toEqual(expect.arrayContaining(["sacred-fire-and-dew", "snow-country-wards", "emberland-relics"]));
  expect(saved.bundleProgress.completed.filter((id: string) => id === "emberland-relics")).toHaveLength(1);
  expect(saved.stock["cailiao-0052"]).toBe(0);
  expect(saved.stock["cailiao-0053"]).toBe(3);
  expect(saved.stock["cailiao-0054"]).toBe(2);
  expect(saved.stock["cailiao-0058"]).toBe(1);
  expect(saved.stock["cailiao-0060"]).toBe(1);
  expect(saved.supplyLedger.deliveries.ridge).toBe(6);
  expect(saved.builds["856"]).toBe("jianzhu-0021");
  await page.locator("#openPack").click();
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await page.locator('#packStock .stock-label[data-lookup-item="frostOre"]').hover();
  await page.keyboard.press("r");
  await expect(lookup).toContainText("Ridge Caravan · Snow pass provisions");
  await page.keyboard.press("Escape");
  await page.locator('#packStock .stock-label[data-lookup-item="parijata_seedling"]').hover();
  await page.keyboard.press("r");
  await expect(lookup).toContainText("Three Traditions Sanctuary / Sacred Fire and Dew");
});

test("a windbreak hearth lets the camp make Washi Paper without a fox procession", async ({ page }) => {
  await seedCamp(page, "progression");
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.survival.stock["cailiao-0051"] = 0;
    saved.survival.stock["cailiao-0001"] = 12;
    localStorage.setItem(key, JSON.stringify(saved));
  }, slot);
  await page.goto("/survival.html");
  await page.locator("#openPack").click();
  const craft = page.locator('[data-craft="washi_paper"]');
  await expect(craft).toHaveText(/Build Stone Windbreak Hearth/);
  await page.locator("#closePack").click();
  await page.locator("#openTech").click();
  await page.locator('[data-donate="windHearth"]').click();
  await expect(page.locator('[data-project="windHearth"]')).toHaveAttribute("data-learned", "true");
  await page.locator("#closeTech").click();
  await page.locator("#openPack").click();
  await craft.click();
  await expect(page.locator("#packStatus")).toContainText("Washi Paper");
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival.stock["cailiao-0051"], slot)).toBe(1);
});
