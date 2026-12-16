import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Display and sound stays active after refusal and offers a verified retry", async ({
  page,
}) => {
  const key = "emberwood-torch:feedback:v1";
  await restore(page, {});
  const settings = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Display and sound" }) });
  const summary = settings.locator("summary");
  const large = settings.getByRole("checkbox", { name: "Larger HUD text" });
  const retry = settings.getByRole("button", {
    name: "Retry saving display and sound settings",
    exact: true,
  });
  const stat = page.locator("[data-hud-stat-label]").first();
  const font = () => stat.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const smaller = await font();
  const saved = () => page.evaluate((id) => localStorage.getItem(id), key);
  const before = await saved();
  await page.evaluate((id) => {
    const write = Storage.prototype.setItem;
    Reflect.set(window, "testAllowPreferenceWrite", () => {
      Storage.prototype.setItem = write;
    });
    Storage.prototype.setItem = function (key, value) {
      if (key === id) throw new DOMException("Test quota", "QuotaExceededError");
      write.call(this, key, value);
    };
  }, key);
  const open = async () => {
    await button(page, "Pause").click();
    await summary.click();
  };
  await open();
  await large.press("Space");
  await expect(large).toBeChecked();
  await expect(settings.getByRole("status")).toHaveText(
    "Changes apply in this tab but could not be saved on this device.",
  );
  expect(await saved()).toBe(before);
  await retry.press("Enter");
  await expect(retry).toBeFocused();
  expect(await saved()).toBe(before);
  await button(page, "Resume").click();
  expect(await font()).toBeGreaterThan(smaller);
  await open();
  await expect(large).toBeChecked();
  await expect(retry).toBeVisible();
  await page.evaluate(() => Reflect.get(window, "testAllowPreferenceWrite")());
  await retry.press("Enter");
  await expect(settings.getByRole("status")).toHaveText(
    "Display and sound settings saved.",
  );
  await expect(summary).toBeFocused();
  expect(JSON.parse((await saved()) ?? "null")).toMatchObject({ largeHud: true });
  await page.reload();
  await adventure(page).click();
  await button(page, "Continue Game").click();
  expect(await font()).toBeGreaterThan(smaller);
  await open();
  await expect(large).toBeChecked();
  await expect(retry).toHaveCount(0);
});