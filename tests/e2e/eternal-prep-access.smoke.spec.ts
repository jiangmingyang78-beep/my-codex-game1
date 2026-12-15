import { launchAdventure } from "./launch";
import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function openEternal(page: Page) {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  return page.getByRole("region", { name: "Eternal Mode loadout" });
}

test("Eternal preparation takes focus so players can immediately tab into the setup", async ({ page }) => {
  const panel = await openEternal(page);
  await expect(panel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Standard allowance" })).toBeFocused();
});

test("Selecting Eternal gear with Enter retains focus for keyboard navigation", async ({ page }) => {
  const panel = await openEternal(page);
  await panel.getByRole("button", { name: "Free selection" }).click();
  const equipment = panel.getByRole("list").getByRole("button").first();
  await equipment.focus();
  const selected = await equipment.getAttribute("aria-pressed");
  await page.keyboard.press("Enter");
  await expect(equipment).toHaveAttribute("aria-pressed", selected === "true" ? "false" : "true");
  await expect(equipment).toBeFocused();
});

test("Both Eternal preparation modes show the same supplies actually granted", async ({ page }) => {
  const panel = await openEternal(page);
  const supplies = panel.getByText("Starting supplies: Baked Berry Cake ×2, Bandage ×2, Snow Herb Salve ×1.");
  await expect(supplies).toBeVisible();
  await panel.getByRole("button", { name: "Free selection" }).click();
  await expect(supplies).toBeVisible();
  await expect(page.getByRole("button", { name: /Baked Berry Cake, quantity 2/ })).toBeVisible();
});

test.describe("Touch Eternal", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Eternal fighters can see movement, attack and usable dash controls", async ({ page }) => {
    const panel = await openEternal(page);
    const dash = page.getByRole("button", { name: "Dash", exact: true });
    await expect(dash).toBeHidden();
    await panel.getByRole("button", { name: "Start fighting" }).tap();
    await expect(page.getByRole("button", { name: "Move right" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Attack", exact: true })).toBeVisible();
    await expect(dash).toBeVisible();
    await dash.tap();
    await expect(dash).not.toHaveAttribute("data-dash-status", "Ready");
    await page.getByRole("button", { name: "Pause" }).tap();
    await expect(dash).toBeHidden();
  });
});
