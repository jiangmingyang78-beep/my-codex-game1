import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function openRecipe(page: Page, held: number) {
  await restore(page, {
    elapsed: 40,
    weather: "clear",
    hero: { x: 264, y: 408 },
    inventory: { berry: 7, wood: 6, ration: held },
  });
  await page
    .getByRole("button", { name: /Campfire: craft/i })
    .first()
    .click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Bake Berry Cakes");
  return panel;
}

const contents = (page: Page) =>
  page.evaluate(() => {
    const save = JSON.parse(
      localStorage.getItem("emberwood-torch:run:v1") ?? "null",
    );
    return save.state.inventory;
  });

test("Adventure batch craft advertises stack-limited output before spending ingredients", async ({
  page,
}) => {
  const panel = await openRecipe(page, 18);
  const batchHint = panel.getByText("Batch ×2 (Shift-click)", { exact: true });
  const craft = panel.getByRole("button", { name: "Craft", exact: true });
  await expect(batchHint).toBeVisible();
  await craft.click({ modifiers: ["Shift"] });
  await expect(batchHint).toHaveCount(0);
  await expect(craft).toBeDisabled();
  await expect(
    panel.getByText("Inventory full", { exact: true }),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Close" }).click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(await contents(page)).toMatchObject({ berry: 3, wood: 4, ration: 20 });
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(
    page.getByRole("button", { name: /Baked Berry Cake, quantity 20/ }),
  ).toBeVisible();
});

test.describe("Touch batch preview", () => {
  test.use({ hasTouch: true, viewport: { width: 640, height: 850 } });

  test("Adventure shows material-limited output on the batch touch button", async ({
    page,
  }) => {
    const panel = await openRecipe(page, 0);
    const batch = panel.getByRole("button", {
      name: "Craft batch ×3",
      exact: true,
    });
    await expect(batch).toBeVisible();
    expect((await batch.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(
      panel.getByText("Batch ×3 (Shift-click)", { exact: true }),
    ).toBeHidden();
    await batch.tap();
    await expect(
      panel.getByRole("button", { name: "Craft batch", exact: true }),
    ).toBeDisabled();
    await panel.getByRole("button", { name: "Close" }).tap();
    await button(page, "Pause").tap();
    await button(page, "Save progress").tap();
    await expect(
      page.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    expect(await contents(page)).toMatchObject({
      berry: 1,
      wood: 3,
      ration: 3,
    });
  });
});
