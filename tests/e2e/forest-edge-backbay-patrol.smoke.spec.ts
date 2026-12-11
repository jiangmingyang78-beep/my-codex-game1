import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const shape of ["gather", "split", "chime"] as const) {
  test(`Backbay preview matches the real dusk patrol with ${shape}`, async ({ page }) => {
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("Progress saved on this device.")).toBeVisible();
    await page.evaluate(({ key, shape }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.day = 10;
      state.player = { x: 8, y: 17 };
      if (shape === "chime") state.wolfRetreat = 11;
      Object.assign(state.water.bay, {
        shape: shape === "split" ? "split" : "gather",
        laid: 7,
        load: 5,
        lastDeer: 9,
      });
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, shape });
    await page.reload();
    await page.locator("summary").filter({ hasText: "River landmarks" }).click();
    const backbay = page.getByRole("button", { name: "Backbay", exact: true });
    await expect(backbay).toHaveAccessibleDescription(shape === "gather"
      ? "Wolf expected after dusk · Return by the high bank"
      : "");
    await page.getByRole("button", { name: "Cabin", exact: true }).click();
    await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
    await expect(page.getByText(/Day 10 · .* · Night/)).toBeVisible();
    await expect(backbay).toHaveAccessibleDescription(shape === "gather"
      ? "Wolf patrol in the narrows · Take the high bank"
      : "");
    await expect.poll(() => page.evaluate((key) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      return state.night?.wolf.some((cell: { x: number; y: number }) => cell.x === 30 && cell.y === 16);
    }, key)).toBe(shape === "gather");
  });
}
