import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A full berry stack names the loot left on the ground without losing either berry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "pickupWarningLines", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (/room|ground|inventory full/i.test(args[0])) lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
  await restore(page, {
    elapsed: 30,
    weather: "clear",
    hero: { x: 440, y: 408, hunger: 60 },
    inventory: { berry: 29 },
    groundLoot: { testPouch: { itemId: "berry", count: 2, x: 450, y: 408 } },
  });
  const stock = (count: number) =>
    button(page, `Quick slot 1: Red Berries, quantity ${count}`);
  await expect(stock(29)).toBeVisible({ timeout: 15_000 });
  const drawLines = () =>
    page.evaluate(() =>
      [...Reflect.get(window, "pickupWarningLines")].join(" "),
    );
  await expect
    .poll(drawLines, { timeout: 8_000 })
    .toContain("Red Berries ×2 on the ground.");
  await expect.poll(drawLines).toContain("Make room for 1 more.");

  const save = async () => {
    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    await expect(
      page.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    return page.evaluate(() => {
      const raw = localStorage.getItem("emberwood-torch:run:v1");
      if (!raw) throw new Error("Missing Adventure save");
      const { state } = JSON.parse(raw);
      return {
        count: state.inventory.berry,
        ground: state.groundLoot.testPouch?.count ?? 0,
      };
    });
  };
  expect(await save()).toEqual({ count: 29, ground: 2 });
  await button(page, "Resume").click();
  await stock(29).click();
  await expect(stock(30)).toBeVisible();
  expect(await save()).toEqual({ count: 30, ground: 0 });
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(stock(30)).toBeVisible();
  expect(await save()).toEqual({ count: 30, ground: 0 });
});
