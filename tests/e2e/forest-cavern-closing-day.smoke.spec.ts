import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const [day, layer, closing, expelled] of [
  [6, "low", 7, true],
  [7, "high", 9, false],
  [8, "high", 9, true],
] as const) {
  test(`The ${layer} cavern's Day ${closing} closing forecast matches the dawn after Day ${day}`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await page.clock.runFor(1100);
    await expect(page.getByText("Progress saved on this device.")).toBeVisible();
    await page.evaluate(({ key, day, layer }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.day = day;
      state.minute = 1435;
      state.night = {
        wolf: [], deer: [], guard: false, damage: 0, bit: true, biteAt: 1270,
        pursuit: null,
      };
      state.player = layer === "low" ? { x: 30, y: 20 } : { x: 26, y: 13 };
      state.water.chamber.rope = true;
      state.water.chamber.known = true;
      state.water.chamber.visit = {
        layer,
        at: layer === "low" ? { x: 9, y: 14 } : { x: 17, y: 7 },
      };
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, day, layer });
    await page.reload();
    const forecast = page.getByText(`Water turns at dawn on Day ${closing}.`, { exact: false });
    await expect(forecast).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.clock.runFor(100);
    await expect(page.locator(".forest-clock")).toContainText(`Day ${day + 1} · 07:00`);
    if (expelled) {
      await expect(forecast).toHaveCount(0);
      await expect(page.locator(".forest-log")).toContainText("You followed the safety line back to shore.");
    } else {
      await expect(forecast).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Walk in the cavern" })).toBeVisible();
    }
  });
}
