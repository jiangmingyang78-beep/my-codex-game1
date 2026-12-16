import type { Page } from "@playwright/test";
import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const preferenceKey = "emberwood-torch:feedback:v1";

async function start(page: Page) {
  await page.goto("/");
  await adventure(page).click();
  // The landing screen also has a New Game button while Adventure loads.
  await button(page, "New Game")
    .and(page.locator('[data-ocid="title.new_game_button"]'))
    .click();
  await button(page, "Pause").click();
  const settings = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Display and sound" }),
  });
  await settings.locator("summary").click();
  return settings;
}

test("Retry merges only local changes into preferences last saved by another tab", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  // Only boot overlaps. Keep the fault, edits and retries strictly ordered.
  const [panelA, panelB] = await Promise.all([start(page), start(other)]);
  const large = panelA.getByRole("checkbox", { name: "Larger HUD text" });
  const shake = panelA.getByRole("checkbox", { name: "Camera shake" });
  const flashes = panelB.getByRole("checkbox", { name: "Hero flashes" });
  const retry = panelA.getByRole("button", { name: /Retry saving display/ });
  const saved = () =>
    other.evaluate((key) => localStorage.getItem(key), preferenceKey);
  await page.evaluate((id) => {
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    const deny = { read: false, write: true };
    Reflect.set(window, "testPreferenceFault", deny);
    Storage.prototype.getItem = function (key) {
      if (key === id && deny.read) throw new Error("Test preference read denied");
      return read.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === id && deny.write) throw new Error("Test preference write denied");
      write.call(this, key, value);
    };
  }, preferenceKey);
  await large.check();
  await shake.uncheck();
  await expect(retry).toBeVisible();
  await flashes.uncheck();
  const before = await saved();
  expect(JSON.parse(before ?? "null")).toMatchObject({
    heroFlashes: false,
    largeHud: false,
    shake: true,
  });
  await page.evaluate(() =>
    Object.assign(Reflect.get(window, "testPreferenceFault"), {
      read: true,
      write: false,
    }),
  );
  await retry.press("Enter");
  await expect(retry).toBeFocused();
  await expect(large).toBeChecked();
  await expect(shake).not.toBeChecked();
  expect(await saved()).toBe(before);
  await page.evaluate(() => {
    Reflect.get(window, "testPreferenceFault").read = false;
  });
  await retry.press("Enter");
  await expect(panelA.getByRole("status")).toHaveText(
    "Display and sound settings saved.",
  );
  await expect(panelA.locator("summary")).toBeFocused();
  await expect(panelA.getByRole("checkbox", { name: "Hero flashes" })).not.toBeChecked();
  expect(JSON.parse((await saved()) ?? "null")).toMatchObject({
    heroFlashes: false,
    largeHud: true,
    shake: false,
  });
});