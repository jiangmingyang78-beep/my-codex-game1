import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";

for (const [width, height] of [[390, 700], [720, 650]]) {
  test(`Ember Contracts layout at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await launchAdventure(page);
    const options = page.getByRole("group", { name: "Ember Contracts" });
    const panel = page.locator("details").filter({
      has: page.locator('fieldset[aria-label="Ember Contracts"]'),
    });
    await panel.locator("summary").click();
    await options.getByRole("checkbox").first().check();
    await expect(options.getByRole("checkbox").first()).toBeChecked();
    await expect(panel).toHaveScreenshot(`ember-contracts-${width}.png`, {
      stylePath: "tests/e2e/opt-stack-snapshot.css",
    });
  });
}
