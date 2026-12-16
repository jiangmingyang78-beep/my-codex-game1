import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The controls explain why R looks up an item instead of inverting", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(page, {
    elapsed: 24,
    weather: "clear",
    hero: { hp: 6, light: 100, invulnerableSec: 35 },
    inventory: { berry: 3 },
  });
  const pause = button(page, "Pause");
  const clock = page.locator("[data-hud-clock]");
  const hud = page.locator("[data-hud-ink]");
  await expect(hud).toContainText("Natural");
  for (const name of [
    "Faded Verdant",
    "Severed Azure",
    "Snuffed Crimson",
    "Return to Ink",
  ]) {
    const label = hud.getByText(new RegExp(name));
    await expect
      .poll(
        async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c");
          return label.isVisible();
        },
        { timeout: 9000, intervals: [120] },
      )
      .toBe(true);
  }
  await page.keyboard.press("z");
  await expect(hud.getByText("Cinnabar Seal", { exact: true })).toBeVisible();
  const berries = page
    .locator("[data-hud-hotbar]")
    .locator('[data-lookup-item="berry"]');
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await berries.focus();
  await page.keyboard.press("u");
  await expect(lookup.getByRole("heading")).toHaveText("Red Berries");
  await expect(lookup.getByRole("button", { name: /^Uses/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(berries).toBeFocused();
  await page.keyboard.press("r");
  await expect(lookup.getByRole("heading")).toHaveText("Red Berries");
  await expect(
    lookup.getByRole("button", { name: /^How to obtain/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(clock).toContainText("Day 1");
  await page.keyboard.press("Escape");

  await pause.hover();
  await pause.focus();
  await page.keyboard.press("r");
  await expect(clock).toContainText("Night 1");
  await expect(lookup).toBeHidden();

  await pause.click();
  const controls = page.getByRole("region", { name: "Pause menu" });
  await controls.getByText("Controls", { exact: true }).click();
  await expect(controls.getByText(/R for sources or U for uses/)).toBeVisible();
  await expect(
    controls.getByText(/Move focus and pointer off items to invert/),
  ).toBeVisible();
});
