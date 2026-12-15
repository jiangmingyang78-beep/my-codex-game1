import { expect, test } from "./browser-fixture";

test("The Survival recovery screen blocks controls behind it", async ({
  page,
}) => {
  await page.goto("/survival.html");
  const openWorld = page.locator("#openWorld");
  await expect(openWorld).toBeVisible();
  await page.evaluate(() => {
    const error = new Error("Recovery keyboard fixture");
    window.dispatchEvent(
      new ErrorEvent("error", { error, message: error.message }),
    );
  });
  const recovery = page.getByRole("region", { name: "Game error" });
  const title = recovery.getByRole("heading", {
    name: "The game cannot continue",
  });
  await expect(title).toBeFocused();
  const backgroundCanFocus = await openWorld.evaluate((button: HTMLElement) => {
    button.focus();
    return button === document.activeElement;
  });
  expect(backgroundCanFocus).toBe(false);
  await expect(
    page.getByRole("dialog", { name: "The game cannot continue" }),
  ).toBeVisible();
  await page.keyboard.press("i");
  await expect(page.locator("#packDialog")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(title).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    recovery.getByRole("link", { name: "Open a GitHub issue" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    recovery.getByRole("button", { name: "Copy AI diagnostics" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    recovery.getByRole("button", { name: "Return to title" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.locator('[data-ocid="title.adventure_button"]'),
  ).toBeVisible();
});
