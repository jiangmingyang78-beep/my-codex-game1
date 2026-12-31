import { expect, test } from "./browser-fixture";

test("Title mode choices keep simple keyboard names and separate descriptions", async ({
  page,
}) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "New Game", exact: true });
  const resume = page.getByRole("button", { name: "Continue", exact: true });
  const eternal = page.getByRole("button", { name: "Eternal Mode", exact: true });
  const explore = page.getByRole("link", { name: "Explore · Tidal", exact: true });
  const recover = page.getByRole("link", { name: "Recover saves", exact: true });
  const manage = page.getByRole("link", { name: "Heroes & saves", exact: true });
  await expect(start).toHaveAccessibleDescription(
    "Begin at camp. Repair the dais to visit the past and future.",
  );
  await expect(resume).toBeDisabled();
  await expect(resume).toHaveAccessibleDescription("Continue from the last confirmed era.");
  await expect(manage).toHaveAccessibleDescription(/Cross-mode unlocks [0-9]+[/][0-9]+/);
  await expect(manage).toHaveAttribute("href", "#adventure");
  await expect(explore).toHaveAttribute("href", "./forest-edge.html");
  await start.focus();
  for (const next of [eternal, explore, recover, manage]) {
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
  }
  await page.keyboard.press("Shift+Tab");
  await expect(recover).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-ocid="title.new_game_button"]')).toBeVisible();
});
