import { expect, test } from "./browser-fixture";

test("browser shortcut modifiers never feed or open panels in Survival", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.hunger = 60;
    for (const id of Object.keys(save.survival.stock)) {
      if (id.startsWith("shiwu-")) save.survival.stock[id] = 0;
    }
    save.survival.stock["shiwu-0004"] = 2;
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#game").focus();
  const berries = () =>
    page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem(id)!).survival.stock["shiwu-0004"],
      key,
    );
  await page.evaluate(() => {
    const observed: Array<[string, boolean]> = [];
    Reflect.set(window, "modifiedSurvivalKeys", observed);
    window.addEventListener("keydown", (event) => {
      if (
        (event.ctrlKey || event.altKey || event.metaKey) &&
        /^(f|i|t)$/.test(event.key)
      )
        observed.push([event.key, event.defaultPrevented]);
    });
  });
  await page.keyboard.press("Control+f");
  const pressed = await page.evaluate(() =>
    Reflect.get(window, "modifiedSurvivalKeys"),
  );
  expect(pressed).toEqual([["f", false]]);
  expect(await berries()).toBe(2);
  await page.keyboard.press("Alt+i");
  await expect(page.locator("#packDialog")).toBeHidden();
  await page.keyboard.press("Meta+t");
  await expect(page.locator("#techDialog")).toBeHidden();
  expect(
    await page.evaluate(() => Reflect.get(window, "modifiedSurvivalKeys")),
  ).toEqual([
    ["f", false],
    ["i", false],
    ["t", false],
  ]);

  await page.keyboard.press("f");
  await expect(page.locator("#message")).toHaveText(/Ate Wild Berries/);
  await expect.poll(berries).toBe(1);
  await page.keyboard.press("t");
  await expect(page.locator("#techDialog")).toBeVisible();
  await page.keyboard.press("t");
  await expect(page.locator("#techDialog")).toBeHidden();
  await page.keyboard.press("i");
  await expect(page.locator("#packDialog")).toBeVisible();
});
