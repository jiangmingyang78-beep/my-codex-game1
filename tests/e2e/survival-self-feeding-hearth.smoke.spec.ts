import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
test("Self-Feeding Hearth explains the nighttime threshold and uses charcoal first", async ({
  page,
}) => {
  await page.route("**/survival-balance.json", (route) =>
    route.fulfill({ json: { fuelConsumptionMultiplier: 0 } }),
  );
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const aura = page.locator("#hearthControls");
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return [
        survival.fuel,
        survival.stock["cailiao-0038"] ?? 0,
        survival.stock["cailiao-0001"] ?? 0,
      ];
    }, slot);
  async function visit(age: number, fuel: number) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, age, fuel }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state.survival, {
          age,
          fuel,
          winterDay: 1,
          dawnWeatherShift: 0,
          weather: { weatherId: "clear", remainingSec: 100 },
          campProjects: {
            windHearth: { stone: 6, wood: 2 },
            kiln: { stone: 5, clay: 2 },
            dryingRack: { wood: 4, fiber: 2 },
            watchPyre: { wood: 6, copper: 2, ember_dust: 1 },
            stoker: { iron: 3, coal: 3, ember_dust: 2 },
          },
        });
        state.survival.stock["cailiao-0038"] = 1;
        state.survival.stock["cailiao-0001"] = 2;
        localStorage.setItem(slot, JSON.stringify(state));
      },
      { slot, age, fuel },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.waitForTimeout(300);
    await page.locator("#openTech").click();
    await expect(aura).toContainText(
      "Self-Feeding Hearth: At night, adds Kiln Charcoal first, or Wood, when fuel is 18 or less.",
    );
    await page.locator("#closeTech").click();
    await page.locator("#saveFarm").click();
    return read();
  }
  expect(await visit(30, 18)).toEqual([18, 1, 2]);
  expect(await visit(160, 19)).toEqual([19, 1, 2]);
  expect(await visit(160, 18)).toEqual([108, 0, 2]);
});
