import { expect, test } from "./browser-fixture";

const guidance = "Windbreak: cuts only the extra fuel burn from wind by 80%.";

for (const setup of [
  { label: "no windbreak", built: false, weather: "blizzard", burn: "0.80" },
  {
    label: "a windbreak during a blizzard",
    built: true,
    weather: "blizzard",
    burn: "0.60",
  },
  {
    label: "a windbreak in calm weather",
    built: true,
    weather: "clear",
    burn: "0.55",
  },
]) {
  test(`Campfire reports the existing burn rate with ${setup.label}`, async ({
    page,
  }) => {
    await page.route("**/survival-balance.json", (route) =>
      route.fulfill({ json: { fuelConsumptionMultiplier: 1 } }),
    );
    const play = () => page.locator('[data-ocid="title.survival_button"]');
    await page.goto("/");
    await play().click();
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toContainText("52");
    await page.locator("#saveFarm").click();
    await page.goto("/");
    await page.evaluate(({ built, weather }) => {
      const key = Object.keys(localStorage).find(
        (k) => k.includes("emberwood-survival-1") && k.endsWith("-52"),
      );
      if (!key) throw new Error("Missing the temporary seed 52 save");
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      const state = file.survival;
      Object.assign(state, {
        age: 25,
        fuel: 120,
        weather: { weatherId: weather, remainingSec: 100 },
        campProjects: built ? { windHearth: { stone: 6, wood: 2 } } : {},
      });
      localStorage.setItem(key, JSON.stringify(file));
    }, setup);
    await play().click();
    await expect(page.locator("#worldSeed")).toContainText("52");
    await page.locator("#openTech").click();
    const hearth = page.locator("#hearthControls");
    await expect(hearth.locator("p").first()).toContainText(
      new RegExp(`${setup.burn}\\s*/(?:s| Second)`),
    );
    if (setup.built)
      await expect(hearth).toContainText(guidance, { timeout: 2500 });
    else await expect(hearth).not.toContainText("Windbreak: cuts only");
  });
}
