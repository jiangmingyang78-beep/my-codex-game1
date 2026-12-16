import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";

test("Modified number shortcuts leave the active Ember Boon pending", async ({
  page,
}) => {
  await restore(page, { elapsed: 44 }, false);
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    save.state.emberBoons = {
      rngState: 123,
      ranks: {},
      offers: [
        { source: "elite", ids: ["cinder_stride", "long_flame", "resin_edge"] },
        { source: "peak", ids: ["hushwick", "long_flame", "steam_veil"] },
      ],
    };
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  const offer = page.getByRole("dialog", { name: "Choose an Ember Boon" });
  const first = offer.getByRole("button", { name: /Cinder Stride/ });
  await expect(first).toBeFocused();
  const hint = offer.getByText(
    "Select one boon to continue. You can press 1, 2, or 3.",
  );
  await expect(hint).toBeVisible();
  await expect(offer).toHaveAccessibleDescription(/Elite defeated.*press 1, 2, or 3/);
  await page.keyboard.press("Escape");
  await expect(offer).toBeVisible();
  await expect(first).toBeFocused();
  for (const shortcut of [
    "Alt+Digit1",
    "Control+Digit1",
    "Meta+Digit1",
    "Shift+Digit1",
  ]) {
    await page.keyboard.press(shortcut);
    await expect(first).toBeFocused({ timeout: 1500 });
  }
  await page.keyboard.press("1");
  await expect(offer.getByRole("button", { name: /Hushwick/ })).toBeFocused();
  await offer.getByRole("button", { name: /Long Flame/ }).focus();
  await page.keyboard.press("Enter");
  await expect(offer).toBeHidden();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate((slot) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        return save.state.emberBoons;
      }, key),
    )
    .toMatchObject({ ranks: { cinder_stride: 1, long_flame: 1 }, offers: [] });
});
