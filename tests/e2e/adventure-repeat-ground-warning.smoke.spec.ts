import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure refreshes a ground warning when a second pile needs more space", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "repeatedGroundWarnings", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (/Make room for/.test(args[0])) lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
  await restore(page, {
    elapsed: 30,
    weather: "clear",
    hero: { x: 440, y: 408 },
    inventory: { berry: 29 },
    groundLoot: {
      firstPouch: { itemId: "berry", count: 2, x: 450, y: 408 },
      secondPouch: { itemId: "berry", count: 5, x: 451, y: 408 },
    },
  });
  const warnings = () =>
    page.evaluate(() =>
      [...Reflect.get(window, "repeatedGroundWarnings")].join(" "),
    );
  await expect.poll(warnings).toContain("Make room for 1 more.");
  await expect
    .poll(warnings, { timeout: 6000 })
    .toContain("Make room for 4 more.");
  await expect(
    button(page, "Quick slot 1: Red Berries, quantity 29"),
  ).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => {
      const raw = localStorage.getItem("emberwood-torch:run:v1");
      if (!raw) throw new Error("Missing disposable Adventure save");
      const { groundLoot } = JSON.parse(raw).state;
      return [groundLoot.firstPouch.count, groundLoot.secondPouch.count];
    }),
  ).toEqual([2, 5]);
});