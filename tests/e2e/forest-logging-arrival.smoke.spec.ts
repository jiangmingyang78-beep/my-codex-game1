import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const [minute, late] of [[1034, false], [1035, true]] as const) {
  test(`logging shows the dusk arrival boundary for departure minute ${minute}`, async ({ page }) => {
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("Progress saved on this device.")).toBeVisible();
    await page.goto("/env.json");
    const startingWood = await page.evaluate(({ key, minute }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.minute = minute;
      state.player = { x: 7, y: 16 };
      localStorage.setItem(key, JSON.stringify(state));
      return state.wood;
    }, { key, minute });
    await page.goto("/forest-edge.html");
    const plans = page.getByRole("button", { name: /Cut a side opening/ });
    const warning = page.getByText(/You'd reach the logging stump at 18:00, too late to log/);
    await expect(plans).toBeEnabled();
    if (late) await expect(warning).toBeVisible();
    else await expect(warning).toHaveCount(0);
    await plans.click();
    await expect(page.locator(".forest-clock")).toContainText("Night");
    if (late)
      await expect(page.locator(".forest-log")).toContainText("It is too dark to log");
    const wood = page.locator(".forest-stats div").filter({ has: page.getByText("Wood", { exact: true }) }).locator("dd");
    await expect(wood).toHaveText(String(startingWood + (late ? 0 : 4)));
  });
}
