import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const eternal of [false, true]) {
  test(`Paused ${eternal ? "Eternal" : "Adventure"} lists existing ink keys`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 650 });
    await page.goto("/");
    await launchAdventure(page);
    if (eternal) {
      await page.locator('[data-ocid="title.eternal_button"]').click();
      await button(page, "Start fighting").click();
    } else {
      await page.locator('[data-ocid="title.new_game_button"]').click();
    }
    const ink = page.locator("[data-hud-ink]");
    await expect(ink.getByText("0 · Natural")).toBeVisible();
    await button(page, "Pause").click();
    const controls = page
      .locator("details")
      .filter({ has: page.getByText("Controls", { exact: true }) });
    await controls.getByText("Controls", { exact: true }).click();
    for (const [label, key] of [
      ["Shift ink stage", "C"],
      ["Restore color", "V"],
      ["Place or lift Cinnabar Seal", "Z"],
      ["Reshape world", "X"],
      ["Reshape and invert (Stage IV)", "R"],
    ]) {
      const value = controls
        .locator("dt", {
          hasText: new RegExp(`^${label.replace(/[()]/g, "\\$&")}$`),
        })
        .locator("xpath=following-sibling::dd[1]");
      await expect(value).toHaveText(key);
    }
    await expect(
      controls.getByText("Flare the torch", { exact: true }),
    ).toHaveCount(eternal ? 0 : 1);

    await page.keyboard.press("c");
    await button(page, "Resume").click();
    await expect(ink.getByText("0 · Natural")).toBeVisible();
    await page.keyboard.press("c");
    await expect(ink.getByText("1 · Faded Verdant")).toBeVisible();
    await page.keyboard.press("z");
    await expect(ink.getByText("Cinnabar Seal", { exact: true })).toBeVisible();
    await page.keyboard.press("z");
    await expect(ink.getByText("Cinnabar Seal", { exact: true })).toHaveCount(
      0,
    );
    await page.keyboard.press("v");
    await expect(ink.getByText("0 · Natural")).toBeVisible();
  });
}
