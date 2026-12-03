import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Scenario = "feed" | "eggs" | "bed" | "dusk" | "night" | "raid";

async function restoreAtCamp(page: Page, scenario: Scenario) {
  const title = () => page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title().click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const found = Object.keys(localStorage).find(
      (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!found) throw new Error("Missing temporary Survival save");
    return found;
  });
  await page.goto("/");
  await page.evaluate(({ key, scenario }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    const { survival } = file;
    survival.peacefulNight = false;
    survival.cozyMode = false;
    survival.dawnWeatherShift = 0;
    survival.winterDay = 1;
    if (scenario === "feed" || scenario === "eggs") {
      Object.assign(survival.animals[0], {
        x: 72,
        y: 264,
        home: { x: 72, y: 264 },
        feed: 0,
        ready: scenario === "eggs",
      });
      survival.stock["cailiao-0006"] = 2;
      survival.stock["shiwu-0001"] = 0;
    }
    if (scenario === "bed") survival.builds["804"] = "jianzhu-0007";
    if (scenario === "dusk" || scenario === "raid") survival.age = 116;
    if (scenario === "night") survival.age = 160;
    survival.raid.day = scenario === "raid" ? 1 : 2;
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, scenario });
  await title().click();
  await expect(page.locator("#openPack")).toBeVisible();
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
  const interactLeft = async () => {
    const bounds = await page.locator("#game").boundingBox();
    if (!bounds) throw new Error("Survival canvas is missing");
    await page.mouse.click(
      bounds.x + ((192 - 16) * bounds.width) / 384,
      bounds.y + (112 * bounds.height) / 224,
    );
  };
  return { read, interactLeft, message: page.locator("#message") };
}

test("Feeding chicken explains its wait without taking Wheat twice", async ({ page }) => {
  const { interactLeft, message, read } = await restoreAtCamp(page, "feed");
  await interactLeft();
  await expect(message).toHaveText("Fed Chicken 1 Wheat. Eggs in 17 s.");
  await interactLeft();
  await expect(message).toHaveText(/^Chicken is already fed\. Eggs in \d+ s\.$/);
  expect((await read()).survival.stock["cailiao-0006"]).toBe(1);
});

test("Animal harvest names the dropped reward and pickup behavior", async ({ page }) => {
  const { interactLeft, message, read } = await restoreAtCamp(page, "eggs");
  await interactLeft();
  await expect(message).toHaveText("Chicken dropped 2 Eggs. Walk near them to pick them up.");
  await expect(page.locator("#pickupList")).toContainText("Egg");
  await page.locator("#saveFarm").click();
  expect((await read()).survival.stock["shiwu-0001"]).toBe(2);
});

test("Trying a Bed during daylight explains the time until it can be used", async ({ page }) => {
  const { interactLeft, message, read } = await restoreAtCamp(page, "bed");
  await interactLeft();
  await expect(message).toHaveText(/^You can sleep when night begins in \d+ s\.$/);
  expect((await read()).survival.winterDay).toBe(1);
});

test("A non-raid dusk shows night timing and the HUD switches to dawn at night", async ({ page }) => {
  test.setTimeout(60_000);
  await restoreAtCamp(page, "dusk");
  await expect(page.locator("#forecastText")).toHaveText(/^Night begins in \d+ s$/);
  await restoreAtCamp(page, "night");
  await expect(page.locator("#forecastText")).toHaveText(/^Dawn in \d+ s$/);
  await restoreAtCamp(page, "raid");
  await expect(page.locator("#forecastText")).toHaveText(/^Tonight: .*Weak to /);
});

test("Movement after closing the camp board returns Space to the game", async ({ page }) => {
  await restoreAtCamp(page, "bed");
  const camp = page.locator("#openTech");
  const dialog = page.locator("#techDialog");
  await camp.focus();
  await page.keyboard.press("Space");
  await expect(dialog).toBeVisible();
  await page.locator("#closeTech").click();
  await expect(camp).toBeFocused();
  await page.keyboard.press("w");
  await expect(page.locator("#game")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(dialog).toBeHidden();
});
