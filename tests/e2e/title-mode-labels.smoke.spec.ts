import { expect, test } from "./browser-fixture";

test("Title mode choices keep simple keyboard names and separate descriptions", async ({
  page,
}) => {
  await page.goto("/");
  const adventure = page.getByRole("button", {
    name: "Adventure Mode",
    exact: true,
  });
  const survival = page.getByRole("button", {
    name: "Survival Mode",
    exact: true,
  });
  const forest = page.getByRole("link", { name: "Forest Edge", exact: true });
  await expect(adventure).toHaveAccessibleDescription(
    "Explore the snowy woods · Light the beacon",
  );
  await expect(survival).toHaveAccessibleDescription(
    /Sandbox camp · Cross-mode unlocks \d+\/\d+/,
  );
  await expect(forest).toHaveAccessibleDescription(
    "Shape the shelterbelt · Follow the wind and wildlife",
  );
  await expect(forest).toHaveAttribute("href", "./forest-edge.html");
  await adventure.focus();
  await page.keyboard.press("Tab");
  await expect(survival).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(forest).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(adventure).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "New Game", exact: true }),
  ).toBeVisible();
});
