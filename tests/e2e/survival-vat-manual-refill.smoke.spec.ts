import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const vat = "6,17";

test("Taiping Fire Vat identifies the actual manual refill blocker", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();

  const read = () =>
    page.evaluate(
      ({ slot, vat }) => {
        const value = localStorage.getItem(slot);
        if (!value) throw new Error("Missing disposable Survival save");
        const { survival } = JSON.parse(value);
        return [
          survival.myth.facilitiesByTile[vat].water,
          survival.stock["cailiao-0005"],
        ];
      },
      { slot, vat },
    );

  for (const [stored, carried, message, expected] of [
    [1, 0, "Watering Can is empty. Refill it at a water source.", [1, 0]],
    [3, 2, "Taiping Fire Vat is full. No water used.", [3, 2]],
    [3, 0, "Taiping Fire Vat is full. No water used.", [3, 0]],
    [2, 2, "Taiping Vat refilled. Water: 3.", [3, 1]],
  ] as const) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, vat, stored, carried }) => {
        const value = localStorage.getItem(slot);
        if (!value) throw new Error("Missing disposable Survival save");
        const save = JSON.parse(value);
        Object.assign(save.hero, { x: 88, y: 264 });
        Object.assign(save.survival, {
          weather: { weatherId: "clear", remainingSec: 90 },
          peacefulNight: true,
        });
        save.survival.stock["cailiao-0005"] = carried;
        save.survival.builds[856] = "jianzhu-0019";
        save.survival.myth.facilitiesByTile = {
          [vat]: { id: "taiping_vat", water: stored },
        };
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, vat, stored, carried },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    expect(await read()).toEqual([stored, carried]);
    await page.keyboard.press("3");
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    await page.mouse.click(
      box.x + (208 * box.width) / 384,
      box.y + (128 * box.height) / 224,
      { button: "right" },
    );
    await expect(page.locator("#message")).toHaveText(message);
    await page.locator("#saveFarm").click();
    expect(await read()).toEqual(expected);
  }

  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual([3, 1]);
});
