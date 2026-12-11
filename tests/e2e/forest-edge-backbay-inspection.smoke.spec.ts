import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

for (const scenario of [
  "gather",
  "split",
  "protected",
  "first-return",
] as const) {
  test(`Backbay checks the actual dusk wolf route with ${scenario}`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await page.clock.runFor(1100);
    await expect(
      page.getByText("Progress saved on this device."),
    ).toBeVisible();
    await page.evaluate(
      ({ key, scenario }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        state.day = scenario === "first-return" ? 11 : 10;
        state.wolfRetreat =
          scenario === "protected" || scenario === "first-return" ? 11 : 0;
        state.player = { x: 31, y: 16 };
        Object.assign(state.water.bay, {
          shape: scenario === "split" ? "split" : "gather",
          laid: 7,
          load: 5,
          lastDeer: state.day - 1,
          lastWolf: 9,
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, scenario },
    );
    await page.reload();
    const inspect = page.getByRole("button", {
      name: "Inspect the drift line and animal signs",
      exact: true,
    });
    const log = page.locator(".forest-log");
    const risk = scenario === "gather" || scenario === "first-return";
    await inspect.click();
    if (risk) await expect(log).toContainText("After dusk, the high bank");
    else await expect(log).not.toContainText(/high bank/);
    if (scenario === "protected")
      await expect(log).toContainText("Wolf tracks from Night 9");

    await page.getByRole("button", { name: "Cabin", exact: true }).click();
    await page.clock.runFor(6400);
    await page
      .getByRole("button", { name: "Wait at the cabin until dusk" })
      .click();
    const narrows = await page.evaluate((slot) => {
      const state = JSON.parse(localStorage.getItem(slot)!);
      return state.night.wolf.some(
        (cell: { x: number; y: number }) => cell.x === 30 && cell.y === 16,
      );
    }, key);
    expect(narrows).toBe(risk);

    // Reposition the disposable fixture without disturbing the saved, real dusk patrol.
    await page.evaluate((slot) => {
      const state = JSON.parse(localStorage.getItem(slot)!);
      state.player = { x: 31, y: 16 };
      localStorage.setItem(slot, JSON.stringify(state));
    }, key);
    await page.reload();
    await inspect.click();
    if (risk)
      await expect(log).toContainText(
        "The wolf patrol crosses the narrows. Take the high bank.",
      );
    else await expect(log).not.toContainText(/high bank/);
    await expect(log).not.toContainText("After dusk,");
    if (scenario === "protected")
      await expect(log).toContainText("Wolf tracks from Night 9");

    const note = await page.evaluate(
      (slot) => JSON.parse(localStorage.getItem(slot)!).water.notes["bay-main"],
      key,
    );
    expect(note.at).toEqual({ x: 31, y: 16 });
    expect(note.label).toMatch(/^Backbay:/);
    expect(note.label).not.toMatch(/high bank/);
  });
}
