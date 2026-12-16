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

test("Eternal explains how to free a standard armor or light slot", async ({ page }) => {
  const panel = await openEternal(page);
  const lantern = panel.getByRole("button", { name: /^Iron Lantern\b/ });
  const cloak = panel.getByRole("button", { name: /^Fur Cloak\b/ });
  const boots = panel.getByRole("button", { name: /^Iron Snow Boots\b/ });
  await lantern.click();
  await cloak.click();
  await expect(lantern).toHaveAttribute("aria-pressed", "true");
  await expect(cloak).toHaveAttribute("aria-pressed", "true");
  const hint = panel.getByText(
    "Armor and light slots are full. Deselect one to equip another.",
    { exact: true },
  );
  await expect(hint).toBeVisible();
  await boots.click();
  await expect(boots).toHaveAttribute("aria-pressed", "false");
  await expect(hint).toBeVisible();
  await cloak.click();
  await expect(hint).toBeHidden();
  await boots.click();
  await expect(hint).toBeVisible();
  await expect(boots).toHaveAttribute("aria-pressed", "true");
  await expect(lantern).toHaveAttribute("aria-pressed", "true");
});

test.describe("Touch Eternal", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Touch Eternal shows full equipment names in the narrow two-column grid", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const panel = await openEternal(page);
    const name = "Wrought-Iron Breastplate";
    const card = panel.getByRole("button", { name: /^Wrought-Iron Breastplate\b/ });
    const label = card.getByText(name, { exact: true });
    await expect(label).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await label.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return {
        fits: node.scrollWidth <= node.clientWidth,
        lines: range.getClientRects().length,
      };
    });
    expect(dimensions.fits).toBe(true);
    expect(dimensions.lines).toBeGreaterThan(1);
    await card.tap();
    await expect(card).toHaveAttribute("aria-pressed", "true");
  });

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

test("Standard preparation explains that a second weapon replaces the first", async ({ page }) => {
  const panel = await openEternal(page);
  const spear = panel.getByRole("button", { name: /^Iron Spear/ });
  const blade = panel.getByRole("button", { name: /^Charcoal-Tempered Blade/ });
  const hint = panel.getByText("Choosing another weapon replaces your current one.", { exact: true });
  await expect(hint).toBeHidden();
  await spear.click();
  await expect(spear).toHaveAttribute("aria-pressed", "true");
  await expect(hint).toBeVisible();
  await blade.click();
  await expect(spear).toHaveAttribute("aria-pressed", "false");
  await expect(blade).toHaveAttribute("aria-pressed", "true");
  await expect(hint).toBeVisible();
  await panel.getByRole("button", { name: "Free selection" }).click();
  await expect(hint).toBeHidden();
  await spear.click();
  await expect(spear).toHaveAttribute("aria-pressed", "true");
  await expect(blade).toHaveAttribute("aria-pressed", "true");
});
