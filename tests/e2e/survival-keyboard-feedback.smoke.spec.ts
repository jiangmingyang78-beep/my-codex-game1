import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

async function selectWood(page: Page) {
  await startSurvival(page);
  await page
    .locator("#quickSlots")
    .getByRole("button", { name: /Wood/i })
    .click();
}

test("Blueprint options are keyboard navigable without consuming gameplay keys", async ({
  page,
}) => {
  await selectWood(page);
  const button = page.locator("#blueprintBtn");
  const list = page.locator("#blueprintList");
  await button.focus();
  await page.keyboard.press("Space");
  await expect(list).toBeVisible();
  await expect(list.locator('[aria-selected="true"]')).toBeFocused();
  await page.keyboard.press("End");
  const last = list.getByRole("option").last();
  await expect(last).toBeFocused();
  const plan = (await last.getAttribute("data-plan")) ?? "";
  await page.keyboard.press("Enter");
  await expect(list).toBeHidden();
  await expect(page.locator("#blueprint")).toHaveValue(plan);
  await expect(button).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();
  await expect(page.locator("#blueprint")).toHaveValue(plan);
});

test("Escape dismisses a pointer-opened blueprint menu before pausing", async ({
  page,
}) => {
  await selectWood(page);
  const priorFocus = page.locator("#saveFarm");
  const button = page.locator("#blueprintBtn");
  const list = page.locator("#blueprintList");
  const blueprint = page.locator("#blueprint");
  const pause = page.locator("#pause");
  const original = await blueprint.inputValue();
  await priorFocus.focus();
  await button.click();
  await expect(list).toBeVisible();
  await expect(priorFocus).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(pause).toHaveText("Pause");
  await expect(list).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(priorFocus).toBeFocused();
  await expect(blueprint).toHaveValue(original);

  await page.keyboard.press("Escape");
  await expect(pause).toHaveText("Resume");
});

test("Selecting a blueprint keeps the existing option nodes", async ({
  page,
}) => {
  await selectWood(page);
  await page.locator("#blueprintBtn").click();
  const list = page.locator("#blueprintList");
  const before = await list.evaluateHandle((node) => Array.from(node.children));
  await list.locator('[data-plan="bed"]').click();
  await expect(page.locator("#blueprint")).toHaveValue("bed");
  await expect(list.locator('[data-plan="bed"]')).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const counts = await list.evaluate(
    (node, previous) => ({
      detached: previous.filter((child) => child.parentElement !== node).length,
      total: previous.length,
    }),
    before,
  );
  await before.dispose();
  expect(counts.total).toBeGreaterThan(1);
  expect(counts.detached).toBe(0);
});

test("Finishing a craft does not steal focus after the player moves elsewhere in the pack", async ({
  page,
}) => {
  await startSurvival(page);
  await page.locator("#openPack").click();
  const seed = page.locator('#recipeList [data-craft="seed"]');
  await seed.press("Enter");
  await expect(page.locator("#packStatus")).toHaveText(/^Crafting /);
  await page.locator("#packQuickItem").focus();
  await expect(page.locator("#packStatus")).toHaveText(/^Crafted 2 /);
  await expect(seed).toBeEnabled();
  await expect(page.locator("#packQuickItem")).toBeFocused();
});

test("Using the last active provision leaves the next usable provision focused", async ({
  page,
}) => {
  await startSurvival(page);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing test save");
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    file.hero.hp = 5;
    file.survival.hunger = 95;
    file.survival.stock["shiwu-0004"] = 1;
    file.survival.stock["zhiliao-0001"] = 1;
    localStorage.setItem(key, JSON.stringify(file));
  });
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openPack").click();
  const berry = page.locator('#packStock [data-use="berry"]');
  const bandage = page.locator('#packStock [data-use="bandage"]');
  await expect(berry).toHaveAttribute("aria-disabled", "false");
  await expect(bandage).toHaveAttribute("aria-disabled", "false");
  await berry.press("Enter");
  await expect(page.locator("#packStatus")).toHaveText(/^Ate Wild Berries/);
  await expect(page.locator('#packStock [data-use="bread"]')).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(bandage).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#packStatus")).toHaveText(/^Used Bandage/);
});
