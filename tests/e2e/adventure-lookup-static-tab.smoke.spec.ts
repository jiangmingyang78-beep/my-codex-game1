import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure Lookup keeps current static catalog entries on repeated tab requests", async ({
  page,
}) => {
  await restore(page, { inventory: { ration: 2 } });
  const ration = page.locator('[data-hud-hotbar] [data-lookup-item="ration"]');
  await ration.focus();
  await page.keyboard.press("r");
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  const sources = lookup.getByRole("button", { name: /^How to obtain/ });
  await expect(sources).toBeFocused();
  await expect(lookup.getByRole("heading")).toHaveText("Baked Berry Cake");
  const result = await lookup.evaluate((dialog) => {
    const list = dialog.querySelector("ul");
    const tab = dialog.querySelector<HTMLButtonElement>(
      '[data-mode="sources"]',
    );
    if (!list?.firstChild || !tab)
      throw new Error("Lookup source list is missing");
    const first = list.firstChild;
    const watch = new MutationObserver(() => {});
    watch.observe(list, { childList: true });
    for (let i = 0; i < 12; i++) {
      tab.click();
      tab.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "r",
          code: "KeyR",
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    const changes = watch.takeRecords().length;
    watch.disconnect();
    return { kept: list.firstChild === first, changes };
  });
  expect(result).toEqual({ kept: true, changes: 0 });
  await expect(sources).toBeFocused();
  await page.keyboard.press("u");
  await expect(lookup.getByRole("button", { name: /^Uses/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("r");
  await expect(sources).toBeFocused();
  await expect(lookup.getByRole("heading")).toHaveText("Baked Berry Cake");
  await page.keyboard.press("Escape");
  await expect(ration).toBeFocused();
});
