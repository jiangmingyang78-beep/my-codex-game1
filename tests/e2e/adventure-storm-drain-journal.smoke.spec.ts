import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const scenario of [
  { name: "Frost Ridge Trail", x: 2872, y: 376, inventory: {}, factor: "1.35" },
  {
    name: "Frost Ridge Trail",
    x: 2872,
    y: 376,
    inventory: { fur_cloak: 1 },
    factor: "1.0125",
  },
  {
    name: "Ridge Beacon",
    x: 3416,
    y: 392,
    inventory: { fur_cloak: 1, iron_helm: 1 },
    factor: "0.72",
  },
]) {
  test(`${scenario.name} journal shows the current night drain factor ×${scenario.factor}`, async ({
    page,
  }) => {
    await restore(page, {
      camp: 3,
      elapsed: 320,
      weather: "clear",
      hero: { x: scenario.x, y: scenario.y, light: 100, invulnerableSec: 30 },
      inventory: { ...scenario.inventory },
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
      details.getByText(
        `Night torch drain outside firelight: ×${scenario.factor} from this region with your current gear.`,
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      details.getByText("Fur Cloak or Heavy Wrought-Iron Helm", {
        exact: false,
      }),
    ).toBeVisible();
  });
}
