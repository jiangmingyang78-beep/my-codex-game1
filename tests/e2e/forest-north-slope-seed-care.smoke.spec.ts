import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const [side, name, x, y, growth, result] of [
  ["north", "North Slope", 13, 6, 2, "New shoots"],
  ["north", "North Slope", 13, 6, 0, "Failed seedlings"],
  ["south", "South Hollow", 29, 17, 0, "New shoots"],
] as const) {
  test(`${name} correctly explains the seed's growth check at woodland stage ${growth}`, async ({ page }) => {
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await page.clock.runFor(1100);
    await expect(page.getByText("Progress saved on this device.")).toBeVisible();
    await page.evaluate(({ key, side, x, y, growth }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.day = 3;
      state.minute = 1435;
      state.player = { x, y };
      state.night = {
        wolf: [], deer: [], guard: false, damage: 0, bit: true, biteAt: 1270, pursuit: null,
      };
      state.water.habitat.growth = growth;
      state.water.habitat.patches[side] = { day: 2, stage: "seed" };
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, side, x, y, growth });
    await page.reload();
    const inspect = page.getByRole("button", { name: `Inspect ${name}`, exact: true });
    const log = page.locator(".forest-log");
    await inspect.click();
    await expect(log).toContainText("Fresh seeds");
    const cue = "These seeds need established saplings or young woodland at dawn on Day 4.";
    if (side === "north") await expect(log).toContainText(cue);
    else await expect(log).not.toContainText(cue);
    await page.reload();
    await inspect.click();
    await expect(log).toContainText("Fresh seeds");
    if (side === "north") await expect(log).toContainText(cue);

    await page.clock.runFor(2300);
    await expect(page.locator(".forest-clock")).toContainText("Day 4 · 07:00");
    await inspect.click();
    await expect(log).toContainText(result);
    await expect(log).not.toContainText(cue);
  });
}
