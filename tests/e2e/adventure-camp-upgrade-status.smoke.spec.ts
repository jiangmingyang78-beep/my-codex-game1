import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const runKey = "emberwood-torch:run:v1";

async function openUpgrades(page: Page) {
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Upgrade Campfire");
  return panel;
}

test("Campfire upgrade cards never imply reversing a completed upgrade", async ({
  page,
}) => {
  await restore(page, {
    camp: 1,
    hero: { x: 264, y: 408 },
    inventory: { wood: 12, stone: 8, ingot: 1 },
  });
  const panel = await openUpgrades(page);
  const card = (level: number) =>
    panel.getByRole("listitem").filter({
      has: page.getByRole("heading", {
        name: new RegExp(`^Upgrade Campfire to Level ${level}`),
      }),
    });
  const craft = (level: number) =>
    card(level).getByRole("button", { name: "Craft", exact: true });
  const benefit = "The fire lights a larger area and supports higher-tier recipes.";
  await expect(card(2).getByText(benefit, { exact: true })).toBeVisible();
  const livePending = [];
  livePending.push(await card(2).getByText(/→/).innerText());
  await expect(craft(2)).toBeEnabled();
  await craft(2).click();
  await expect(panel.getByText(/^Campfire level 2 \/ 3/)).toBeVisible();
  await expect(craft(2)).toBeDisabled();
  await expect(card(3).getByText(benefit, { exact: true })).toBeVisible();
  livePending.push(await card(3).getByText(/→/).innerText());
  await expect(craft(3)).toBeEnabled();
  await craft(3).click();
  await expect(panel.getByText(/^Campfire level 3 \/ 3/)).toBeVisible();

  const completed = async () => {
    for (const level of [2, 3]) {
      await expect(craft(level)).toBeDisabled();
      await expect(
        card(level).getByText("Upgrade complete", { exact: true }),
      ).toBeVisible();
      await expect(card(level).getByText(/→/)).toHaveCount(0);
    }
  };
  await completed();
  expect(livePending).toEqual([
    "Campfire Lv. 1 → Lv. 2",
    "Campfire Lv. 2 → Lv. 3",
  ]);
  await panel.getByRole("button", { name: "Close" }).click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const state = JSON.parse(localStorage.getItem(key) ?? "{}").state;
        return [
          state?.campLevel,
          state?.inventory.wood ?? 0,
          state?.inventory.stone ?? 0,
          state?.inventory.ingot ?? 0,
        ];
      }, runKey),
    )
    .toEqual([3, 0, 0, 0]);
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await openUpgrades(page);
  await completed();
});
