import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Breaking a resin barrel names it in the toast and saves it as spent", async ({
  page,
}) => {
  test.setTimeout(85_000);
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Object.assign(window, { barrelToastLines: lines });
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (/resin barrel|pine buckets|flames|nearby ground/i.test(args[0])) {
        lines.add(args[0]);
      }
      return fillText.apply(this, args);
    };
  });
  // Center the hero one tile north of the first barrel at tile 30,73.
  await restore(page, {
    camp: 2,
    weather: "clear",
    elapsed: 0,
    hero: { x: 488, y: 1160, light: 100, hp: 6 },
  });
  const barrel = page.getByRole("button", { name: "Detonate the resin barrel", exact: true });
  await expect(barrel).toBeVisible({ timeout: 12_000 });
  await expect(barrel).toHaveAttribute("aria-keyshortcuts", "E Space");
  await expect(barrel.locator("kbd")).toHaveText("E / Attack");
  await barrel.click();
  await expect(barrel).toHaveCount(0);
  const canvasText = () =>
    page.evaluate(() =>
      [
        ...(window as Window & { barrelToastLines: Set<string> })
          .barrelToastLines,
      ].join(" "),
    );
  await expect.poll(canvasText, { timeout: 10_000 }).toContain("The resin barrel burst.");
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const save = JSON.parse(
          localStorage.getItem("emberwood-torch:run:v1")!,
        );
        return save.state.changesByObjectId.burnt_caravan_barrel_1?.opened;
      }),
    )
    .toBe(true);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(barrel).toHaveCount(0);
});
