import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });

test("Eternal shows the effect of an unchosen item without hovering or using an allowance", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  const toggle = panel.getByRole("button", { name: "Gear descriptions", exact: true });
  const lantern = panel.getByRole("button", { name: /^Iron Lantern\b/ });
  const effect = "While carried, reduces night-time torch drain to 75% of normal.";
  const description = panel.getByText(effect, { exact: true });
  await expect(lantern).toHaveAttribute("aria-pressed", "false");
  await expect(description).toHaveCount(0);

  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(description).toBeVisible();
  await expect(lantern).toHaveAccessibleDescription(effect);
  await expect(lantern).toHaveAttribute("aria-pressed", "false");
  expect(await description.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);

  await lantern.tap();
  await expect(lantern).toHaveAttribute("aria-pressed", "true");
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(description).toHaveCount(0);
  await expect(lantern).toHaveAttribute("aria-pressed", "true");
});
