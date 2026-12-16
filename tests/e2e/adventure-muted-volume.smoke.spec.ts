import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function settings(page: Page) {
  await button(page, "Pause").click({ timeout: 20_000 });
  const panel = page.getByRole("region", { name: "Pause menu" });
  await panel.getByText("Display and sound", { exact: true }).click();
  return { panel, slider: panel.getByRole("slider", { name: "Sound effects volume" }) };
}

test("Sound settings separate the saved volume from mute", async ({ page }) => {
  test.setTimeout(105_000);
  await restore(page, { elapsed: 30, weather: "clear" });
  const { panel, slider } = await settings(page);
  await slider.fill("35");
  await expect(slider).toHaveValue("35");

  const mute = panel.getByRole("button", { name: "Mute sound", exact: true });
  await mute.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("button", { name: "Unmute sound", exact: true })).toBeFocused();
  await expect(panel.getByText("Sound effects volume: 35% (muted)", { exact: true })).toBeVisible();
  await expect(slider).toHaveAttribute("aria-valuetext", "35% (muted)");
  await slider.fill("60");
  await expect(slider).toHaveValue("60");
  await expect(slider).toHaveAttribute("aria-valuetext", "60% (muted)");

  const saved = () => page.evaluate(() => ({
    mute: localStorage.getItem("emberwood-torch:muted"),
    volume: JSON.parse(localStorage.getItem("emberwood-torch:feedback:v1")!).volume,
  }));
  expect(await saved()).toEqual({ mute: "1", volume: 0.6 });

  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await settings(page);
  await expect(slider).toHaveValue("60");
  await expect(slider).toHaveAttribute("aria-valuetext", "60% (muted)");
  await panel.getByRole("button", { name: "Unmute sound", exact: true }).click();
  await expect(mute).toBeFocused();
  await expect(panel.getByText("Sound effects volume: 60%", { exact: true })).toBeVisible();
  await expect(slider).toHaveAttribute("aria-valuetext", "60%");
  expect(await saved()).toEqual({ mute: "0", volume: 0.6 });
});
