import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(page.locator("#openPack")).toBeVisible();
}

async function canvasPoint(page: Page, x: number, y: number) {
  const box = (await page.locator("#game").boundingBox())!;
  return { x: box.x + x * box.width / 384, y: box.y + y * box.height / 224 };
}

test("Survival sources and uses navigate back, and recipe slots show gaps after a batch", async ({ page }) => {
  test.setTimeout(60_000);
  await startSurvival(page);
  await page.keyboard.press("i");
  const seed = page.locator('#packStock .stock-label[data-lookup-item="seed"]');
  await seed.hover();
  await page.keyboard.press("r");
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await expect(lookup).toBeVisible();
  const initial = await lookup.locator("h2").textContent();
  await lookup.locator("li").filter({ hasText: "Crafting · Seeds" })
    .getByRole("button", { name: /^Wheat ×1$/i }).click();
  await expect(lookup.locator("h2")).toHaveText("Wheat");
  await lookup.getByRole("button", { name: "Back" }).click();
  expect(await lookup.locator("h2").textContent()).toBe(initial);
  await page.keyboard.press("u");
  await expect(lookup.getByRole("button", { name: "Uses · U" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#packDialog")).toBeVisible();
  await page.locator('#packStock .stock-label[data-lookup-item="wood"]').hover();
  await page.keyboard.press("u");
  await expect(lookup.locator("h2")).toHaveText("Wood");
  const crafting = lookup.locator("li").filter({ hasText: "Crafting · Kiln Charcoal" });
  await crafting.getByRole("button", { name: "Kiln Charcoal ×1", exact: true }).click();
  await expect(lookup.locator("h2")).toHaveText("Kiln Charcoal");
  await lookup.getByRole("button", { name: "Back", exact: true }).click();
  await expect(lookup.locator("h2")).toHaveText("Wood");
  await expect(lookup.getByRole("button", { name: "Uses · U" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.locator('[data-craft="seed"]').click({ modifiers: ["Shift"] });
  await expect(page.locator("#packStatus")).toContainText("Crafted 4");
  await expect(page.locator('#packStock .stock-label[data-lookup-item="seed"]').locator("..")).toContainText("8");
  await page.locator('[data-recipe="seed"] .recipe-inspect').click();
  const wheat = page.locator('#craftSlots li[data-lookup-item="wheat"]');
  await expect(wheat.locator("b")).toHaveText("1 short");
  await expect(wheat).toHaveAttribute("aria-label", "Wheat, need 1, missing 1");

  const source = page.locator('#packStackSlots [data-pack-cell][data-lookup-item="wood"]');
  const index = Number(await source.getAttribute("data-pack-cell"));
  await source.click();
  const empty = page.locator('#packStackSlots [aria-label^="Empty slot"]');
  const first = (await empty.nth(0).boundingBox())!;
  const second = (await empty.nth(1).boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2);
  await page.mouse.up({ button: "right" });
  await expect(page.locator(`#packStackSlots [data-pack-cell="${index}"]`)).toHaveAttribute("aria-label", /^Empty slot/);
  await expect(page.locator('#packStackSlots [data-pack-cell][data-lookup-item="wood"]')).toHaveCount(2);
  await page.reload();
  await page.keyboard.press("i");
  await expect(page.locator('#packStackSlots [data-pack-cell][data-lookup-item="wood"]')).toHaveCount(2);
});

test("Survival inspects live crops and facilities, cycles coverage, and stacks into a chest", async ({ page }) => {
  await startSurvival(page);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) => key.includes("emberwood-survival-1"))!;
    const state = JSON.parse(localStorage.getItem(key)!);
    const s = state.survival;
    Object.assign(state.hero, { x: 88, y: 264 });
    Object.assign(s.builds, { "804": "jianzhu-0015", "855": "jianzhu-0012", "756": "jianzhu-0013", "805": "jianzhu-0005" });
    s.facilityStates = {
      "804": { hp: 90, progress: 2, stock: { "cailiao-0001": 8 } },
      "855": { hp: 40, progress: 0, stock: { "cailiao-0001": 2 } },
    };
    s.plots["755"] = { crop: "zuowu-0001", growth: 3, water: 10 };
    localStorage.setItem(key, JSON.stringify(state));
    return key;
  });
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  async function inspect(x: number, y: number) {
    const at = await canvasPoint(page, x, y);
    await page.mouse.move(at.x, at.y);
    await page.keyboard.press("F1");
  }
  const details = page.getByRole("complementary", { name: "World details" });
  await inspect(192, 96);
  await expect(details).toContainText("Growth remaining");
  await expect(details).toContainText("Watered");
  await inspect(176, 112);
  await expect(details).toContainText("90 / 100");
  await expect(details).toContainText("Production");
  await expect(details).toContainText("Processing");
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();

  const coverage = page.locator("#coverageStatus");
  for (const mode of ["light", "influence", "automation", "off"]) {
    await page.keyboard.press("g");
    await expect(coverage).toHaveAttribute("data-mode", mode);
  }
  const chest = await canvasPoint(page, 192, 128);
  await page.keyboard.press("1");
  await page.mouse.click(chest.x, chest.y);
  await expect(page.locator("#storageTitle")).toHaveText("Storage Chest");
  await page.getByRole("button", { name: "Stack matching items" }).click();
  await expect(page.locator('#storageSlots [data-storage-item="wood"]')).toHaveText(/Wood ×5/);
  await expect(page.locator('#storageSlots [data-storage-item="stone"]')).toHaveCount(0);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);
  expect(stored.facilityStates["855"].stock).toEqual({ "cailiao-0001": 5 });
  expect(stored.stock["cailiao-0001"]).toBe(0);
  expect(stored.stock["cailiao-0002"]).toBe(1);
});

test("Survival places a storage chest through the blueprint menu and inspects it", async ({ page }) => {
  await startSurvival(page);
  await page.locator("#saveFarm").click();
  const hero = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) => id.includes("emberwood-survival-1"))!;
    return JSON.parse(localStorage.getItem(key)!).hero;
  });
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="chest"]').click();
  const at = await canvasPoint(page, 192 + 6.5 * 16 - hero.x, 112 + 17.5 * 16 - hero.y);
  await page.mouse.click(at.x, at.y, { button: "right" });
  await expect(page.locator("#message")).toHaveText("Built Storage Chest.");
  await page.keyboard.press("F1");
  await expect(page.getByRole("complementary", { name: "World details" })).toContainText("40 / 40");
});

test("Adventure opens indexed item uses and toggles its light layer", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  const hotbar = page.locator("[data-hud-hotbar]");
  await expect(hotbar).toBeVisible();
  const item = hotbar.locator('[data-lookup-item="berry"]');
  await item.hover();
  await page.keyboard.press("u");
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await expect(lookup).toBeVisible();
  await expect(lookup.getByRole("button", { name: "Uses · U" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  const coverage = page.locator(".coverage-status");
  await page.keyboard.press("h");
  await expect(coverage).toHaveText("Light coverage · H");
  await page.keyboard.press("h");
  await expect(coverage).toHaveText("Coverage off · H");
  await page.keyboard.press("g");
  await expect(page.getByText("Dimmed (G)", { exact: true })).toBeVisible();
});
