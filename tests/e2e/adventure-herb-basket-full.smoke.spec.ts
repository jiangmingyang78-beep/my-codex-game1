import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the herb basket identifies the intact reward when both herbs do not fit", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "basketWarningLines", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (/room|snow herb|inspect again|inventory full/i.test(args[0]))
        lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
  await restore(page, {
    elapsed: 30,
    weather: "clear",
    camp: 3,
    hero: { x: 1880, y: 424, hp: 5, light: 100, invulnerableSec: 25 },
    inventory: { herb: 19 },
  });
  const inspect = button(page, /^E?Inspect (the relic|the herb basket)$/i);
  const stock = (count: number) =>
    page.getByRole("button", {
      name: new RegExp(`^Quick slot \\d+: Snow Herb, quantity ${count}$`),
    });
  const save = async () => {
    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    await expect(
      page.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    return page.evaluate(() => {
      const { state } = JSON.parse(
        localStorage.getItem("emberwood-torch:run:v1")!,
      );
      return {
        count: state.inventory.herb,
        picked: state.collectedPickups.filter(
          (id: string) => id === "deep_woods_brother_herb",
        ).length,
      };
    });
  };
  await expect(inspect).toBeVisible();
  await expect(stock(19)).toBeVisible();
  await inspect.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...Reflect.get(window, "basketWarningLines")]
          .join(" ")
          .replace(/\s+/g, " "),
      ),
    )
    .toContain("Make room for Snow Herb ×2, then inspect again.");
  expect(await save()).toEqual({ count: 19, picked: 0 });

  await button(page, "Resume").click();
  await stock(19).click();
  await expect(stock(18)).toBeVisible();
  await inspect.click();
  await expect(stock(20)).toBeVisible();
  expect(await save()).toEqual({ count: 20, picked: 1 });

  await page.goto("/");
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await inspect.click();
  expect(await save()).toEqual({ count: 20, picked: 1 });
});
