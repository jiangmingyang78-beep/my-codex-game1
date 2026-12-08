import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Survival shows why an otherwise available recipe is paused by a craft", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toHaveText("Survival progress saved.");
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.stock["cailiao-0007"] = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await page.locator("#openPack").click();

  const seed = page.locator('#recipeList [data-craft="seed"]');
  const bandage = page.locator('#recipeList [data-craft="bandage"]');
  const locked = page.locator('#recipeList [data-craft="charBlock"]');
  const status = page.locator("#packStatus");
  await expect(seed).toBeEnabled();
  await expect(bandage).toHaveText("Craft");
  await expect(bandage).toBeEnabled();
  await expect(locked).toHaveText(/Build .*Kiln/);
  await expect(locked).toBeDisabled();
  const kilnHint = await locked.textContent();

  const readStock = () =>
    page.evaluate((key) => {
      const { stock } = JSON.parse(localStorage.getItem(key)!).survival;
      return {
        wheat: stock["cailiao-0006"],
        seeds: stock["cailiao-0004"],
        wool: stock["cailiao-0007"],
        bandage: stock["zhiliao-0001"] ?? 0,
      };
    }, slot);
  const initial = await readStock();
  const inProgress = await seed.evaluate((control) => {
    if (!(control instanceof HTMLButtonElement))
      throw new Error("No craft button");
    control.click();
    const read = (id: string) => {
      const button = document.querySelector<HTMLButtonElement>(
        `#recipeList [data-craft="${id}"]`,
      );
      return { text: button?.textContent, disabled: button?.disabled };
    };
    document
      .querySelector<HTMLButtonElement>('#recipeList [data-craft="bandage"]')
      ?.click();
    return {
      active: read("seed"),
      other: read("bandage"),
      locked: read("charBlock"),
    };
  });
  expect(inProgress).toEqual({
    active: { text: "Crafting…", disabled: true },
    other: { text: "Wait for current craft", disabled: true },
    locked: { text: kilnHint, disabled: true },
  });

  await expect(status).toHaveText("Crafted 2 Seeds.");
  await expect(bandage).toHaveText("Craft");
  await expect(bandage).toBeEnabled();
  const afterSeed = {
    ...initial,
    wheat: initial.wheat - 1,
    seeds: initial.seeds + 2,
  };
  await expect.poll(readStock).toEqual(afterSeed);

  await bandage.click();
  await expect(status).toHaveText("Crafted 1 Bandage.");
  const afterBandage = { ...afterSeed, wool: 0, bandage: initial.bandage + 1 };
  await expect.poll(readStock).toEqual(afterBandage);
  await page.reload();
  await expect(page.locator("#worldSeed")).toContainText("52");
  expect(await readStock()).toEqual(afterBandage);
});
