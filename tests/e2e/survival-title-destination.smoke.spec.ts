import { launchSurvival } from "./launch";
import { expect, test } from "./browser-fixture";

test("Survival describes the title destination and keeps the camp open if saving fails", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const menu = page.locator("#modeMenu");
  const details = page.locator("#overlayText");
  const back = page.locator("#survivalStart");
  const title = page.locator("#primary");
  await menu.click();
  await expect(details).toHaveText(
    "Return to the title to start Adventure, or keep playing Survival.",
  );
  await expect(title).toHaveAccessibleName("Return to title");
  await expect(back).toBeFocused();
  await back.click();
  await expect(page.locator("#overlay")).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    const slot = Object.keys(localStorage).find(
      (key) => key.startsWith("emberwood-survival-1:") && key.endsWith("-52"),
    );
    if (!slot) throw new Error("Missing test world");
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === slot)
        throw new DOMException("Test storage refusal", "QuotaExceededError");
      return set.call(this, key, value);
    };
    Reflect.set(window, "testRestoreSurvivalStorage", () => {
      Storage.prototype.setItem = set;
    });
  });
  await title.click();
  await expect(details).toHaveText(
    "Couldn't save this camp. Keep playing Survival or try again.",
  );
  await expect(page).toHaveURL(/survival\.html$/);
  await page.evaluate(() =>
    Reflect.get(window, "testRestoreSurvivalStorage")(),
  );
  await title.click();
  await expect(
    page.locator('[data-ocid="title.manage_saves"]'),
  ).toBeVisible();
  await launchSurvival(page);
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
});
