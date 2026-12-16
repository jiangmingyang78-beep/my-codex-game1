import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal HUD explains preparation, elapsed survival, and the next boss", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const clock = page.locator("[data-hud-clock]");
  const start = button(page, "Start fighting");
  await expect(start).toBeVisible();
  await expect(clock).toContainText("Preparing");
  await expect(
    page.getByText(/^Choose your gear before combat/),
  ).toBeVisible();

  await start.click();
  await expect(clock).toContainText(/Survived 00:\d{2}/);
  await expect(clock).toContainText("Defeated 0");
  await expect(clock).toContainText(/Threat 1: enemy HP/);
  await expect(page.getByText(/^Next boss wave in \d{2}:\d{2}$/)).toBeVisible();
});

test("Eternal status meters report values and the actual Health cap", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();

  const health = page.getByRole("meter", { name: "Health", exact: true });
  await expect(health).toHaveAttribute("aria-valuemax", "6");
  await expect(health).toHaveAttribute("aria-valuetext", "6 of 6");
  await expect(
    page.getByRole("meter", { name: "Fullness", exact: true }),
  ).toHaveAttribute("aria-valuemax", "100");
  await expect(
    page.getByRole("meter", { name: "Torch", exact: true }),
  ).toHaveAttribute("aria-valuemax", "100");

  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  await panel.getByRole("button", { name: "Wrought-Iron Breastplate" }).click();
  await expect(health).toHaveAttribute("aria-valuemax", "8");
  await button(page, "Start fighting").click();
  await expect(health).toHaveAttribute("aria-valuetext", "8 of 8");
});
