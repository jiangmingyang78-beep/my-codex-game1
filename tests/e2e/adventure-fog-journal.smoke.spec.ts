import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const scenario of [
	{ name: "Shadowed Frost Bog", x: 1656, y: 392, rate: 40 },
	{ name: "Deadpine Herbalist Hollow", x: 1832, y: 888, rate: 25 },
]) {
	test(`The journal distinguishes bog paths from the ${scenario.name} torch penalty`, async ({
		page,
	}) => {
		await restore(page, {
			camp: 3,
			elapsed: 320,
			weather: "clear",
			hero: { x: scenario.x, y: scenario.y, light: 100, invulnerableSec: 30 },
		});
		await expect(page.locator("[data-hud-clock]")).toContainText(scenario.name);
		await button(page, "Pause").click();
		const panel = page.getByRole("region", { name: "Pause menu" });
		const summary = panel.getByText("Current region", { exact: true });
		await summary.click();
		const details = summary.locator("..");
		await expect(
			details.getByRole("heading", { name: scenario.name }),
		).toBeVisible();
		await expect(
			details.getByText(`fog drains torchlight ${scenario.rate}% faster`, {
				exact: false,
			}),
		).toBeVisible();
		await expect(
			details.getByText("Iron Lantern or Ember Lantern", { exact: false }),
		).toBeVisible();
		await expect(
			details.getByText("Stay on paths to avoid bog slowdown", {
				exact: false,
			}),
		).toBeVisible();
	});
}

for (const lantern of ["lantern", "ember_lantern"] as const) {
  test(`The fog journal confirms carried ${lantern} protects torchlight without changing bog footing`, async ({ page }) => {
    await restore(page, {
      camp: 3,
      elapsed: 320,
      weather: "clear",
      hero: { x: 1656, y: 392, light: 100, invulnerableSec: 30 },
      inventory: { [lantern]: 1 },
    });
    await expect(page.locator("[data-hud-clock]")).toContainText("Shadowed Frost Bog");
    await button(page, "Pause").click();
    const panel = page.getByRole("region", { name: "Pause menu" });
    await panel.getByText("Current region", { exact: true }).click();
    await expect(panel.getByText(/Your lantern cancels the extra night torch drain from fog/)).toBeVisible();
    await expect(panel.getByText(/Stay on paths to avoid bog slowdown/)).toBeVisible();
    await expect(panel.getByText(/fog drains torchlight 40% faster/)).toHaveCount(0);
  });
}
