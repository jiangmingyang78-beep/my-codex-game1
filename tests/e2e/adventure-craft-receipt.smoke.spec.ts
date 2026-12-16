import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function installReceiptProbe(page: Page) {
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "craftReceiptLines", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (args[0].startsWith("Crafted")) lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
}

async function expectReceipt(page: Page, count: number) {
  await expect
    .poll(
      () => page.evaluate(() => [...Reflect.get(window, "craftReceiptLines")]),
      { timeout: 12_000 },
    )
    .toContain(`Crafted Baked Berry Cake ×${count}`);
}

for (const count of [1, 2]) {
  test(`Adventure's craft receipt names the ${count}-cake output`, async ({
    page,
  }) => {
    await installReceiptProbe(page);
    await restore(page, {
      elapsed: 40,
      weather: "clear",
      hero: { x: 264, y: 408 },
      inventory: { berry: 7, wood: 6, ration: 18 },
    });
    await page
      .getByRole("button", { name: /Campfire: craft/i })
      .first()
      .click();
    const panel = page.getByRole("dialog", { name: "Campfire crafting" });
    await panel.getByRole("searchbox").fill("Bake Berry Cakes");
    await panel.getByRole("button", { name: "Craft", exact: true }).click({
      modifiers: count === 1 ? [] : ["Shift"],
    });
    await panel
      .getByRole("button", { name: "Close" })
      .click({ timeout: 6_000 });
    await expect(
      page.getByRole("button", {
        name: new RegExp(`Baked Berry Cake, quantity ${18 + count}`),
      }),
    ).toBeVisible();
    await expectReceipt(page, count);

    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    await expect(
      page.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    const inventory = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("emberwood-torch:run:v1") ?? "null")
          .state.inventory,
    );
    expect(inventory).toMatchObject({
      berry: 7 - 2 * count,
      wood: 6 - count,
      ration: 18 + count,
    });
    await button(page, "Return to title").click();
    await launchAdventure(page);
    await button(page, "Continue Game").click();
    await expect(
      page.getByRole("button", {
        name: new RegExp(`Baked Berry Cake, quantity ${18 + count}`),
      }),
    ).toBeVisible();
  });
}

test("different output sizes do not keep the previous recipe toast", async ({
  page,
}) => {
  await installReceiptProbe(page);
  await restore(page, {
    elapsed: 40,
    weather: "clear",
    hero: { x: 264, y: 408 },
    inventory: { berry: 7, wood: 6, ration: 17 },
  });
  await page
    .getByRole("button", { name: /Campfire: craft/i })
    .first()
    .click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Bake Berry Cakes");
  const craft = panel.getByRole("button", { name: "Craft", exact: true });
  await craft.click();
  await expectReceipt(page, 1);
  await craft.click({ modifiers: ["Shift"] });
  await expectReceipt(page, 2);
  await expect(craft).toBeDisabled();
});
