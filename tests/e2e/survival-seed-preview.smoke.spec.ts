import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function worldPicker(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  const seed = page.locator("#seedInput");
  const preview = page.locator("#survivalSeedPreview");
  const world = page.locator("#worldSeed");
  await expect(preview).toHaveText(
    "Enter a number or phrase, or leave blank for a random seed.",
  );
  await expect(seed).toHaveAccessibleDescription(
    /leave blank for a random seed/,
  );
  return { seed, preview, world };
}

test("A Survival seed phrase shows the number before creating that exact world", async ({
  page,
}) => {
  const { seed, preview, world } = await worldPicker(page);
  const worldBefore = await world.textContent();
  const saveSlots = () =>
    page.evaluate(() =>
      Object.keys(localStorage)
        .filter((key) => /emberwood-survival-1/.test(key))
        .sort(),
    );
  const slotsBefore = await saveSlots();
  await seed.fill("  Winter Lantern  ");
  await expect(preview).toHaveText("World seed: 169008060.");
  await expect(seed).toHaveAccessibleDescription(/World seed: 169008060/);
  await seed.fill("");
  await expect(preview).toContainText("random seed");
  await expect(world).toHaveText(worldBefore ?? "");
  expect(await saveSlots()).toEqual(slotsBefore);
  await seed.fill("Winter Lantern");
  await seed.press("Enter");
  await expect(world).toHaveText("Seeds 169008060");
  await page.locator("#saveFarm").click();
  await page.reload();
  await expect(world).toHaveText("Seeds 169008060");
  await page.locator("#openWorld").click();
  await expect(seed).toHaveValue("");
  await expect(preview).toContainText("random seed");
});

test("Survival previews the normalized numeric seed and preserves existing worlds", async ({
  page,
}) => {
  const { seed, preview, world } = await worldPicker(page);
  const create = page.locator("#createWorld");
  await seed.fill("52");
  await expect(preview).toHaveText("World seed: 52.");
  await create.click();
  await expect(world).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.locator("#openWorld").click();
  await seed.fill("4294967348");
  await expect(preview).toHaveText("World seed: 52.");
  await create.click();
  await expect(page.locator("#message")).toHaveText("Loaded Seeds 52.");
  await expect(world).toHaveText("Seeds 52");
});
